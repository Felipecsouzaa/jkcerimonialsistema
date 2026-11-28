import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InviteEditor } from "@/features/convite/invite-editor";
import { defaultStyle } from "@/features/convite/styles";
import type { InviteData } from "@/features/convite/types";
import { getEvent, getEventHosts } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";
import { publicImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Convite" };

export default async function ConviteEditorPage({ params }: PageProps<"/eventos/[id]/convite">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const supabase = await createClient();
  const [hosts, { data: tpl }, { data: groups }] = await Promise.all([
    getEventHosts(id),
    supabase.from("invite_templates").select("*").eq("event_id", id).maybeSingle(),
    supabase
      .from("guest_groups")
      .select("id, name, max_seats, guests(id, name, age_range)")
      .eq("event_id", id)
      .order("sort")
      .limit(200),
  ]);

  // Prévia com o primeiro grupo de verdade (ou um exemplo).
  const first = groups?.find((g) => (g.guests as unknown[]).length > 1) ?? groups?.[0];
  const people = first
    ? (first.guests as Array<{ id: string; name: string; age_range: string }>).map((p) => ({ ...p, rsvp_status: "pendente" as const, notes: null }))
    : [
        { id: "a", name: "Ana Exemplo", age_range: "adulto", rsvp_status: "pendente" as const, notes: null },
        { id: "b", name: "Bruno Exemplo", age_range: "adulto", rsvp_status: "pendente" as const, notes: null },
      ];

  const sample: InviteData = {
    event: {
      title: event.title,
      type: event.type,
      date: event.event_date,
      start_time: event.start_time,
      end_time: event.end_time,
      venue_name: event.venue_name,
      venue_address: event.venue_address,
      venue_map_url: event.venue_map_url,
      dress_code: event.dress_code,
      rsvp_deadline: event.rsvp_deadline,
      cover: event.cover_public_path,
    },
    template: null,
    hosts: hosts.map((h) => h.name),
    group: { id: first?.id ?? "exemplo", name: (first?.name as string) ?? "Família Exemplo", max_seats: (first?.max_seats as number) ?? 2 },
    people,
    answered: false,
    closed: false,
    site_url: null,
  };

  return (
    <InviteEditor
      eventId={id}
      initial={{
        display_title: tpl?.display_title ?? null,
        invite_text: tpl?.invite_text ?? null,
        style: tpl?.style ?? defaultStyle(event.type),
        opening: tpl?.opening ?? "envelope",
        show_countdown: tpl?.show_countdown ?? true,
        show_map: tpl?.show_map ?? true,
        host_message: tpl?.host_message ?? null,
      }}
      sample={sample}
      coverUrl={publicImageUrl(event.cover_public_path)}
      groups={(groups ?? []).map((g) => ({ id: g.id as string, name: g.name as string }))}
    />
  );
}
