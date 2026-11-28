import "server-only";
import { formatDateLong, formatTime } from "@/lib/dates";
import { publicEnv } from "@/lib/env";
import { emailConfigured } from "@/lib/email";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, fromBytea } from "@/lib/tokens";
import { DEFAULT_MESSAGES } from "./message";
import type { Channel, QueueGroup, SendQueueData } from "./types";

/** Link individual do convite de um grupo, a partir do token cifrado. */
export function inviteLinkFrom(tokenEnc: string | null): string | null {
  if (!tokenEnc) return null;
  try {
    return `${publicEnv.appUrl.replace(/\/$/, "")}/c/${decryptToken(fromBytea(tokenEnc))}`;
  } catch {
    return null;
  }
}

/** Tudo o que a tela de Envio precisa: mensagens, grupos com telefone/e-mail e o link de cada um. */
export async function getSendQueue(
  eventId: string,
  event: { title: string; event_date: string; start_time: string | null },
): Promise<SendQueueData> {
  const supabase = await createClient();
  const [{ data: tpl }, { data: groups }] = await Promise.all([
    supabase
      .from("invite_templates")
      .select("display_title, whatsapp_message, reminder_message, email_subject")
      .eq("event_id", eventId)
      .maybeSingle(),
    supabase
      .from("guest_groups")
      .select(
        "id, name, side, contact_phone, contact_email, token_enc, send_status, sent_at, sent_channel, reminded_at, sort, guests(phone, email, rsvp_status, sort)",
      )
      .eq("event_id", eventId)
      .order("sort")
      .order("created_at"),
  ]);

  const title = (tpl?.display_title as string | null) || event.title;
  const list: QueueGroup[] = (groups ?? []).map((g) => {
    const people = [...((g.guests as Array<{ phone: string | null; email: string | null; rsvp_status: string; sort: number }>) ?? [])].sort(
      (a, b) => a.sort - b.sort,
    );
    return {
      id: g.id as string,
      name: g.name as string,
      side: g.side as QueueGroup["side"],
      phone: (g.contact_phone as string | null) ?? people.find((p) => p.phone)?.phone ?? null,
      email: (g.contact_email as string | null) ?? people.find((p) => p.email)?.email ?? null,
      link: inviteLinkFrom(g.token_enc as string),
      send_status: g.send_status as QueueGroup["send_status"],
      sent_at: g.sent_at as string | null,
      sent_channel: g.sent_channel as Channel | null,
      reminded_at: g.reminded_at as string | null,
      people: people.length,
      pending: people.filter((p) => p.rsvp_status === "pendente").length,
    };
  });

  return {
    eventId,
    eventTitle: title,
    dateLabel: `${formatDateLong(event.event_date)}${event.start_time ? `, às ${formatTime(event.start_time)}` : ""}`,
    messages: {
      convite: (tpl?.whatsapp_message as string | null) || DEFAULT_MESSAGES.convite,
      lembrete: (tpl?.reminder_message as string | null) || DEFAULT_MESSAGES.lembrete,
    },
    customized: { convite: !!tpl?.whatsapp_message, lembrete: !!tpl?.reminder_message },
    emailSubject: (tpl?.email_subject as string | null) || `Convite: ${title}`,
    emailReady: emailConfigured(),
    groups: list,
  };
}
