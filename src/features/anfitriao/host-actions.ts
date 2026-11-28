"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { groupSchema, type GroupInput } from "@/features/convidados/schema";
import { createAnonClient } from "@/lib/supabase/anon";
import { isTokenShape, newStoredToken } from "@/lib/tokens";

/**
 * Ações da área do anfitrião. Não há login: o token do link vai em cada chamada
 * e as funções do banco (host_*) conferem o token antes de qualquer coisa.
 */
type Result = { error?: string };

const MESSAGES: Record<string, string> = {
  link_invalido: "Este link não é mais válido. Peça um novo para a JK.",
  lista_travada: "A lista foi fechada pela JK. Para mudar algo, fale com a Jaciara.",
  convite_sem_pessoas: "O convite precisa de pelo menos uma pessoa.",
  convite_nao_encontrado: "Convite não encontrado.",
  tarefa_nao_encontrada: "Tarefa não encontrada.",
  tarefa_nao_permitida: "Esta tarefa é da equipe da JK.",
  comentario_invalido: "Escreva o comentário.",
  pedido_invalido: "Confira a data ou o texto sugerido.",
  pedido_ja_existe: "Já existe um pedido aguardando a resposta da JK nesta tarefa.",
  fornecedor_indisponivel: "Este fornecedor não está mais disponível para escolha.",
};

function friendly(message?: string) {
  const key = Object.keys(MESSAGES).find((k) => message?.includes(k));
  return key ? MESSAGES[key] : "Algo deu errado. Tente de novo em instantes.";
}

function check(token: string) {
  if (!isTokenShape(token)) throw new Error("link_invalido");
}

function refresh(token: string) {
  revalidatePath(`/a/${token}`, "layout");
}

function toRpcGroup(g: z.output<typeof groupSchema>, id: string | null) {
  const base = {
    id,
    name: g.name,
    max_seats: g.max_seats ?? g.people.length,
    contact_phone: g.contact_phone ?? g.people.find((p) => p.phone)?.phone ?? null,
    side: g.side,
    people: g.people.map((p) => ({ id: p.id, name: p.name, phone: p.phone, age_range: p.age_range, notes: p.notes })),
  };
  if (id) return base;
  // Convite novo: o token do convite individual nasce aqui (o banco só guarda hash + cifrado).
  const t = newStoredToken();
  return { ...base, token_hash: t.hash.toString("hex"), token_enc: t.enc.toString("hex") };
}

export async function hostSaveGroup(token: string, input: GroupInput, groupId: string | null): Promise<Result> {
  try {
    check(token);
  } catch {
    return { error: MESSAGES.link_invalido };
  }
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  let payload;
  try {
    payload = toRpcGroup(parsed.data, groupId);
  } catch {
    return { error: "O sistema está sem a chave de links. Avise a JK." };
  }
  const { error } = await createAnonClient().rpc("host_save_group", { p_token: token, p_group: payload });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}

export async function hostDeleteGroup(token: string, groupId: string): Promise<Result> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  const { error } = await createAnonClient().rpc("host_delete_group", { p_token: token, p_group_id: groupId });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}

/** Lista colada ou planilha: salva convite a convite (poucos por vez, em paralelo). */
export async function hostImportGroups(token: string, groups: GroupInput[]): Promise<Result & { groups?: number; people?: number }> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  if (!groups.length) return { error: "Nada para importar." };
  if (groups.length > 500) return { error: "Importe no máximo 500 convites por vez." };
  const parsed = z.array(groupSchema).safeParse(groups);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `Convite ${Number(i.path[0]) + 1}: ${i.message}` };
  }
  const supabase = createAnonClient();
  let done = 0;
  for (let i = 0; i < parsed.data.length; i += 6) {
    const chunk = parsed.data.slice(i, i + 6);
    const results = await Promise.all(chunk.map((g) => supabase.rpc("host_save_group", { p_token: token, p_group: toRpcGroup(g, null) })));
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      refresh(token);
      return { error: `${done} convites salvos. Parou no ${done + 1}º: ${friendly(failed.error.message)}` };
    }
    done += chunk.length;
  }
  refresh(token);
  return { groups: done, people: parsed.data.reduce((n, g) => n + g.people.length, 0) };
}

// ---------- planejamento ----------

export type HostTaskDetails = {
  comments: Array<{ id: string; author: string; from_host: boolean; body: string; suggested_due_date: string | null; created_at: string }>;
  attachments: Array<{ id: string; name: string }>;
  requests: Array<{ field: string; suggested_value: string; status: string; created_at: string }>;
};

export async function hostTaskDetails(token: string, taskId: string): Promise<HostTaskDetails | null> {
  if (!isTokenShape(token)) return null;
  const { data } = await createAnonClient().rpc("host_task", { p_token: token, p_task_id: taskId });
  return (data as HostTaskDetails | null) ?? null;
}

export async function hostSetTaskDone(token: string, taskId: string, done: boolean): Promise<Result> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  const { error } = await createAnonClient().rpc("host_set_task_done", { p_token: token, p_task_id: taskId, p_done: done });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}

export async function hostComment(token: string, taskId: string, name: string, body: string): Promise<Result> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  const { error } = await createAnonClient().rpc("host_comment", { p_token: token, p_task_id: taskId, p_name: name, p_body: body });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}

export async function hostRequestChange(
  token: string,
  taskId: string,
  input: { field: "due_date" | "description"; value: string; reason: string; name: string },
): Promise<Result> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  const { error } = await createAnonClient().rpc("host_request_change", {
    p_token: token,
    p_task_id: taskId,
    p_field: input.field,
    p_value: input.value,
    p_reason: input.reason,
    p_name: input.name,
  });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}

// ---------- fornecedores ----------

export async function hostChooseSupplier(token: string, eventSupplierId: string): Promise<Result> {
  if (!isTokenShape(token)) return { error: MESSAGES.link_invalido };
  const { error } = await createAnonClient().rpc("host_choose_supplier", { p_token: token, p_event_supplier_id: eventSupplierId });
  if (error) return { error: friendly(error.message) };
  refresh(token);
  return {};
}
