"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, EyeOff, Flag, MessageSquare, Paperclip, Plus } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, Progress } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { WEEKDAY_LETTER, WEEKDAY_SHORT, addMonths, monthGrid, monthLabel, sameMonth } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { daysUntil, formatDate, formatDateLong } from "@/lib/dates";
import { setTaskStatus } from "./actions";
import { Board } from "./board";
import { GeneratePlanButton } from "./generate-plan";
import { AssigneeAvatar, assigneeName, isOverdue, type PlanningData, type TaskView } from "./shared";
import { TaskDrawer } from "./task-drawer";

type View = "jornada" | "quadro" | "calendario";
const VIEWS: Record<View, string> = { jornada: "Jornada", quadro: "Quadro", calendario: "Calendário" };

export function PlanningView({ data }: { data: PlanningData }) {
  const [view, setView] = useState<View>("jornada");
  const [openTask, setOpenTask] = useState<TaskView | null>(null);
  const [creating, setCreating] = useState<{ phaseId?: string } | null>(null);

  const total = data.tasks.length;
  const done = data.tasks.filter((t) => t.status === "concluida").length;
  const days = daysUntil(data.eventDate);
  const next = useMemo(
    () =>
      data.tasks
        .filter((t) => t.status !== "concluida")
        .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
        .slice(0, 3),
    [data.tasks],
  );
  const pendingRequests = data.tasks.reduce((n, t) => n + t.pendingRequests, 0);

  if (!total) {
    return (
      <>
        <Card>
          <EmptyState
            title="Planejamento ainda não criado"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {data.templates.length ? <GeneratePlanButton eventId={data.eventId} templates={data.templates} /> : null}
                <Button variant="secondary" onClick={() => setCreating({})}>
                  <Icon icon={Plus} size={18} /> Tarefa avulsa
                </Button>
              </div>
            }
          >
            Crie a partir do modelo do tipo do evento: as datas são calculadas a partir da data da festa.
          </EmptyState>
        </Card>
        <TaskDrawer data={data} task={null} creating={creating} onClose={() => setCreating(null)} />
      </>
    );
  }

  return (
    <>
      {/* Topo: contagem regressiva, progresso e próximos passos */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr] mb-6">
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <p className="font-display text-[34px] leading-none text-ink">
              {days > 1 ? `Faltam ${days} dias` : days === 1 ? "É amanhã" : days === 0 ? "É hoje!" : "Evento realizado"}
            </p>
            <p className="mt-1 text-sm text-ink-mute first-letter:uppercase">{formatDateLong(data.eventDate)}</p>
          </div>
          <Progress value={(done / total) * 100} label={`${done} de ${total} tarefas concluídas`} />
          {pendingRequests ? (
            <Badge tone="pending" className="self-start">
              {pendingRequests} pedido{pendingRequests > 1 ? "s" : ""} do cliente aguardando
            </Badge>
          ) : null}
        </Card>
        <Card className="p-5">
          <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep mb-3">Próximos passos</h2>
          {next.length ? (
            <ul className="space-y-2">
              {next.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpenTask(t)} className="w-full flex items-center gap-3 text-left rounded-[8px] hover:bg-paper p-1.5 -m-1.5">
                    <AssigneeAvatar task={t} people={data.people} suppliers={data.suppliers} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{t.title}</span>
                      <span className={cn("block text-sm tabular", isOverdue(t, data.today) ? "text-declined-text" : "text-ink-mute")}>
                        {t.due_date ? `${isOverdue(t, data.today) ? "Atrasada · " : ""}${formatDate(t.due_date)}` : "Sem prazo"} ·{" "}
                        {assigneeName(t, data.people, data.suppliers)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-mute">Tudo concluído. 🎉</p>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="Vista do planejamento" className="inline-flex rounded-[var(--radius-btn)] border border-line bg-white p-0.5">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={v === view}
              onClick={() => setView(v)}
              className={cn(
                "inline-flex items-center min-h-10 px-4 rounded-[6px] text-sm font-medium transition-colors",
                v === view ? "bg-jk text-paper" : "text-ink-mute hover:text-jk",
              )}
            >
              {VIEWS[v]}
            </button>
          ))}
        </div>
        <Button onClick={() => setCreating({})}>
          <Icon icon={Plus} size={18} /> Nova tarefa
        </Button>
      </div>

      {view === "jornada" ? (
        <Journey data={data} onOpen={setOpenTask} onCreate={(phaseId) => setCreating({ phaseId })} />
      ) : view === "quadro" ? (
        <Board data={data} onOpen={setOpenTask} />
      ) : (
        <TaskCalendar data={data} onOpen={setOpenTask} />
      )}

      <TaskDrawer
        data={data}
        task={openTask ? (data.tasks.find((t) => t.id === openTask.id) ?? openTask) : null}
        creating={creating}
        onClose={() => {
          setOpenTask(null);
          setCreating(null);
        }}
      />
    </>
  );
}

