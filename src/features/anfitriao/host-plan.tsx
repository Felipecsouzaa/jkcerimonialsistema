"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, Circle, CircleCheck, Flag, Heart, MessageSquare, Paperclip, Send } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Progress } from "@/components/ui/card";
import { Drawer } from "@/components/ui/dialog";
import { DateInput, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TIME_ZONE, daysUntil, formatDate, formatDateLong } from "@/lib/dates";
import { hostComment, hostRequestChange, hostSetTaskDone, hostTaskDetails, type HostTaskDetails } from "./host-actions";
import type { HostPlan, HostTask } from "./queries";

const NAME_KEY = "jk-anfitriao-nome";
const when = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function Assignee({ t }: { t: HostTask }) {
  if (t.assignee_type === "cliente")
    return (
      <span className="inline-flex items-center gap-1 text-[#8E4A60]">
        <Icon icon={Heart} size={14} /> Vocês
      </span>
    );
  if (t.assignee_type === "fornecedor") return <span>{t.supplier ?? "Fornecedor"}</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex size-5 items-center justify-center rounded-full bg-jk">
        <img src="/brand/monograma-jk-branco.svg" alt="" className="w-2.5" />
      </span>
      JK
    </span>
  );
}

/** Selo com o monograma ao concluir uma tarefa do cliente (some sozinho). */
function DoneSeal({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <div className="jk-seal flex size-36 items-center justify-center rounded-full bg-jk shadow-[0_20px_60px_rgba(13,46,30,.35)]">
        <img src="/brand/monograma-jk-branco.svg" alt="" className="w-16" />
      </div>
      <style>{`
        .jk-seal { animation: jk-seal 1.1s cubic-bezier(.16,1,.3,1) both; }
        @keyframes jk-seal { 0% { opacity: 0; transform: scale(.6) rotate(-12deg); } 35% { opacity: 1; transform: scale(1.05) rotate(0); } 75% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(.96); } }
        @media (prefers-reduced-motion: reduce) { .jk-seal { animation: jk-seal-fade 1s both; } @keyframes jk-seal-fade { 0%,100% { opacity: 0 } 30%,70% { opacity: 1 } } }
      `}</style>
    </div>
  );
}

/** "Nosso planejamento": a jornada na versão do cliente. */
export function HostPlanView({ token, plan, today }: { token: string; plan: HostPlan; today: string }) {
  const [seal, setSeal] = useState(false);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const openId = params.get("tarefa");
  const open = plan.tasks.find((t) => t.id === openId) ?? null;
  const setOpen = (id: string | null) => router.replace(id ? `${pathname}?tarefa=${id}` : pathname, { scroll: false });

  const done = plan.tasks.filter((t) => t.status === "concluida").length;
  const days = daysUntil(plan.event_date);
  const mine = plan.tasks.filter((t) => t.host_can_complete && t.status !== "concluida");
  const groups = useMemo(() => {
    const list = plan.phases.map((p) => ({ id: p.id as string | null, name: p.name, tasks: plan.tasks.filter((t) => t.phase_id === p.id) }));
    const loose = plan.tasks.filter((t) => !t.phase_id || !plan.phases.some((p) => p.id === t.phase_id));
    if (loose.length) list.push({ id: null, name: "Outras", tasks: loose });
    return list.filter((g) => g.tasks.length);
  }, [plan]);

  const celebrate = () => {
    setSeal(true);
    window.setTimeout(() => setSeal(false), 1150);
  };

  if (!plan.tasks.length) {
    return (
      <Card className="p-6 text-center">
        <p className="font-display text-[26px] text-ink">O planejamento está sendo preparado</p>
        <p className="mt-1 text-ink-mute">Assim que a JK montar a jornada do evento, ela aparece aqui.</p>
      </Card>
    );
  }

  return (
    <>
      <h1 className="font-display text-[32px] leading-tight text-ink mb-4">Nosso planejamento</h1>
      <Card className="p-5 mb-4">
        <p className="font-display text-[36px] leading-none text-ink">
          {days > 1 ? `Faltam ${days} dias` : days === 1 ? "É amanhã!" : days === 0 ? "É hoje!" : "Foi lindo!"}
        </p>
        <p className="mt-1 mb-4 text-sm text-ink-mute first-letter:uppercase">{formatDateLong(plan.event_date)}</p>
        <Progress value={(done / plan.tasks.length) * 100} label="do planejamento concluído" />
      </Card>

      {mine.length ? (
        <section className="mb-6">
          <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-[#8E4A60] mb-2">Suas tarefas</h2>
          <ul className="space-y-2">
            {mine.map((t) => (
              <TaskRow key={t.id} token={token} t={t} today={today} highlight onOpen={() => setOpen(t.id)} onDone={celebrate} />
            ))}
          </ul>
        </section>
      ) : null}

      <ol className="space-y-6">
        {groups.map((g) => (
          <Phase key={g.id ?? "outras"} name={g.name} tasks={g.tasks} token={token} today={today} onOpen={setOpen} onDone={celebrate} />
        ))}
      </ol>

      <TaskDrawer token={token} task={open} today={today} onClose={() => setOpen(null)} />
      <DoneSeal show={seal} />
    </>
  );
}

function Phase({
  name,
  tasks,
  token,
  today,
  onOpen,
  onDone,
}: {
  name: string;
  tasks: HostTask[];
  token: string;
  today: string;
  onOpen: (id: string) => void;
  onDone: () => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const open = tasks.filter((t) => t.status !== "concluida");
  const done = tasks.filter((t) => t.status === "concluida");
  return (
    <li>
      <div className="flex items-center gap-3 mb-2">
        <span className={cn("size-3 rounded-full ring-4 ring-paper", open.length ? "bg-forest/40" : "bg-ok")} aria-hidden="true" />
        <h3 className="font-display text-[24px] leading-tight text-ink">{name}</h3>
        <span className="text-sm text-ink-mute tabular">
          {done.length}/{tasks.length}
        </span>
      </div>
      <ul className="ml-[5px] border-l-2 border-line pl-5 space-y-2">
        {open.map((t) => (
          <TaskRow key={t.id} token={token} t={t} today={today} onOpen={() => onOpen(t.id)} onDone={onDone} />
        ))}
        {done.length ? (
          <li>
            <button type="button" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)} className="inline-flex items-center gap-1 text-sm text-ink-mute min-h-9">
              <Icon icon={ChevronDown} size={16} className={cn("transition-transform", showDone && "rotate-180")} />
              {done.length} concluída{done.length > 1 ? "s" : ""}
            </button>
          </li>
        ) : null}
        {showDone ? done.map((t) => <TaskRow key={t.id} token={token} t={t} today={today} onOpen={() => onOpen(t.id)} onDone={onDone} />) : null}
      </ul>
    </li>
  );
}

