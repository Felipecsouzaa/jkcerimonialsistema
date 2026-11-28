import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmailBatch } from "@/lib/email";
import { whatsappLink } from "@/lib/phone";
import { inviteEmail } from "./email-html";
import { fillMessage, type MessageKind } from "./message";
import type { Channel } from "./types";

/**
 * Serviço único de envio. Hoje:
 * - `whatsapp_manual`: o navegador abre o WhatsApp; aqui só registramos o envio e devolvemos o link;
 * - `email`: envia pelo Resend e registra;
 * - `copia`: a JK copiou o link para mandar por outro meio; só registra.
 * `whatsapp_api` (API oficial da Meta) entra numa fase futura sem mudar quem chama.
 */
export type SendTarget = { id: string; name: string; phone: string | null; email: string | null; link: string };
export type SendOptions = {
  kind: MessageKind;
  /** Mensagem com variáveis; {nome_grupo} e {link} são preenchidos por grupo. */
  template: string;
  eventTitle: string;
  dateLabel: string;
  subject?: string;
};
export type SendResult = { ok: true; url?: string } | { ok: false; error: string };

export async function sendInvite(supabase: SupabaseClient, group: SendTarget, channel: Channel, opts: SendOptions): Promise<SendResult> {
  const results = await sendInvites(supabase, [group], channel, opts);
  return results[0];
}

/** Mesmo serviço para vários grupos (o e-mail sai em lote). */
export async function sendInvites(supabase: SupabaseClient, groups: SendTarget[], channel: Channel, opts: SendOptions): Promise<SendResult[]> {
  const textFor = (g: SendTarget) =>
    fillMessage(opts.template, { nome_grupo: g.name, nome_evento: opts.eventTitle, data: opts.dateLabel, link: g.link });
  switch (channel) {
    case "whatsapp_manual": {
      const results: SendResult[] = groups.map((g) =>
        g.phone ? { ok: true, url: whatsappLink(g.phone, textFor(g)) } : { ok: false, error: "Grupo sem telefone válido." },
      );
      await recordSent(supabase, groups.filter((_, i) => results[i].ok).map((g) => g.id), channel, opts.kind);
      return results;
    }
    case "copia": {
      await recordSent(supabase, groups.map((g) => g.id), channel, opts.kind);
      return groups.map(() => ({ ok: true }));
    }
    case "email": {
      const withEmail = groups.filter((g) => g.email);
      const r = await sendEmailBatch(
        withEmail.map((g) => ({
          to: g.email as string,
          subject: opts.subject ?? opts.eventTitle,
          ...inviteEmail({ text: textFor(g), link: g.link, title: opts.eventTitle, kind: opts.kind }),
        })),
      );
      const okIds = new Set(withEmail.slice(0, r.sent).map((g) => g.id));
      await recordSent(supabase, [...okIds], channel, opts.kind);
      return groups.map((g) =>
        okIds.has(g.id) ? { ok: true } : { ok: false, error: !g.email ? "Grupo sem e-mail." : (r.error ?? "Não enviado.") },
      );
    }
    case "whatsapp_api":
      return groups.map(() => ({ ok: false, error: "Envio automático pelo WhatsApp ainda não está disponível." }));
  }
}

/** Marca como enviado (convite) ou lembrado (lembrete). Quem já visualizou continua "visualizado". */
export async function recordSent(supabase: SupabaseClient, ids: string[], channel: Channel, kind: MessageKind) {
  if (!ids.length) return;
  const now = new Date().toISOString();
  if (kind === "lembrete") {
    await supabase.from("guest_groups").update({ reminded_at: now }).in("id", ids);
    return;
  }
  await supabase.from("guest_groups").update({ sent_at: now, sent_channel: channel }).in("id", ids);
  await supabase.from("guest_groups").update({ send_status: "enviado" }).in("id", ids).eq("send_status", "nao_enviado");
}
