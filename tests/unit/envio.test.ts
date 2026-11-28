import { describe, expect, it } from "vitest";
import { DEFAULT_MESSAGES, fillMessage, messageWarnings } from "@/features/envio/message";
import { inviteEmail } from "@/features/envio/email-html";
import { whatsappLink } from "@/lib/phone";

const vars = { nome_grupo: "Família Souza", nome_evento: "Mariana & Pedro", data: "sábado, 27 de março de 2027", link: "https://x.test/c/abc" };

describe("mensagens de envio", () => {
  it("troca todas as variáveis", () => {
    const out = fillMessage(DEFAULT_MESSAGES.convite, vars);
    expect(out).toContain("Olá, Família Souza!");
    expect(out).toContain("Mariana & Pedro");
    expect(out).toContain("https://x.test/c/abc");
    expect(out).not.toMatch(/\{(nome_grupo|nome_evento|data|link)\}/);
  });

  it("repete a mesma variável e mantém as desconhecidas", () => {
    expect(fillMessage("{nome_grupo} {nome_grupo} {outra}", vars)).toBe("Família Souza Família Souza {outra}");
  });

  it("avisa quando falta o link ou há variável desconhecida", () => {
    expect(messageWarnings("Oi {nome_grupo}")).toEqual(["A mensagem está sem {link}: o convidado não vai ter onde confirmar."]);
    expect(messageWarnings("Oi {nome} {link}")[0]).toContain("{nome}");
    expect(messageWarnings(DEFAULT_MESSAGES.lembrete)).toEqual([]);
  });

  it("monta o link do WhatsApp com a mensagem codificada", () => {
    const url = whatsappLink("+5598988887777", fillMessage(DEFAULT_MESSAGES.convite, vars));
    expect(url.startsWith("https://api.whatsapp.com/send?phone=5598988887777&text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("Família Souza");
  });

  it("e-mail escapa HTML e leva a imagem e o botão do convite", () => {
    const { html } = inviteEmail({ text: "Oi <b>Família</b>\n{link}", link: "https://x.test/c/abc", title: "M & P", kind: "convite" });
    expect(html).toContain("Oi &lt;b&gt;Família&lt;/b&gt;<br>");
    expect(html).toContain('src="https://x.test/c/abc/opengraph-image"');
    expect(html).toContain("Abrir o convite");
  });
});
