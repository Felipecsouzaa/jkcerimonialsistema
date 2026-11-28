import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/features/eventos/queries";
import { GuestsView } from "@/features/convidados/guests-view";
import { getGuestGroups } from "@/features/convidados/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Convidados" };

export default async function ConvidadosPage({ params }: PageProps<"/eventos/[id]/convidados">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const groups = await getGuestGroups(id);
  return <GuestsView eventId={id} groups={groups} guestLimit={event.guest_limit} />;
}
