"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Download, Eye, EyeOff, Paperclip, Plus, Send, Trash2, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { Checkbox, DateInput, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TIME_ZONE, formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import type { AssigneeType, TaskStatus } from "@/types/db";
import {
  addAttachment,
  addChecklistItem,
  addComment,
  attachmentUrl,
  createTask,
  decideChangeRequest,
  deleteAttachment,
  deleteChecklistItem,
  deleteTask,
  getTaskDetails,
  setAttachmentVisible,
  toggleChecklistItem,
  updateTask,
  type TaskDetails,
} from "./actions";
import { ASSIGNEE_LABEL, TASK_STATUS_LABEL, type PlanningData, type TaskView } from "./shared";

const when = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const ACTION_TEXT: Record<string, string> = {
  "tarefa.criada": "criou a tarefa",
  "tarefa.editada": "editou",
  "tarefa.status": "mudou o status",
  "tarefa.concluida": "concluiu",
  "tarefa.anexo": "anexou um arquivo",
  "pedido.aceito": "aceitou o pedido do cliente",
  "pedido.recusado": "recusou o pedido do cliente",
};

type Draft = {
  title: string;
  description: string;
  phase_id: string;
  due_date: string;
  status: TaskStatus;
  assignee_type: AssigneeType;
  assignee_profile_id: string;
  assignee_event_supplier_id: string;
  visible_to_host: boolean;
  host_can_complete: boolean;
  is_milestone: boolean;
};

function draftFrom(t: TaskView | null, phaseId?: string): Draft {
  return {
    title: t?.title ?? "",
    description: t?.description ?? "",
    phase_id: t?.phase_id ?? phaseId ?? "",
    due_date: t?.due_date ?? "",
    status: t?.status ?? "a_fazer",
    assignee_type: t?.assignee_type ?? "jk",
    assignee_profile_id: t?.assignee_profile_id ?? "",
    assignee_event_supplier_id: t?.assignee_event_supplier_id ?? "",
    visible_to_host: t?.visible_to_host ?? true,
    host_can_complete: t?.host_can_complete ?? false,
    is_milestone: t?.is_milestone ?? false,
  };
}

/** Drawer da tarefa: editar, checklist, anexos, comentários, pedidos do cliente e histórico. */
export function TaskDrawer({
  data,
  task,
  creating,
  onClose,
}: {
  data: PlanningData;
  task: TaskView | null;
  creating: { phaseId?: string } | null;
  onClose: () => void;
}) {
  const open = Boolean(task || creating);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={task ? "Tarefa" : "Nova tarefa"}
      description={task ? task.title : undefined}
    >
      {/* key: cada tarefa (ou "nova") monta o editor do zero, com o rascunho certo */}
      {open ? (
        <TaskEditor
          key={task?.id ?? `nova-${creating?.phaseId ?? ""}`}
          data={data}
          task={task}
          creating={creating}
          onClose={onClose}
        />
      ) : null}
    </Drawer>
  );
}

