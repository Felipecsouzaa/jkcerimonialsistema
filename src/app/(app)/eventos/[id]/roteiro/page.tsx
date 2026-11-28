import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/features/eventos/queries";
import { getRoteiroData } from "@/features/roteiro/queries";
import { RoteiroView } from "@/features/roteiro/roteiro-view";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Roteiro do dia" };

export default async function RoteiroPage({ params }: PageProps<"/eventos/[id]/roteiro">) {
  const { id } = await params;
  await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const data = await getRoteiroData(id);
  return <RoteiroView data={{ eventId: id, eventTitle: event.title, eventDate: event.event_date, ...data }} />;
}
