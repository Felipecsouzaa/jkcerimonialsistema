"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type {
  AttachmentRow,
  ChangeRequestRow,
  ChecklistItemRow,
  CommentRow,
  TaskStatus,
} from "@/types/db";

type Result = { error?: string };

function refresh(eventId: string) {
  revalidatePath(`/eventos/${eventId}/planejamento`);
  revalidatePath("/inicio");
}

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

/** Gera fases e tarefas do evento a partir de um modelo (prazos relativos à data do evento). */
export async function generatePlan(eventId: string, templateId: string): Promise<Result & { count?: number }> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (!isUuid(eventId) || !isUuid(templateId)) return { error: "Modelo inválido." };
  const supabase = await createClient();
  const { count: existing } = await supabase
    .from("event_tasks")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .not("template_item_id", "is", null);
  if ((existing ?? 0) > 0) return { error: "Este evento já tem um planejamento criado a partir de modelo." };

  const { data, error } = await supabase.rpc("create_plan_from_template", { p_event: eventId, p_template: templateId });
  if (error) return { error: "Não foi possível criar o planejamento." };
  await logActivity(supabase, profile, { eventId, action: "planejamento.criado", data: { tarefas: data } });
  refresh(eventId);
  return { count: Number(data) };
}

export async function recalcDueDates(eventId: string): Promise<Result & { count?: number }> {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recalc_task_due_dates", { p_event: eventId });
  if (error) return { error: "Não foi possível recalcular os prazos." };
  await logActivity(supabase, profile, { eventId, action: "planejamento.recalculado", data: { tarefas: data } });
  refresh(eventId);
  return { count: Number(data) };
}

const taskSchema = z.object({
  title: z.string().trim().min(2, "Dê um título à tarefa.").max(200),
  description: z.string().max(4000).nullable().optional(),
  phase_id: z.string().uuid().nullable().optional(),
  due_date: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  status: z.enum(["a_fazer", "em_andamento", "aguardando_cliente", "concluida"]).optional(),
  assignee_type: z.enum(["jk", "equipe", "cliente", "fornecedor"]).optional(),
  assignee_profile_id: z.string().uuid().nullable().optional(),
  assignee_event_supplier_id: z.string().uuid().nullable().optional(),
  visible_to_host: z.boolean().optional(),
  host_can_complete: z.boolean().optional(),
  is_milestone: z.boolean().optional(),
});

type TaskInput = z.infer<typeof taskSchema>;

/** Data editada à mão: o prazo deixa de ser relativo (não é recalculado se a data do evento mudar). */
function normalizePatch(input: Partial<TaskInput>) {
  const patch: Record<string, unknown> = { ...input };
  if ("due_date" in input) {
    patch.due_date = input.due_date || null;
    patch.days_before = null;
  }
  if ("description" in input) patch.description = input.description?.trim() || null;
  if (input.assignee_type && input.assignee_type !== "equipe") patch.assignee_profile_id = null;
  if (input.assignee_type && input.assignee_type !== "fornecedor") patch.assignee_event_supplier_id = null;
  return patch;
}

export async function createTask(eventId: string, input: TaskInput): Promise<Result & { id?: string }> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("event_tasks")
    .insert({ event_id: eventId, ...normalizePatch(parsed.data), sort: 500 })
    .select("id")
    .single();
  if (error || !data) return { error: "Não foi possível criar a tarefa." };
  await logActivity(supabase, profile, { eventId, action: "tarefa.criada", entity: "task", entityId: data.id, data: { titulo: parsed.data.title } });
  refresh(eventId);
  return { id: data.id };
}

export async function updateTask(eventId: string, taskId: string, input: Partial<TaskInput>): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = taskSchema.partial().safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("event_tasks").update(normalizePatch(parsed.data)).eq("id", taskId).eq("event_id", eventId);
  if (error) return { error: "Não foi possível salvar a tarefa." };
  if (parsed.data.status) {
    await logActivity(supabase, profile, {
      eventId,
      action: parsed.data.status === "concluida" ? "tarefa.concluida" : "tarefa.status",
      entity: "task",
      entityId: taskId,
      data: { status: parsed.data.status },
    });
  } else {
    await logActivity(supabase, profile, { eventId, action: "tarefa.editada", entity: "task", entityId: taskId });
  }
  refresh(eventId);
  return {};
}

export async function setTaskStatus(eventId: string, taskId: string, status: TaskStatus): Promise<Result> {
  return updateTask(eventId, taskId, { status });
}

export async function deleteTask(eventId: string, taskId: string): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data: files } = await supabase.from("attachments").select("path").eq("task_id", taskId);
  const { error } = await supabase.from("event_tasks").delete().eq("id", taskId).eq("event_id", eventId);
  if (error) return { error: "Não foi possível apagar a tarefa." };
  if (files?.length) await supabase.storage.from("attachments").remove(files.map((f) => f.path as string));
  await logActivity(supabase, profile, { eventId, action: "tarefa.apagada", entity: "task", entityId: taskId });
  refresh(eventId);
  return {};
}

// ---------- detalhes da tarefa (drawer) ----------

export type TaskDetails = {
  checklist: ChecklistItemRow[];
  comments: CommentRow[];
  attachments: AttachmentRow[];
  requests: ChangeRequestRow[];
  history: Array<{ id: number; actor_label: string | null; action: string; created_at: string }>;
};

