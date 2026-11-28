import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { AgendaView, type AgendaViewMode } from "@/features/agenda/agenda-view";
import { requireProfile } from "@/lib/auth";
import { addDays, addMonths, isISODate, monthGrid, startOfMonth, startOfWeek } from "@/lib/calendar";
import { todayISO } from "@/lib/dates";
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import type { AgendaEvent } from "@/types/db";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  const profile = await requireProfile(["admin", "equipe"]);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const today = todayISO();
  const view: AgendaViewMode = one("vista") === "semana" ? "semana" : one("vista") === "lista" ? "lista" : "mes";
  const date = isISODate(one("data")) ? one("data") : today;
  const tipo = one("tipo") in EVENT_TYPE_LABEL ? one("tipo") : "";
  const status = one("status") in EVENT_STATUS_LABEL ? one("status") : "";

  // Período buscado conforme a vista.
  let from: string;
  let to: string;
  if (view === "mes") {
    const grid = monthGrid(date);
    from = grid[0][0];
    to = grid.at(-1)![6];
  } else if (view === "semana") {
    from = startOfWeek(date);
    to = addDays(from, 6);
  } else {
    from = startOfMonth(date);
    to = addDays(addMonths(from, 6), -1);
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc("agenda_events", { p_from: from, p_to: to });
  let events = (data ?? []) as AgendaEvent[];
  if (tipo) events = events.filter((e) => e.type === tipo);
  if (status) events = events.filter((e) => e.status === status);
  // Cancelados só aparecem quando o filtro pede.
  if (!status) events = events.filter((e) => e.status !== "cancelado");

  return (
    <>
      <PageHeader
        title="Agenda"
        description={
          profile.role === "equipe"
            ? "Todos os eventos da JK. Os detalhes abrem nos eventos em que você está escalada."
            : undefined
        }
      />
      <AgendaView
        view={view}
        date={date}
        today={today}
        events={events}
        filters={{ tipo, status }}
      />
    </>
  );
}
