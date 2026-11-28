import "server-only";

/**
 * Envio de e-mail pelo Resend (https://resend.com), sem SDK: uma chamada HTTP.
 * Precisa de RESEND_API_KEY e EMAIL_FROM (remetente de um domínio verificado no Resend).
 */

export type EmailMessage = { to: string; subject: string; html: string; text: string };

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

/** Envia até 100 e-mails por chamada (limite do lote do Resend). Devolve quantos foram aceitos. */
export async function sendEmailBatch(messages: EmailMessage[]): Promise<{ sent: number; error?: string }> {
  if (!emailConfigured()) return { sent: 0, error: "E-mail não configurado (RESEND_API_KEY e EMAIL_FROM)." };
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100).map((m) => ({ from: process.env.EMAIL_FROM, ...m }));
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("resend:", res.status, body.slice(0, 300));
      return { sent, error: sent ? `Parte dos e-mails não foi enviada (${sent} de ${messages.length}).` : "O serviço de e-mail recusou o envio." };
    }
    sent += chunk.length;
  }
  return { sent };
}
