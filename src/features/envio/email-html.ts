/** E-mail do convite: imagem do convite (a mesma da prévia do WhatsApp), o texto e um botão. */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Texto com links clicáveis e quebras de linha. */
function textToHtml(text: string): string {
  return esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1F4D38">$1</a>')
    .replace(/\n/g, "<br>");
}

export function inviteEmail(opts: { text: string; link: string; title: string; kind: "convite" | "lembrete" }): { html: string; text: string } {
  const button = opts.kind === "convite" ? "Abrir o convite" : "Confirmar presença";
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#F6F4EF;font-family:Helvetica,Arial,sans-serif;color:#1C2620">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F4EF;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td><a href="${esc(opts.link)}"><img src="${esc(opts.link)}/opengraph-image" width="560" alt="${esc(opts.title)}" style="display:block;width:100%;height:auto;border:0"></a></td></tr>
<tr><td style="padding:28px 28px 8px;font-size:16px;line-height:1.6">${textToHtml(opts.text)}</td></tr>
<tr><td align="center" style="padding:16px 28px 32px">
<a href="${esc(opts.link)}" style="display:inline-block;background:#0D2E1E;color:#F6F4EF;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:8px">${button}</a>
</td></tr>
</table>
<p style="font-size:12px;color:#6B756F;margin:16px 0 0">JK Cerimonial &amp; Assessoria</p>
</td></tr></table>
</body></html>`;
  return { html, text: opts.text };
}
