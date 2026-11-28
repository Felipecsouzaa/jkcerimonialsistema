import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { createEvent } from "@/features/eventos/actions";
import { EventForm } from "@/features/eventos/event-form";
import { getOrgSettings } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Novo evento" };

export default async function NovoEventoPage() {
  await requireProfile(["admin"]);
  const { rsvpDaysBefore } = await getOrgSettings();
  return (
    <div className="pb-28">
      <PageHeader title="Novo evento" description="A foto de capa você coloca logo depois, na página do evento." />
      <EventForm action={createEvent} rsvpDaysBefore={rsvpDaysBefore} cancelHref="/eventos" />
    </div>
  );
}
