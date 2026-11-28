import "server-only";
import type { CurrentProfile } from "@/lib/auth";
import { addDays } from "@/lib/calendar";
import { createClient } from "@/lib/supabase/server";
import type { AgendaEvent, RsvpCounts } from "@/types/db";

export type HomeAlert = { id: string; tone: "pending" | "declined"; text: string; href?: string };
export type HomeTask = { id: string; title: string; due_date: string | null; event_id: string; event_title: string; overdue: boolean };
export type HomeRequest = { id: string; kind: "data" | "descricao" | "fornecedor"; text: string; event_id: string; event_title: string };

const WEEKDAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function weekdayName(iso: string) {
  return WEEKDAY[new Date(`${iso}T12:00:00Z`).getUTCDay()];
}

/** Alertas do Início: RSVP perto do prazo e eventos próximos sem equipe. */
export async function getHomeAlerts(
  profile: CurrentProfile,
  upcoming: AgendaEvent[],
  counts: Map<string, RsvpCounts>,
  today: string,
): Promise<HomeAlert[]> {
  const supabase = await createClient();
  const alerts: HomeAlert[] = [];
  const in7 = addDays(today, 7);

  // RSVP: prazo nos próximos 7 dias e ainda há pendentes.
  const mineIds = upcoming.filter((e) => e.is_mine).map((e) => e.id);
  if (mineIds.length) {
    const { data } = await supabase
      .from("events")
      .select("id, title, rsvp_deadline")
      .in("id", mineIds)
      .gte("rsvp_deadline", today)
      .lte("rsvp_deadline", in7);
    const urgent = (data ?? []).filter((e) => (counts.get(e.id)?.pending ?? 0) > 0);
    if (urgent.length === 1) {
      const e = urgent[0];
      const n = counts.get(e.id)?.pending ?? 0;
      alerts.push({
        id: `rsvp-${e.id}`,
        tone: "pending",
        text: `${e.title}: ${n} convidado${n > 1 ? "s" : ""} sem resposta e o prazo termina em menos de 7 dias`,
        href: `/eventos/${e.id}`,
      });
    } else if (urgent.length > 1) {
      alerts.push({
        id: "rsvp-varios",
        tone: "pending",
        text: `${urgent.length} eventos com confirmações pendentes e prazo em menos de 7 dias`,
        href: "/eventos",
      });
    }
  }

  // Equipe: eventos dos próximos 14 dias sem ninguém escalado (só a admin resolve isso).
  if (profile.role === "admin") {
    const soon = upcoming.filter((e) => e.event_date <= addDays(today, 14) && e.status !== "orcamento");
    if (soon.length) {
      const { data } = await supabase.from("event_staff").select("event_id").in("event_id", soon.map((e) => e.id));
      const staffed = new Set((data ?? []).map((s) => s.event_id as string));
      for (const e of soon.filter((x) => !staffed.has(x.id))) {
        const when = e.event_date === today ? "de hoje" : e.event_date <= in7 ? `de ${weekdayName(e.event_date)}` : `do dia ${Number(e.event_date.slice(8))}/${e.event_date.slice(5, 7)}`;
        alerts.push({
          id: `staff-${e.id}`,
          tone: "declined",
          text: `Evento ${when} sem equipe escalada: ${e.title}`,
          href: `/eventos/${e.id}`,
        });
      }
    }
  }
  return alerts;
}

/** Tarefas da semana: as minhas (e as da "JK", para a admin), incluindo atrasadas. */
export async function getWeekTasks(profile: CurrentProfile, today: string): Promise<HomeTask[]> {
  const supabase = await createClient();
  let q = supabase
    .from("event_tasks")
    .select("id, title, due_date, event_id, events(title)")
    .neq("status", "concluida")
    .lte("due_date", addDays(today, 7))
    .order("due_date")
    .limit(20);
  q = profile.role === "admin"
    ? q.or(`assignee_profile_id.eq.${profile.id},assignee_type.eq.jk`)
    : q.eq("assignee_profile_id", profile.id);
  const { data } = await q;
  return (data ?? []).map((t) => {
    const ev = t.events as unknown as { title: string } | null;
    return {
      id: t.id as string,
      title: t.title as string,
      due_date: t.due_date as string | null,
      event_id: t.event_id as string,
      event_title: ev?.title ?? "",
      overdue: Boolean(t.due_date && (t.due_date as string) < today),
    };
  });
}

/** Pedidos dos clientes aguardando a Jaciara: mudança de data/descrição e fornecedor escolhido. */
export async function getClientRequests(profile: CurrentProfile): Promise<HomeRequest[]> {
  if (profile.role !== "admin") return [];
  const supabase = await createClient();
  const [changes, chosen] = await Promise.all([
    supabase
      .from("task_change_requests")
      .select("id, field, suggested_value, event_id, events(title), event_tasks(title)")
      .eq("status", "pendente")
      .order("created_at")
      .limit(20),
    supabase
      .from("event_suppliers")
      .select("id, event_id, events(title), suppliers(name)")
      .eq("status", "escolhido_pelo_cliente")
      .order("chosen_at")
      .limit(20),
  ]);

  const out: HomeRequest[] = [];
  for (const r of changes.data ?? []) {
    const ev = r.events as unknown as { title: string } | null;
    const task = r.event_tasks as unknown as { title: string } | null;
    out.push({
      id: `req-${r.id}`,
      kind: r.field === "due_date" ? "data" : "descricao",
      text:
        r.field === "due_date"
          ? `Pediu nova data para “${task?.title ?? "tarefa"}”`
          : `Sugeriu mudar a descrição de “${task?.title ?? "tarefa"}”`,
      event_id: r.event_id as string,
      event_title: ev?.title ?? "",
    });
  }
  for (const s of chosen.data ?? []) {
    const ev = s.events as unknown as { title: string } | null;
    const sup = s.suppliers as unknown as { name: string } | null;
    out.push({
      id: `sup-${s.id}`,
      kind: "fornecedor",
      text: `Escolheu o fornecedor ${sup?.name ?? ""}`,
      event_id: s.event_id as string,
      event_title: ev?.title ?? "",
    });
  }
  return out;
}
