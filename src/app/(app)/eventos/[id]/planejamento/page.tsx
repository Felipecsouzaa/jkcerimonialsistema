import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/features/eventos/queries";
import { PlanningView } from "@/features/planejamento/planning-view";
import { getPlanningData } from "@/features/planejamento/queries";
import { requireProfile } from "@/lib/auth";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Planejamento" };

export default async function PlanejamentoPage({ params }: PageProps<"/eventos/[id]/planejamento">) {
  const { id } = await params;
  await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const data = await getPlanningData(id, event.type);

  return (
    <PlanningView
      data={{ eventId: id, eventDate: event.event_date, today: todayISO(), orgId: event.org_id, ...data }}
    />
  );
}