/** Vista 1: linha do tempo vertical, agrupada por fase. */
function Journey({ data, onOpen, onCreate }: { data: PlanningData; onOpen: (t: TaskView) => void; onCreate: (phaseId?: string) => void }) {
  const groups = useMemo(() => {
    const list = data.phases.map((p) => ({ id: p.id as string | null, name: p.name, tasks: data.tasks.filter((t) => t.phase_id === p.id) }));
    const loose = data.tasks.filter((t) => !t.phase_id || !data.phases.some((p) => p.id === t.phase_id));
    if (loose.length) list.push({ id: null, name: "Outras tarefas", tasks: loose });
    return list.filter((g) => g.tasks.length || g.id);
  }, [data.phases, data.tasks]);

  return (
    <ol className="space-y-6">
      {groups.map((g) => (
        <PhaseBlock key={g.id ?? "outras"} group={g} data={data} onOpen={onOpen} onCreate={() => onCreate(g.id ?? undefined)} />
      ))}
    </ol>
  );
}

function PhaseBlock({
  group,
  data,
  onOpen,
  onCreate,
}: {
  group: { id: string | null; name: string; tasks: TaskView[] };
  data: PlanningData;
  onOpen: (t: TaskView) => void;
  onCreate: () => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const open = [...group.tasks].filter((t) => t.status !== "concluida").sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const done = group.tasks.filter((t) => t.status === "concluida");
  const allDone = group.tasks.length > 0 && open.length === 0;

  return (
    <li>
      <div className="flex items-center gap-3 mb-2">
        <span className={cn("size-3 rounded-full ring-4 ring-paper", allDone ? "bg-ok" : "bg-forest/40")} aria-hidden="true" />
        <h3 className="font-display text-[24px] leading-tight text-ink">{group.name}</h3>
        <span className="text-sm text-ink-mute tabular">
          {done.length}/{group.tasks.length}
        </span>
        <IconButton label={`Nova tarefa em ${group.name}`} onClick={onCreate} className="ml-auto size-9">
          <Icon icon={Plus} size={18} />
        </IconButton>
      </div>
      <div className="ml-[5px] border-l-2 border-line pl-5 space-y-2">
        {open.map((t) => (
          <JourneyTask key={t.id} task={t} data={data} onOpen={onOpen} />
        ))}
        {done.length ? (
          <div>
            <button
              type="button"
              aria-expanded={showDone}
              onClick={() => setShowDone((v) => !v)}
              className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-jk min-h-9"
            >
              <Icon icon={ChevronDown} size={16} className={cn("transition-transform", showDone && "rotate-180")} />
              {done.length} concluída{done.length > 1 ? "s" : ""}
            </button>
            {showDone ? (
              <div className="space-y-2 mt-1">
                {done.map((t) => (
                  <JourneyTask key={t.id} task={t} data={data} onOpen={onOpen} />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {!group.tasks.length ? <p className="text-sm text-ink-mute py-1">Nenhuma tarefa nesta fase.</p> : null}
      </div>
    </li>
  );
}

function JourneyTask({ task: t, data, onOpen }: { task: TaskView; data: PlanningData; onOpen: (t: TaskView) => void }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const overdue = isOverdue(t, data.today);
  const isDone = t.status === "concluida";

  return (
    <div
      className={cn(
        "group flex items-start gap-3 rounded-[10px] border bg-white p-3 transition-colors hover:border-jk/25",
        overdue ? "border-declined/40" : "border-line",
        t.is_milestone && "border-l-4 border-l-forest",
      )}
    >
      <IconButton
        label={isDone ? `Reabrir ${t.title}` : `Concluir ${t.title}`}
        disabled={pending}
        className="-m-2 shrink-0"
        onClick={() =>
          start(async () => {
            const r = await setTaskStatus(data.eventId, t.id, isDone ? "a_fazer" : "concluida");
            if (r.error) toast({ title: r.error, tone: "error" });
          })
        }
      >
        <Icon icon={isDone ? CircleCheck : Circle} size={22} className={isDone ? "text-ok" : "text-ink-mute"} />
      </IconButton>
      <button type="button" onClick={() => onOpen(t)} className="min-w-0 flex-1 text-left">
        <span className={cn("flex items-center gap-1.5", isDone ? "text-ink-mute line-through" : "text-ink", t.is_milestone && "font-medium")}>
          {t.is_milestone ? <Icon icon={Flag} size={16} className="text-forest shrink-0" /> : null}
          {t.title}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-mute">
          {t.due_date ? (
            <span className={cn("inline-flex items-center gap-1 tabular", overdue && "text-declined-text font-medium")}>
              <Icon icon={CalendarDays} size={14} />
              {overdue ? "Atrasada · " : ""}
              {t.is_milestone ? formatDateLong(t.due_date) : formatDate(t.due_date)}
            </span>
          ) : (
            <span>Sem prazo</span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <AssigneeAvatar task={t} people={data.people} suppliers={data.suppliers} size={20} />
            {assigneeName(t, data.people, data.suppliers)}
          </span>
          {t.comments ? (
            <span className="inline-flex items-center gap-0.5">
              <Icon icon={MessageSquare} size={14} /> {t.comments}
            </span>
          ) : null}
          {t.attachments ? (
            <span className="inline-flex items-center gap-0.5">
              <Icon icon={Paperclip} size={14} /> {t.attachments}
            </span>
          ) : null}
          {!t.visible_to_host ? (
            <span className="inline-flex items-center gap-0.5" title="O cliente não vê esta tarefa">
              <Icon icon={EyeOff} size={14} /> interna
            </span>
          ) : null}
        </span>
      </button>
      <span className="hidden sm:flex flex-col items-end gap-1">
        {t.status !== "a_fazer" && !isDone ? <StatusBadge kind="tarefa" status={t.status} /> : null}
        {t.pendingRequests ? <Badge tone="pending">Pedido do cliente</Badge> : null}
      </span>
    </div>
  );
}

/** Vista 3: tarefas no calendário do mês. */
function TaskCalendar({ data, onOpen }: { data: PlanningData; onOpen: (t: TaskView) => void }) {
  const firstDue = data.tasks.filter((t) => t.status !== "concluida" && t.due_date).map((t) => t.due_date as string).sort()[0];
  const [month, setMonth] = useState(() => (firstDue && firstDue > data.today ? firstDue : data.today));
  const byDay = useMemo(() => {
    const m = new Map<string, TaskView[]>();
    for (const t of data.tasks) if (t.due_date) m.set(t.due_date, [...(m.get(t.due_date) ?? []), t]);
    return m;
  }, [data.tasks]);
  const weeks = monthGrid(month);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-1 px-3 py-2 border-b border-line">
        <IconButton label="Mês anterior" onClick={() => setMonth(addMonths(month, -1))}>
          <Icon icon={ChevronLeft} />
        </IconButton>
        <IconButton label="Próximo mês" onClick={() => setMonth(addMonths(month, 1))}>
          <Icon icon={ChevronRight} />
        </IconButton>
        <h3 className="ml-1 font-semibold text-ink first-letter:uppercase">{monthLabel(month)}</h3>
      </div>
      <div className="grid grid-cols-7 border-b border-line bg-paper/60" aria-hidden="true">
        {WEEKDAY_SHORT.map((d, i) => (
          <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-[.06em] text-ink-mute">
            <span className="hidden md:inline">{d}</span>
            <span className="md:hidden">{WEEKDAY_LETTER[i]}</span>
          </div>
        ))}
      </div>
      {weeks.map((w) => (
        <div key={w[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
          {w.map((d) => {
            const list = byDay.get(d) ?? [];
            const isEvent = d === data.eventDate;
            return (
              <div key={d} className={cn("min-h-16 md:min-h-28 border-r border-line last:border-r-0 p-1", !sameMonth(d, month) && "bg-paper/50", isEvent && "bg-ok-bg/60")}>
                <span
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded-full text-xs tabular",
                    d === data.today ? "bg-jk text-paper font-semibold" : sameMonth(d, month) ? "text-ink" : "text-ink-mute/60",
                  )}
                >
                  {Number(d.slice(8))}
                </span>
                <div className="space-y-0.5 mt-0.5">
                  {list.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpen(t)}
                      title={t.title}
                      className={cn(
                        "block w-full truncate rounded px-1 text-left text-[11px] md:text-xs",
                        t.status === "concluida" ? "bg-ok-bg text-forest-deep line-through" : isOverdue(t, data.today) ? "bg-declined-bg text-declined-text" : "bg-paper-2 text-ink",
                      )}
                    >
                      {t.title}
                    </button>
                  ))}
                  {list.length > 3 ? <span className="block px-1 text-[11px] text-ink-mute">+{list.length - 3}</span> : null}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </Card>
  );
}