function TaskRow({
  token,
  t,
  today,
  highlight = false,
  onOpen,
  onDone,
}: {
  token: string;
  t: HostTask;
  today: string;
  highlight?: boolean;
  onOpen: () => void;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const isDone = t.status === "concluida";
  const overdue = !isDone && t.due_date && t.due_date < today;
  return (
    <li
      className={cn(
        "flex items-start gap-2 rounded-[12px] border bg-white p-3",
        highlight ? "border-[#E3C3CD]" : overdue ? "border-declined/40" : "border-line",
        t.is_milestone && "border-l-4 border-l-forest",
      )}
    >
      {t.host_can_complete ? (
        <button
          type="button"
          disabled={pending}
          aria-label={isDone ? `Reabrir ${t.title}` : `Concluir ${t.title}`}
          onClick={() =>
            start(async () => {
              const r = await hostSetTaskDone(token, t.id, !isDone);
              if (r.error) toast({ title: r.error, tone: "error" });
              else if (!isDone) onDone();
            })
          }
          className="-m-1.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          <Icon icon={isDone ? CircleCheck : Circle} size={24} className={isDone ? "text-ok" : "text-[#8E4A60]"} />
        </button>
      ) : (
        <span className="inline-flex size-8 shrink-0 items-center justify-center" aria-hidden="true">
          <Icon icon={isDone ? CircleCheck : t.is_milestone ? Flag : Circle} size={20} className={isDone ? "text-ok" : "text-ink-mute/60"} />
        </span>
      )}
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn("block", isDone ? "text-ink-mute line-through" : "text-ink", t.is_milestone && "font-medium")}>{t.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-ink-mute">
          {t.due_date ? (
            <span className={cn("inline-flex items-center gap-1 tabular", overdue && "text-declined-text")}>
              <Icon icon={CalendarDays} size={14} />
              {overdue ? "Atrasada · " : ""}
              {t.is_milestone ? formatDateLong(t.due_date) : formatDate(t.due_date)}
            </span>
          ) : null}
          <Assignee t={t} />
          {t.comments ? (
            <span className="inline-flex items-center gap-0.5">
              <Icon icon={MessageSquare} size={14} /> {t.comments}
            </span>
          ) : null}
          {t.pending_request ? <Badge tone="pending">pedido enviado</Badge> : null}
        </span>
      </button>
    </li>
  );
}

function TaskDrawer({ token, task, today, onClose }: { token: string; task: HostTask | null; today: string; onClose: () => void }) {
  return (
    <Drawer open={Boolean(task)} onClose={onClose} title={task?.title ?? ""} description={task?.due_date ? `Até ${formatDate(task.due_date)}` : undefined}>
      {task ? <TaskBody key={task.id} token={token} task={task} today={today} /> : null}
    </Drawer>
  );
}

function TaskBody({ token, task, today }: { token: string; task: HostTask; today: string }) {
  const [details, setDetails] = useState<HostTaskDetails | null>(null);
  // Nome lembrado neste aparelho (no servidor, vazio).
  const stored = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(NAME_KEY) ?? "",
    () => "",
  );
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? stored;
  const [body, setBody] = useState("");
  const [asking, setAsking] = useState(false);
  const [field, setField] = useState<"due_date" | "description">("due_date");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  useEffect(() => {
    void hostTaskDetails(token, task.id).then(setDetails);
  }, [token, task.id]);

  const reload = () => {
    void hostTaskDetails(token, task.id).then(setDetails);
    router.refresh();
  };
  const remember = (n: string) => {
    setTyped(n);
    localStorage.setItem(NAME_KEY, n);
  };
  const pendingRequest = details?.requests.find((r) => r.status === "pendente");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <StatusBadge kind="tarefa" status={task.status} />
        {task.due_date && task.due_date < today && task.status !== "concluida" ? <Badge tone="declined">Atrasada</Badge> : null}
      </div>
      {task.description ? <p className="text-ink-soft whitespace-pre-line">{task.description}</p> : null}

      {details?.attachments.length ? (
        <section>
          <h3 className="text-sm font-semibold text-ink mb-1">Arquivos</h3>
          <ul className="text-sm text-ink-soft space-y-1">
            {details.attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-1.5">
                <Icon icon={Paperclip} size={15} /> {a.name}
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-mute mt-1">Peça à JK para mandar o arquivo, se precisar.</p>
        </section>
      ) : null}

      <section>
        <h3 className="text-sm font-semibold text-ink mb-2">Conversa com a JK</h3>
        {details?.comments.length ? (
          <ul className="space-y-2 mb-3">
            {details.comments.map((c) => (
              <li key={c.id} className={cn("rounded-[12px] p-3 max-w-[90%]", c.from_host ? "ml-auto bg-[#F7EEF1]" : "bg-paper")}>
                <p className="text-xs text-ink-mute">
                  <b className="text-ink font-medium">{c.from_host ? c.author : `${c.author} (JK)`}</b> · {when.format(new Date(c.created_at))}
                </p>
                <p className="text-[15px] whitespace-pre-line">{c.body}</p>
              </li>
            ))}
          </ul>
        ) : details ? (
          <p className="text-sm text-ink-mute mb-2">Nenhuma mensagem ainda. Tire dúvidas ou deixe um recado.</p>
        ) : null}
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await hostComment(token, task.id, name, body);
              if (r.error) toast({ title: r.error, tone: "error" });
              else {
                setBody("");
                toast({ title: "Mensagem enviada para a JK" });
                reload();
              }
            });
          }}
        >
          {!stored || typed !== null ? <Input aria-label="Seu nome" placeholder="Seu nome" value={name} onChange={(e) => remember(e.target.value)} /> : null}
          <div className="flex items-end gap-2">
            <Textarea aria-label="Mensagem" rows={2} placeholder="Escreva aqui…" value={body} onChange={(e) => setBody(e.target.value)} />
            <button
              type="submit"
              aria-label="Enviar mensagem"
              disabled={pending || !body.trim()}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[8px] bg-jk text-paper disabled:opacity-50"
            >
              <Icon icon={Send} size={18} />
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-[12px] border border-line p-4">
        {pendingRequest ? (
          <p className="text-sm text-pending-text">
            Pedido enviado: {pendingRequest.field === "due_date" ? `nova data ${formatDate(pendingRequest.suggested_value)}` : "mudar a descrição"}. A JK vai
            responder em breve.
          </p>
        ) : asking ? (
          <div className="space-y-3">
            <Field label="O que vocês querem mudar?" htmlFor="campo-pedido">
              <Select id="campo-pedido" value={field} onChange={(e) => setField(e.target.value as typeof field)}>
                <option value="due_date">A data</option>
                <option value="description">A descrição</option>
              </Select>
            </Field>
            {field === "due_date" ? (
              <Field label="Nova data" htmlFor="valor-pedido">
                <DateInput id="valor-pedido" value={value} onChange={(e) => setValue(e.target.value)} />
              </Field>
            ) : (
              <Field label="Como deveria ser" htmlFor="valor-pedido">
                <Textarea id="valor-pedido" rows={2} value={value} onChange={(e) => setValue(e.target.value)} />
              </Field>
            )}
            <Field label="Motivo" htmlFor="motivo-pedido" optional>
              <Input id="motivo-pedido" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            {!stored || typed !== null ? (
              <Field label="Seu nome" htmlFor="nome-pedido">
                <Input id="nome-pedido" value={name} onChange={(e) => remember(e.target.value)} />
              </Field>
            ) : null}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setAsking(false)}>
                Cancelar
              </Button>
              <Button
                loading={pending}
                disabled={!value.trim()}
                onClick={() =>
                  start(async () => {
                    const r = await hostRequestChange(token, task.id, { field, value, reason, name });
                    if (r.error) toast({ title: r.error, tone: "error" });
                    else {
                      toast({ title: "Pedido enviado para a JK" });
                      setAsking(false);
                      reload();
                    }
                  })
                }
              >
                Enviar pedido
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="text-sm text-forest-deep underline underline-offset-4 min-h-9">
            Pedir mudança de data ou de descrição
          </button>
        )}
      </section>
    </div>
  );
}