export async function getTaskDetails(eventId: string, taskId: string): Promise<TaskDetails> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const [checklist, comments, attachments, requests, history] = await Promise.all([
    supabase.from("task_checklist_items").select("*").eq("task_id", taskId).order("sort").order("created_at"),
    supabase.from("task_comments").select("*").eq("task_id", taskId).order("created_at"),
    supabase.from("attachments").select("*").eq("task_id", taskId).order("created_at"),
    supabase.from("task_change_requests").select("*").eq("task_id", taskId).order("created_at", { ascending: false }),
    supabase
      .from("activity_log")
      .select("id, actor_label, action, created_at")
      .eq("event_id", eventId)
      .eq("entity_id", taskId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  return {
    checklist: (checklist.data ?? []) as ChecklistItemRow[],
    comments: (comments.data ?? []) as CommentRow[],
    attachments: (attachments.data ?? []) as AttachmentRow[],
    requests: (requests.data ?? []) as ChangeRequestRow[],
    history: (history.data ?? []) as TaskDetails["history"],
  };
}

export async function addChecklistItem(eventId: string, taskId: string, title: string): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const t = title.trim();
  if (!t) return { error: "Escreva o item." };
  const supabase = await createClient();
  const { error } = await supabase.from("task_checklist_items").insert({ event_id: eventId, task_id: taskId, title: t.slice(0, 200), sort: Date.now() % 1_000_000 });
  if (error) return { error: "Não foi possível adicionar." };
  refresh(eventId);
  return {};
}

export async function toggleChecklistItem(eventId: string, id: string, done: boolean): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("task_checklist_items")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("event_id", eventId);
  return error ? { error: "Não foi possível marcar." } : {};
}

export async function deleteChecklistItem(eventId: string, id: string): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase.from("task_checklist_items").delete().eq("id", id).eq("event_id", eventId);
  return error ? { error: "Não foi possível apagar." } : {};
}

export async function addComment(eventId: string, taskId: string, body: string): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const text = body.trim();
  if (!text) return { error: "Escreva o comentário." };
  const supabase = await createClient();
  const { error } = await supabase.from("task_comments").insert({
    event_id: eventId,
    task_id: taskId,
    author_type: profile.role,
    author_profile_id: profile.id,
    author_name: profile.fullName,
    body: text.slice(0, 4000),
  });
  if (error) return { error: "Não foi possível comentar." };
  refresh(eventId);
  return {};
}

/** Grava o anexo já enviado ao Storage pelo navegador. */
export async function addAttachment(
  eventId: string,
  taskId: string,
  file: { path: string; name: string; mime_type: string; size_bytes: number },
): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const prefix = `${profile.orgId}/${eventId}/tarefas/${taskId}/`;
  if (!file.path.startsWith(prefix) || file.path.includes("..")) return { error: "Caminho inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("attachments").insert({
    event_id: eventId,
    task_id: taskId,
    path: file.path,
    name: file.name.slice(0, 200),
    mime_type: file.mime_type || null,
    size_bytes: file.size_bytes,
    visible_to_host: false,
    uploaded_by_type: profile.role,
    uploaded_by_profile: profile.id,
  });
  if (error) {
    await supabase.storage.from("attachments").remove([file.path]);
    return { error: "Não foi possível salvar o anexo." };
  }
  await logActivity(supabase, profile, { eventId, action: "tarefa.anexo", entity: "task", entityId: taskId, data: { arquivo: file.name } });
  refresh(eventId);
  return {};
}

export async function setAttachmentVisible(eventId: string, id: string, visible: boolean): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase.from("attachments").update({ visible_to_host: visible }).eq("id", id).eq("event_id", eventId);
  return error ? { error: "Não foi possível alterar." } : {};
}

export async function deleteAttachment(eventId: string, id: string): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").select("path").eq("id", id).eq("event_id", eventId).maybeSingle();
  if (!data) return { error: "Anexo não encontrado." };
  const { error } = await supabase.from("attachments").delete().eq("id", id);
  if (error) return { error: "Não foi possível apagar." };
  await supabase.storage.from("attachments").remove([data.path as string]);
  refresh(eventId);
  return {};
}

/** Link temporário (5 min) para abrir um anexo privado. */
export async function attachmentUrl(eventId: string, id: string): Promise<{ url?: string; error?: string }> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").select("path, name").eq("id", id).eq("event_id", eventId).maybeSingle();
  if (!data) return { error: "Anexo não encontrado." };
  const { data: signed, error } = await supabase.storage
    .from("attachments")
    .createSignedUrl(data.path as string, 300, { download: data.name as string });
  if (error || !signed) return { error: "Não foi possível abrir o anexo." };
  return { url: signed.signedUrl };
}

/** A Jaciara aceita ou recusa, com um toque, o pedido do cliente de mudar data/descrição. */
export async function decideChangeRequest(eventId: string, requestId: string, accept: boolean): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data: req } = await supabase
    .from("task_change_requests")
    .select("id, task_id, field, suggested_value, status")
    .eq("id", requestId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!req || req.status !== "pendente") return { error: "Pedido não encontrado ou já respondido." };
  if (accept) {
    const patch = req.field === "due_date" ? { due_date: req.suggested_value, days_before: null } : { description: req.suggested_value };
    const { error } = await supabase.from("event_tasks").update(patch).eq("id", req.task_id).eq("event_id", eventId);
    if (error) return { error: "Não foi possível aplicar a mudança." };
  }
  await supabase
    .from("task_change_requests")
    .update({ status: accept ? "aceito" : "recusado", decided_by: profile.id, decided_at: new Date().toISOString() })
    .eq("id", requestId);
  await logActivity(supabase, profile, {
    eventId,
    action: accept ? "pedido.aceito" : "pedido.recusado",
    entity: "task",
    entityId: req.task_id as string,
  });
  refresh(eventId);
  return {};
}
