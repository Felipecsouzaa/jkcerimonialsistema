import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { formatPhoneBR, normalizePhoneBR, whatsappLink } from "@/lib/phone";
import { daysUntil, formatDate, formatDateLong, formatTime, todayISO } from "@/lib/dates";

describe("telefone", () => {
  it.each([
    ["(98) 98888-7777", "+5598988887777"],
    ["98988887777", "+5598988887777"],
    ["+55 98 98888 7777", "+5598988887777"],
    ["5598988887777", "+5598988887777"],
    ["(98) 3222-1111", "+559832221111"],
    ["098988887777", "+5598988887777"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhoneBR(input)).toBe(expected);
  });

  it.each(["", "123", "(00) 98888-7777", "abc", "+1 415 555 2671"])("rejeita %s", (input) => {
    expect(normalizePhoneBR(input)).toBeNull();
  });

  it("formata e monta o link do WhatsApp", () => {
    expect(formatPhoneBR("+5598988887777")).toBe("(98) 98888-7777");
    expect(whatsappLink("+5598988887777", "Olá & bem-vindos")).toBe(
      "https://api.whatsapp.com/send?phone=5598988887777&text=Ol%C3%A1%20%26%20bem-vindos",
    );
  });
});

describe("datas (America/Fortaleza)", () => {
  it("formata dd/mm/aaaa sem escorregar de dia", () => {
    expect(formatDate("2027-03-20")).toBe("20/03/2027");
    expect(formatDateLong("2027-03-20")).toBe("sábado, 20 de março de 2027");
  });

  it("hoje é calculado no fuso de São Luís (UTC-3)", () => {
    // 01:30 UTC do dia 21 = 22:30 do dia 20 em São Luís
    expect(todayISO(new Date("2027-03-21T01:30:00Z"))).toBe("2027-03-20");
    expect(daysUntil("2027-03-27", new Date("2027-03-21T01:30:00Z"))).toBe(7);
  });

  it("formata horário", () => {
    expect(formatTime("18:30:00")).toBe("18h30");
    expect(formatTime("20:00")).toBe("20h");
  });
});

describe("tokens", () => {
  beforeAll(() => {
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  });

  it("gera 32 bytes base64url, cifra e decifra", async () => {
    const { newStoredToken, decryptToken, hashToken, isTokenShape, safeEqual } = await import("@/lib/tokens");
    const t = newStoredToken();
    expect(isTokenShape(t.token)).toBe(true);
    expect(Buffer.from(t.token, "base64url")).toHaveLength(32);
    expect(t.hash).toHaveLength(32);
    expect(safeEqual(hashToken(t.token), t.hash)).toBe(true);
    expect(decryptToken(t.enc)).toBe(t.token);
    expect(t.enc.toString("utf8")).not.toContain(t.token);
  });

  it("cifrado adulterado é rejeitado", async () => {
    const { newStoredToken, decryptToken } = await import("@/lib/tokens");
    const t = newStoredToken();
    t.enc[t.enc.length - 1] ^= 1;
    expect(() => decryptToken(t.enc)).toThrow();
  });

  it("dois tokens nunca se repetem", async () => {
    const { generateToken } = await import("@/lib/tokens");
    const set = new Set(Array.from({ length: 1000 }, generateToken));
    expect(set.size).toBe(1000);
  });
});
