import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { updateEvent } from "@/features/eventos/actions";
import { DeleteEvent } from "@/features/eventos/delete-event";
import { EventForm } from "@/features/eventos/event-form";
import { getContractValue, getEvent, getEventHosts, getOrgSettings } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Editar evento" };

export default async function EditarEventoPage({ params }: PageProps<"/eventos/[id]/editar">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const [hosts, value, { rsvpDaysBefore }] = await Promise.all([getEventHosts(id), getContractValue(id), getOrgSettings()]);

  return (
    <div className="pb-28">
      <h2 className="font-display text-[28px] font-medium mb-4">Editar evento</h2>
      <EventForm
        action={updateEvent.bind(null, id)}
        event={event}
        hosts={hosts}
        contractValue={value}
        rsvpDaysBefore={rsvpDaysBefore}
        cancelHref={`/eventos/${id}`}
      />
      <Card className="p-5 md:p-6 mt-4 border-declined/30">
        <h2 className="text-[15px] font-semibold text-ink">Zona de perigo</h2>
        <p className="text-sm text-ink-mute mt-0.5 mb-4">Excluir apaga o evento inteiro e não pode ser desfeito.</p>
        <DeleteEvent eventId={id} title={event.title} />
      </Card>
    </div>
  );
}
