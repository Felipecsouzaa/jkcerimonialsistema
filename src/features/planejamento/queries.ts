import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EventType, PhaseRow, TaskRow } from "@/types/db";
import type { PeopleOption, SupplierOption, TaskView } from "./shared";

type CountEmbed = Array<{ count: number }> | null;

export async function getPlanningData(eventId: string, eventType: EventType) {
  const supabase = await createClient();
  const [phases, tasks, team, suppliers, templates] = await Promise.all([
    supabase.from("event_phases").select("*").eq("event_id", eventId).order("sort"),
    supabase
      .from("event_tasks")
      .select("*, task_comments(count), attachments(count), task_checklist_items(count)")
      .eq("event_id", eventId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("sort"),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "equipe"]).eq("active", true).order("full_name"),
    supabase
      .from("event_suppliers")
      .select("id, status, suppliers(name), supplier_categories(icon)")
      .eq("event_id", eventId)
      .in("status", ["escolhido_pelo_cliente", "contratado"]),
    supabase.from("plan_templates").select("id, name, event_type, plan_template_items(count)").eq("active", true),
  ]);

  const { data: pending } = await supabase
    .from("task_change_requests")
    .select("task_id")
    .eq("event_id", eventId)
    .eq("status", "pendente");
  const pendingBy = new Map<string, number>();
  for (const p of pending ?? []) pendingBy.set(p.task_id as string, (pendingBy.get(p.task_id as string) ?? 0) + 1);

  const n = (v: CountEmbed) => v?.[0]?.count ?? 0;
  const taskViews: TaskView[] = (tasks.data ?? []).map((row) => {
    const { task_comments, attachments, task_checklist_items, ...t } = row as TaskRow & {
      task_comments: CountEmbed;
      attachments: CountEmbed;
      task_checklist_items: CountEmbed;
    };
    return {
      ...(t as TaskRow),
      comments: n(task_comments),
      attachments: n(attachments),
      checklist: n(task_checklist_items),
      pendingRequests: pendingBy.get(t.id) ?? 0,
    };
  });

  const people: PeopleOption[] = (team.data ?? []).map((p) => ({ id: p.id as string, name: p.full_name as string }));
  const supplierOptions: SupplierOption[] = (suppliers.data ?? []).map((s) => ({
    id: s.id as string,
    name: (s.suppliers as unknown as { name: string } | null)?.name ?? "Fornecedor",
    icon: (s.supplier_categories as unknown as { icon: string } | null)?.icon ?? "briefcase",
  }));

  // Modelos: primeiro os do tipo do evento.
  const tpl = (templates.data ?? [])
    .map((t) => ({
      id: t.id as string,
      name: t.name as string,
      type: t.event_type as EventType,
      items: (t.plan_template_items as CountEmbed)?.[0]?.count ?? 0,
    }))
    .sort((a, b) => Number(b.type === eventType) - Number(a.type === eventType));

  return {
    phases: (phases.data ?? []) as PhaseRow[],
    tasks: taskViews,
    people,
    suppliers: supplierOptions,
    templates: tpl.map(({ id, name, items }) => ({ id, name, items })),
  };
}