function TaskEditor({
  data,
  task,
  creating,
  onClose,
}: {
  data: PlanningData;
  task: TaskView | null;
  creating: { phaseId?: string } | null;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(task, creating?.phaseId));
  const [details, setDetails] = useState<TaskDetails | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const taskId = task?.id;
  const eventId = data.eventId;

  useEffect(() => {
    if (taskId) void getTaskDetails(eventId, taskId).then(setDetails);
  }, [taskId, eventId]);

  const reload = () => {
    if (taskId) void getTaskDetails(data.eventId, taskId).then(setDetails);
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  function payload() {
    return {
      title: draft.title,
      description: draft.description,
      phase_id: draft.phase_id || null,
      status: draft.status,
      assignee_type: draft.assignee_type,
      assignee_profile_id: draft.assignee_type === "equipe" ? draft.assignee_profile_id || null : null,
      assignee_event_supplier_id:
        draft.assignee_type === "fornecedor" ? draft.assignee_event_supplier_id || null : null,
      visible_to_host: draft.visible_to_host,
      host_can_complete: draft.host_can_complete,
      is_milestone: draft.is_milestone,
      // Só manda a data se mudou (manter o prazo relativo ao evento quando não foi mexido).
      ...(task && draft.due_date === (task.due_date ?? "") ? {} : { due_date: draft.due_date || null }),
    };
  }

  const save = () =>
    start(async () => {
      const r = task ? await updateTask(data.eventId, task.id, payload()) : await createTask(data.eventId, payload());
      if (r.error) toast({ title: r.error, tone: "error" });
      else {
        toast({ title: task ? "Tarefa salva" : "Tarefa criada" });
        onClose();
      }
    });

  const footer = (
    <>
      {task ? (
        <Button
          variant="danger"
          className="sm:mr-auto"
          disabled={pending}
          onClick={() => {
            if (!confirm(`Apagar a tarefa "${task.title}"?`)) return;
            start(async () => {
              const r = await deleteTask(data.eventId, task.id);
              if (r.error) toast({ title: r.error, tone: "error" });
              else {
                toast({ title: "Tarefa apagada" });
                onClose();
              }
            });
          }}
        >
          <Icon icon={Trash2} size={18} /> Apagar
        </Button>
      ) : null}
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
      <Button onClick={save} loading={pending} disabled={draft.title.trim().length < 2}>
        {task ? "Salvar" : "Criar tarefa"}
      </Button>
    </>
  );

  return (
    <div className="space-y-6">
      {details?.requests.some((r) => r.status === "pendente") ? (
        <ChangeRequests
          eventId={data.eventId}
          requests={details.requests.filter((r) => r.status === "pendente")}
          onDone={reload}
        />
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Título" htmlFor="t-titulo">
            <Input id="t-titulo" value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Descrição" htmlFor="t-desc" optional>
            <Textarea
              id="t-desc"
              rows={3}
              value={draft.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Prazo"
          htmlFor="t-prazo"
          optional
          hint={
            task?.days_before != null
              ? `${task.days_before} dias antes do evento (recalcula se a data mudar)`
              : undefined
          }
        >
          <DateInput id="t-prazo" value={draft.due_date} onChange={(e) => set("due_date", e.target.value)} />
        </Field>
        <Field label="Status" htmlFor="t-status">
          <Select id="t-status" value={draft.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
            {Object.entries(TASK_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fase" htmlFor="t-fase">
          <Select id="t-fase" value={draft.phase_id} onChange={(e) => set("phase_id", e.target.value)}>
            <option value="">Sem fase</option>
            {data.phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Responsável" htmlFor="t-resp">
          <Select
            id="t-resp"
            value={draft.assignee_type}
            onChange={(e) => {
              const v = e.target.value as AssigneeType;
              set("assignee_type", v);
              if (v === "cliente") set("host_can_complete", true);
            }}
          >
            {Object.entries(ASSIGNEE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        {draft.assignee_type === "equipe" ? (
          <Field label="Pessoa da equipe" htmlFor="t-pessoa">
            <Select
              id="t-pessoa"
              value={draft.assignee_profile_id}
              onChange={(e) => set("assignee_profile_id", e.target.value)}
            >
              <option value="">Escolha…</option>
              {data.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {draft.assignee_type === "fornecedor" ? (
          <Field
            label="Fornecedor"
            htmlFor="t-forn"
            hint={data.suppliers.length ? undefined : "Nenhum fornecedor escolhido ou contratado no evento."}
          >
            <Select
              id="t-forn"
              value={draft.assignee_event_supplier_id}
              onChange={(e) => set("assignee_event_supplier_id", e.target.value)}
            >
              <option value="">Escolha…</option>
              {data.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <div className="sm:col-span-2 grid gap-1">
          <Switch
            id="t-visivel"
            label="Visível ao cliente"
            hint="Aparece na jornada do anfitrião."
            checked={draft.visible_to_host}
            onChange={(e) => set("visible_to_host", e.target.checked)}
          />
          <Switch
            id="t-cliente-conclui"
            label="O cliente pode concluir"
            hint="Padrão: só nas tarefas em que o responsável é o cliente."
            checked={draft.host_can_complete}
            onChange={(e) => set("host_can_complete", e.target.checked)}
          />
          <Switch
            id="t-marco"
            label="Marco"
            hint="Visitas, ensaios e o grande dia ganham destaque na jornada."
            checked={draft.is_milestone}
            onChange={(e) => set("is_milestone", e.target.checked)}
          />
        </div>
      </section>

      {task ? (
        <>
          <Checklist eventId={data.eventId} taskId={task.id} items={details?.checklist} onChange={reload} />
          <Attachments
            eventId={data.eventId}
            orgId={data.orgId}
            taskId={task.id}
            items={details?.attachments}
            onChange={reload}
          />
          <Comments eventId={data.eventId} taskId={task.id} items={details?.comments} onChange={reload} />
          {details?.history.length ? (
            <section>
              <h3 className="text-sm font-semibold text-ink mb-2">Histórico</h3>
              <ol className="space-y-1 text-sm text-ink-mute">
                {details.history.map((h) => (
                  <li key={h.id}>
                    <span className="tabular">{when.format(new Date(h.created_at))}</span> ·{" "}
                    {h.actor_label ?? "Sistema"} {ACTION_TEXT[h.action] ?? h.action}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </>
      ) : null}
      <div className="sticky bottom-0 -mx-5 -mb-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-line bg-white px-5 py-3">
        {footer}
      </div>
    </div>
  );
}

function ChangeRequests({
  eventId,
  requests,
  onDone,
}: {
  eventId: string;
  requests: TaskDetails["requests"];
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <section className="rounded-[10px] border border-pending/40 bg-pending-bg p-4">
      <h3 className="text-sm font-semibold text-pending-text">Pedido do cliente</h3>
      {requests.map((r) => (
        <div key={r.id} className="mt-2">
          <p className="text-[14.5px] text-ink">
            {r.requested_by_name ?? "O cliente"} pediu{" "}
            {r.field === "due_date" ? (
              <>
                nova data: <b className="tabular">{formatDate(r.suggested_value)}</b>
                {r.current_value ? <span className="text-ink-mute"> (era {formatDate(r.current_value)})</span> : null}
              </>
            ) : (
              <>mudar a descrição para: “{r.suggested_value}”</>
            )}
          </p>
          {r.reason ? <p className="text-sm text-ink-soft mt-0.5">Motivo: {r.reason}</p> : null}
          <div className="mt-2 flex gap-2">
            <Button
              variant="primary"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const res = await decideChangeRequest(eventId, r.id, true);
                  toast(res.error ? { title: res.error, tone: "error" } : { title: "Pedido aceito" });
                  onDone();
                })
              }
            >
              <Icon icon={Check} size={18} /> Aceitar
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await decideChangeRequest(eventId, r.id, false);
                  toast(res.error ? { title: res.error, tone: "error" } : { title: "Pedido recusado" });
                  onDone();
                })
              }
            >
              <Icon icon={X} size={18} /> Recusar
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

function Checklist({
  eventId,
  taskId,
  items,
  onChange,
}: {
  eventId: string;
  taskId: string;
  items?: TaskDetails["checklist"];
  onChange: () => void;
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const done = items?.filter((i) => i.done_at).length ?? 0;
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink mb-2">
        Checklist interno{" "}
        {items?.length ? (
          <span className="text-ink-mute font-normal tabular">
            · {done}/{items.length}
          </span>
        ) : null}
      </h3>
      <ul>
        {items?.map((i) => (
          <li key={i.id} className="flex items-center gap-1">
            <Checkbox
              id={`ck-${i.id}`}
              label={i.title}
              defaultChecked={Boolean(i.done_at)}
              onChange={(e) =>
                start(async () => void (await toggleChecklistItem(eventId, i.id, e.target.checked), onChange()))
              }
              className={cn("flex-1", i.done_at && "[&_span]:line-through [&_span]:text-ink-mute")}
            />
            <IconButton
              label={`Apagar item ${i.title}`}
              disabled={pending}
              onClick={() => start(async () => void (await deleteChecklistItem(eventId, i.id), onChange()))}
            >
              <Icon icon={X} size={16} />
            </IconButton>
          </li>
        ))}
      </ul>
      <form
        className="mt-1 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          start(async () => {
            await addChecklistItem(eventId, taskId, text);
            setText("");
            onChange();
          });
        }}
      >
        <Input
          aria-label="Novo item do checklist"
          placeholder="Novo item"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <IconButton
          label="Adicionar item"
          type="submit"
          disabled={pending || !text.trim()}
          className="border border-line"
        >
          <Icon icon={Plus} size={18} />
        </IconButton>
      </form>
    </section>
  );
}

function Attachments({
  eventId,
  orgId,
  taskId,
  items,
  onChange,
}: {
  eventId: string;
  orgId: string;
  taskId: string;
  items?: TaskDetails["attachments"];
  onChange: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();

  async function upload(file: File) {
    if (file.size > 25 * 1024 * 1024) {
      toast({ title: "Arquivo grande demais (máximo 25 MB)", tone: "error" });
      return;
    }
    setBusy(true);
    try {
      const safe = file.name
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .slice(-80);
      const path = `${orgId}/${eventId}/tarefas/${taskId}/${Date.now()}-${safe}`;
      const { error } = await createClient()
        .storage.from("attachments")
        .upload(path, file, { contentType: file.type || undefined });
      if (error) throw new Error(error.message);
      const r = await addAttachment(eventId, taskId, {
        path,
        name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
      });
      if (r.error) throw new Error(r.error);
      toast({ title: "Anexo enviado" });
      onChange();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast({
        title: "Não foi possível anexar",
        description: /row-level/i.test(msg) ? "Sem permissão para anexar neste evento." : msg,
        tone: "error",
      });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <section>
      <h3 className="text-sm font-semibold text-ink mb-2">Anexos</h3>
      {items?.length ? (
        <ul className="divide-y divide-line rounded-[10px] border border-line mb-2">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-1 px-3 py-1.5">
              <Icon icon={Paperclip} size={16} className="text-ink-mute shrink-0" />
              <button
                type="button"
                className="flex-1 min-w-0 truncate text-left text-[14.5px] text-forest-deep hover:underline underline-offset-4 min-h-9"
                onClick={() =>
                  start(async () => {
                    const r = await attachmentUrl(eventId, a.id);
                    if (r.url) window.open(r.url, "_blank", "noopener");
                    else toast({ title: r.error ?? "Erro", tone: "error" });
                  })
                }
              >
                {a.name}
              </button>
              <IconButton
                label={
                  a.visible_to_host
                    ? "Visível ao cliente (tocar para esconder)"
                    : "Só a JK vê (tocar para mostrar ao cliente)"
                }
                onClick={() =>
                  start(async () => void (await setAttachmentVisible(eventId, a.id, !a.visible_to_host), onChange()))
                }
              >
                <Icon icon={a.visible_to_host ? Eye : EyeOff} size={17} />
              </IconButton>
              <IconButton
                label={`Apagar ${a.name}`}
                disabled={pending}
                onClick={() => {
                  if (!confirm(`Apagar o anexo "${a.name}"?`)) return;
                  start(async () => void (await deleteAttachment(eventId, a.id), onChange()));
                }}
              >
                <Icon icon={Trash2} size={17} />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
        }}
      />
      <Button variant="secondary" loading={busy} onClick={() => input.current?.click()}>
        <Icon icon={Download} size={18} className="rotate-180" /> Anexar arquivo
      </Button>
      <p className="mt-1 text-xs text-ink-mute">Contrato, orçamento, referência de decoração. Por padrão só a JK vê.</p>
    </section>
  );
}

function Comments({
  eventId,
  taskId,
  items,
  onChange,
}: {
  eventId: string;
  taskId: string;
  items?: TaskDetails["comments"];
  onChange: () => void;
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink mb-2">Comentários</h3>
      {items?.length ? (
        <ul className="space-y-2 mb-3">
          {items.map((c) => (
            <li
              key={c.id}
              className={cn("rounded-[10px] p-3", c.author_type === "anfitriao" ? "bg-[#F7EEF1]" : "bg-paper")}
            >
              <p className="text-xs text-ink-mute">
                <b className="text-ink font-medium">{c.author_name ?? "Alguém"}</b>
                {c.author_type === "anfitriao" ? " (cliente)" : ""} ·{" "}
                <span className="tabular">{when.format(new Date(c.created_at))}</span>
              </p>
              <p className="mt-0.5 text-[14.5px] whitespace-pre-line">{c.body}</p>
              {c.suggested_due_date ? (
                <p className="mt-1 text-sm text-pending-text">Sugeriu a data {formatDate(c.suggested_due_date)}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : items ? (
        <p className="text-sm text-ink-mute mb-2">Nenhum comentário ainda.</p>
      ) : null}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addComment(eventId, taskId, text);
            if (r.error) toast({ title: r.error, tone: "error" });
            else {
              setText("");
              onChange();
            }
          });
        }}
      >
        <Textarea
          aria-label="Escreva um comentário"
          rows={2}
          placeholder="Escreva um comentário"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <IconButton
          label="Enviar comentário"
          type="submit"
          disabled={pending || !text.trim()}
          className="bg-jk text-paper hover:bg-jk-hover hover:text-paper"
        >
          <Icon icon={Send} size={18} />
        </IconButton>
      </form>
    </section>
  );
}
