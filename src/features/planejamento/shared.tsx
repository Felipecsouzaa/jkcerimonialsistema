"use client";

/* eslint-disable @next/next/no-img-element */
import { Building2, Heart, User } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { AssigneeType, PhaseRow, TaskRow, TaskStatus } from "@/types/db";

/** Tarefa com contadores, como vem da página. */
export type TaskView = TaskRow & { comments: number; attachments: number; checklist: number; pendingRequests: number };

export type PeopleOption = { id: string; name: string };
export type SupplierOption = { id: string; name: string; icon: string };

export type PlanningData = {
  eventId: string;
  eventDate: string;
  today: string;
  phases: PhaseRow[];
  tasks: TaskView[];
  people: PeopleOption[];
  suppliers: SupplierOption[];
  templates: Array<{ id: string; name: string; items: number }>;
  orgId: string;
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  aguardando_cliente: "Aguardando cliente",
  concluida: "Concluída",
};

export const ASSIGNEE_LABEL: Record<AssigneeType, string> = {
  jk: "JK",
  equipe: "Equipe",
  cliente: "Cliente",
  fornecedor: "Fornecedor",
};

export function isOverdue(t: TaskRow, today: string) {
  return t.status !== "concluida" && Boolean(t.due_date) && (t.due_date as string) < today;
}

/** Quem é o responsável, em texto. */
export function assigneeName(t: TaskRow, people: PeopleOption[], suppliers: SupplierOption[]) {
  if (t.assignee_type === "equipe") return people.find((p) => p.id === t.assignee_profile_id)?.name ?? "Equipe";
  if (t.assignee_type === "fornecedor") return suppliers.find((s) => s.id === t.assignee_event_supplier_id)?.name ?? "Fornecedor";
  return ASSIGNEE_LABEL[t.assignee_type];
}

/** Avatar do responsável: monograma JK, iniciais da equipe, coração do cliente, ícone do fornecedor. */
export function AssigneeAvatar({
  task,
  people,
  suppliers,
  size = 28,
}: {
  task: TaskRow;
  people: PeopleOption[];
  suppliers: SupplierOption[];
  size?: number;
}) {
  const label = assigneeName(task, people, suppliers);
  const base = "inline-flex items-center justify-center rounded-full shrink-0";
  const style = { width: size, height: size };
  if (task.assignee_type === "jk") {
    return (
      <span className={cn(base, "bg-jk")} style={style} title="JK" aria-label="Responsável: JK" role="img">
        <img src="/brand/monograma-jk-branco.svg" alt="" style={{ width: size * 0.55 }} />
      </span>
    );
  }
  if (task.assignee_type === "cliente") {
    return (
      <span className={cn(base, "bg-[#F3E3E8] text-[#8E4A60]")} style={style} title="Cliente" aria-label="Responsável: cliente" role="img">
        <Icon icon={Heart} size={size * 0.5} />
      </span>
    );
  }
  if (task.assignee_type === "fornecedor") {
    const s = suppliers.find((x) => x.id === task.assignee_event_supplier_id);
    return (
      <span className={cn(base, "bg-paper-2 text-forest")} style={style} title={label} aria-label={`Responsável: ${label}`} role="img">
        {s ? <CategoryIcon name={s.icon} size={size * 0.52} /> : <Icon icon={Building2} size={size * 0.52} />}
      </span>
    );
  }
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={cn(base, "bg-sage text-jk font-semibold")} style={{ ...style, fontSize: size * 0.38 }} title={label} aria-label={`Responsável: ${label}`} role="img">
      {initials || <Icon icon={User} size={size * 0.5} />}
    </span>
  );
}
