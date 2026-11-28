"use client";

import { useMemo, useState, useTransition } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarDays, MessageSquare, Paperclip } from "lucide-react";
import { Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import type { TaskStatus } from "@/types/db";
import { setTaskStatus } from "./actions";
import { AssigneeAvatar, TASK_STATUS_LABEL, assigneeName, isOverdue, type PlanningData, type TaskView } from "./shared";

const COLUMNS: TaskStatus[] = ["a_fazer", "em_andamento", "aguardando_cliente", "concluida"];

// Depois de soltar um card, o navegador ainda dispara um "clique": ignoramos esse clique.
const lastDrop = { at: 0 };

/** Quadro (kanban) com arrastar e soltar. No celular, segure o card por um instante para arrastar. */
export function Board({ data, onOpen }: { data: PlanningData; onOpen: (t: TaskView) => void }) {
  const [assignee, setAssignee] = useState("");
  const [phase, setPhase] = useState("");
  // Estado otimista: o card muda de coluna na hora; o servidor confirma depois.
  const [moved, setMoved] = useState<Record<string, TaskStatus>>({});
  const [, start] = useTransition();
  const toast = useToast();

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const tasks = useMemo(
    () =>
      data.tasks
        .map((t) => (moved[t.id] ? { ...t, status: moved[t.id] } : t))
        .filter((t) => {
          if (phase && (t.phase_id ?? "sem") !== phase) return false;
          if (!assignee) return true;
          if (assignee.startsWith("p:")) return t.assignee_type === "equipe" && t.assignee_profile_id === assignee.slice(2);
          return t.assignee_type === assignee;
        }),
    [data.tasks, moved, phase, assignee],
  );

  function onDragEnd(e: DragEndEvent) {
    lastDrop.at = Date.now();
    const id = String(e.active.id);
    const to = e.over?.id as TaskStatus | undefined;
    const task = tasks.find((t) => t.id === id);
    if (!task || !to || task.status === to) return;
    setMoved((m) => ({ ...m, [id]: to }));
    start(async () => {
      const r = await setTaskStatus(data.eventId, id, to);
      if (r.error) {
        toast({ title: r.error, tone: "error" });
        setMoved((m) => {
          const next = { ...m };
          delete next[id];
          return next;
        });
      }
    });
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 mb-4 sm:flex">
        <div className="sm:w-56">
          <Select aria-label="Filtrar por responsável" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Todos os responsáveis</option>
            <option value="jk">JK</option>
            <option value="cliente">Cliente</option>
            <option value="fornecedor">Fornecedores</option>
            {data.people.map((p) => (
              <option key={p.id} value={`p:${p.id}`}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:w-56">
          <Select aria-label="Filtrar por fase" value={phase} onChange={(e) => setPhase(e.target.value)}>
            <option value="">Todas as fases</option>
            {data.phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <DndContext id="planejamento-quadro" sensors={sensors} onDragEnd={onDragEnd}>
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
          {COLUMNS.map((col) => (
            <Column key={col} status={col} tasks={tasks.filter((t) => t.status === col)} data={data} onOpen={onOpen} />
          ))}
        </div>
      </DndContext>
      <p className="mt-2 text-xs text-ink-mute">
        Arraste os cards entre as colunas. No celular, segure o card por um instante antes de arrastar.
      </p>
    </>
  );
}

function Column({
  status,
  tasks,
  data,
  onOpen,
}: {
  status: TaskStatus;
  tasks: TaskView[];
  data: PlanningData;
  onOpen: (t: TaskView) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const sorted = [...tasks].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  return (
    <section
      ref={setNodeRef}
      aria-label={TASK_STATUS_LABEL[status]}
      className={cn(
        "snap-start shrink-0 w-[78vw] sm:w-72 lg:w-auto rounded-[var(--radius-card)] bg-paper-2/70 p-2.5 min-h-64 transition-colors",
        isOver && "bg-ok-bg",
      )}
    >
      <h3 className="flex items-center justify-between px-1 pb-2 text-sm font-semibold text-ink">
        {TASK_STATUS_LABEL[status]}
        <span className="rounded-full bg-white px-2 text-xs text-ink-mute tabular">{tasks.length}</span>
      </h3>
      <ul className="space-y-2">
        {sorted.map((t) => (
          <BoardCard key={t.id} task={t} data={data} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  );
}

function BoardCard({ task, data, onOpen }: { task: TaskView; data: PlanningData; onOpen: (t: TaskView) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const overdue = isOverdue(task, data.today);
  return (
    <li
      ref={setNodeRef}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn("touch-manipulation", isDragging && "relative z-10 opacity-90")}
    >
      <div
        {...listeners}
        {...attributes}
        role="button"
        tabIndex={0}
        aria-roledescription="tarefa arrastável"
        aria-label={`${task.title}. ${TASK_STATUS_LABEL[task.status]}. Enter para abrir, espaço para arrastar.`}
        onClick={() => {
          if (Date.now() - lastDrop.at > 300) onOpen(task);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen(task);
          listeners?.onKeyDown?.(e);
        }}
        className={cn(
          "block w-full text-left rounded-[10px] border bg-white p-3 cursor-grab active:cursor-grabbing select-none shadow-[0_1px_0_rgba(13,46,30,.04)]",
          overdue ? "border-declined/40" : "border-line",
          isDragging && "shadow-[0_8px_24px_rgba(13,46,30,.18)]",
        )}
      >
        <p className={cn("text-[14.5px] leading-snug", task.status === "concluida" ? "text-ink-mute line-through" : "text-ink")}>
          {task.title}
        </p>
        <div className="mt-2 flex items-center gap-2 text-xs text-ink-mute">
          <AssigneeAvatar task={task} people={data.people} suppliers={data.suppliers} size={22} />
          <span className="truncate flex-1">{assigneeName(task, data.people, data.suppliers)}</span>
          {task.comments ? (
            <span className="inline-flex items-center gap-0.5">
              <Icon icon={MessageSquare} size={13} />
              {task.comments}
            </span>
          ) : null}
          {task.attachments ? (
            <span className="inline-flex items-center gap-0.5">
              <Icon icon={Paperclip} size={13} />
              {task.attachments}
            </span>
          ) : null}
        </div>
        {task.due_date ? (
          <p className={cn("mt-1.5 inline-flex items-center gap-1 text-xs tabular", overdue ? "text-declined-text font-medium" : "text-ink-mute")}>
            <Icon icon={CalendarDays} size={13} />
            {overdue ? "Atrasada · " : ""}
            {formatDate(task.due_date)}
          </p>
        ) : null}
      </div>
    </li>
  );
}
