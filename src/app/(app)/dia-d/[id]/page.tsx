import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/features/eventos/queries";
import { DiaD } from "@/features/roteiro/dia-d";
import { getRoteiroData } from "@/features/roteiro/queries";
import { requireProfile } from "@/lib/auth";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Modo dia D" };

export default async function DiaDPage({ params }: PageProps<"/dia-d/[id]">) {
  const { id } = await params;
  await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const data = await getRoteiroData(id);
  return (
    <DiaD
      eventId={id}
      eventTitle={event.title}
      isToday={event.event_date === todayISO()}
      items={data.items}
      suppliers={data.suppliers}
      people={data.people}
    />
  );
}
