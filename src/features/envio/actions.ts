"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getEvent } from "@/features/eventos/queries";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { newStoredToken, toBytea } from "@/lib/tokens";
import { DEFAULT_MESSAGES, type MessageKind } from "./message";
import { getSendQueue } from "./queries";
import { sendInvite, sendInvites, type SendTarget } from "./send-invite";
import type { Channel } from "./types";

const kindSchema = z.enum(["convite", "lembrete"]);
const channelSchema = z.enum(["whatsapp_manual", "copia"]);

const messagesSchema = z.object({
  convite: z.string().trim().min(1, "Escreva a mensagem do convite.").max(1500),
  lembrete: z.string().trim().min(1, "Escreva a mensagem do lembrete.").max(1500),
  email_subject: z.string().trim().max(150),
});

/** Salva as mensagens padrão do evento. Igual ao padrão do sistema = guarda vazio (segue o padrão). */
export async function saveMessages(eventId: string, input: z.infer<typeof messagesSchema>): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const parsed = messagesSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { convite, lembrete, email_subject } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("invite_templates").upsert(
    {
      event_id: eventId,
      whatsapp_message: convite === DEFAULT_MESSAGES.convite ? null : convite,
      reminder_message: lembrete === DEFAULT_MESSAGES.lembrete ? null : lembrete,
      email_subject: email_subject || null,
    },
    { onConflict: "event_id" },
  );
  if (error) return { error: "Não foi possível salvar as mensagens." };
  await logActivity(supabase, profile, { eventId, action: "envio.mensagens_editadas" });
  revalidatePath(`/eventos/${eventId}/envio`);
  return {};
}

async function loadTargets(eventId: string) {
  const event = await getEvent(eventId);
  if (!event) return null;
  const queue = await getSendQueue(eventId, event);
  return queue;
}

function toTarget(g: { id: string; name: string; phone: string | null; email: string | null; link: string | null }): SendTarget | null {
  return g.link ? { id: g.id, name: g.name, phone: g.phone, email: g.email, link: g.link } : null;
}

/**
 * Registra o envio de um grupo (o WhatsApp já foi aberto no navegador, ou o link foi copiado).
 * Devolve o estado anterior para o "desfazer".
 */
export async function markSent(
  eventId: string,
  groupId: string,
  channel: Channel,
  kind: MessageKind,
): Promise<{ error?: string; prev?: { sent_at: string | null; sent_channel: string | null; reminded_at: string | null } }> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (!channelSchema.safeParse(channel).success || !kindSchema.safeParse(kind).success) return { error: "Envio inválido." };
  const queue = await loadTargets(eventId);
  const group = queue?.groups.find((g) => g.id === groupId);
  const target = group && toTarget(group);
  if (!queue || !group || !target) return { error: "Convite não encontrado." };

  const supabase = await createClient();
  const r = await sendInvite(supabase, target, channel, {
    kind,
    template: queue.messages[kind],
    eventTitle: queue.eventTitle,
    dateLabel: queue.dateLabel,
  });
  if (!r.ok) return { error: r.error };
  await logActivity(supabase, profile, {
    eventId,
    action: kind === "convite" ? "envio.convite" : "envio.lembrete",
    entity: "guest_group",
    entityId: groupId,
    data: { grupo: group.name, canal: channel },
  });
  revalidatePath(`/eventos/${eventId}/convidados`);
  return { prev: { sent_at: group.sent_at, sent_channel: group.sent_channel, reminded_at: group.reminded_at } };
}

/** Desfaz o último "enviado" (clicou sem mandar). Volta ao estado anterior; quem visualizou continua visualizado. */
export async function undoSent(
  eventId: string,
  groupId: string,
  kind: MessageKind,
  prev: { sent_at: string | null; sent_channel: string | null; reminded_at: string | null },
): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (!kindSchema.safeParse(kind).success) return { error: "Inválido." };
  const supabase = await createClient();
  if (kind === "lembrete") {
    const { error } = await supabase.from("guest_groups").update({ reminded_at: prev.reminded_at }).eq("id", groupId).eq("event_id", eventId);
    if (error) return { error: "Não foi possível desfazer." };
  } else {
    const { data: g } = await supabase.from("guest_groups").select("viewed_at").eq("id", groupId).eq("event_id", eventId).maybeSingle();
    if (!g) return { error: "Convite não encontrado." };
    const status = g.viewed_at ? "visualizado" : prev.sent_at ? "enviado" : "nao_enviado";
    const { error } = await supabase
      .from("guest_groups")
      .update({ sent_at: prev.sent_at, sent_channel: prev.sent_channel, send_status: status })
      .eq("id", groupId);
    if (error) return { error: "Não foi possível desfazer." };
  }
  await logActivity(supabase, profile, { eventId, action: "envio.desfeito", entity: "guest_group", entityId: groupId, data: { tipo: kind } });
  revalidatePath(`/eventos/${eventId}/convidados`);
  return {};
}

/**
 * E-mail em massa: convite para quem ainda não recebeu; lembrete para quem recebeu e tem gente pendente.
 * Só grupos com e-mail.
 */
export async function sendEmails(eventId: string, kind: MessageKind): Promise<{ error?: string; sent?: number; failed?: number }> {
  const profile = await requireProfile(["admin"]);
  if (!kindSchema.safeParse(kind).success) return { error: "Inválido." };
  const queue = await loadTargets(eventId);
  if (!queue) return { error: "Evento não encontrado." };
  if (!queue.emailReady) return { error: "O e-mail ainda não está configurado." };
  const targets = queue.groups
    .filter((g) => g.email && (kind === "convite" ? g.send_status === "nao_enviado" : g.send_status !== "nao_enviado" && g.pending > 0))
    .map(toTarget)
    .filter((t): t is SendTarget => !!t);
  if (!targets.length) return { sent: 0 };
  const supabase = await createClient();
  const results = await sendInvites(supabase, targets, "email", {
    kind,
    template: queue.messages[kind],
    eventTitle: queue.eventTitle,
    dateLabel: queue.dateLabel,
    subject: kind === "convite" ? queue.emailSubject : `Lembrete: ${queue.eventTitle}`,
  });
  const sent = results.filter((r) => r.ok).length;
  await logActivity(supabase, profile, { eventId, action: "envio.email", data: { tipo: kind, enviados: sent } });
  revalidatePath(`/eventos/${eventId}/envio`);
  const firstError = results.find((r) => !r.ok);
  return { sent, failed: results.length - sent, error: firstError && !firstError.ok && !sent ? firstError.error : undefined };
}

/**
 * Gera um novo link para o grupo quando o atual não pode ser lido (por exemplo, se a chave
 * TOKEN_ENCRYPTION_KEY mudou). O link antigo deixa de funcionar.
 */
export async function regenerateInviteLink(eventId: string, groupId: string): Promise<{ error?: string; link?: string }> {
  const profile = await requireProfile(["admin"]);
  const t = newStoredToken();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_groups")
    .update({ token_hash: toBytea(t.hash), token_enc: toBytea(t.enc) })
    .eq("id", groupId)
    .eq("event_id", eventId)
    .select("name")
    .maybeSingle();
  if (error || !data) return { error: "Não foi possível gerar o link." };
  await logActivity(supabase, profile, { eventId, action: "envio.novo_link", entity: "guest_group", entityId: groupId, data: { grupo: data.name } });
  return { link: `${publicEnv.appUrl.replace(/\/$/, "")}/c/${t.token}` };
}
