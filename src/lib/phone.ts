import { parsePhoneNumberFromString } from "libphonenumber-js/min";

/**
 * Normaliza um telefone brasileiro para +55DDDNÚMERO.
 * Aceita "(98) 98888-7777", "98988887777", "+55 98 98888 7777", "0xx98...".
 * Devolve null se não for um número válido do Brasil.
 */
export function normalizePhoneBR(input: string | null | undefined): string | null {
  if (!input) return null;
  // Número internacional de outro país ("+1 ...") não é aceito.
  if (/^\s*\+(?!\s*55)/.test(input)) return null;
  const digits = input.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return null;

  // Com 55 na frente e tamanho de número completo, tratamos como internacional.
  const withCountry = digits.length >= 12 && digits.startsWith("55") ? `+${digits}` : `+55${digits}`;
  const parsed = parsePhoneNumberFromString(withCountry, "BR");
  if (!parsed || parsed.country !== "BR" || !parsed.isValid()) return null;

  const e164 = parsed.number; // +55DDDNÚMERO
  return /^\+55\d{10,11}$/.test(e164) ? e164 : null;
}

/** +5598988887777 → (98) 98888-7777 */
export function formatPhoneBR(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

/**
 * Link do WhatsApp com mensagem pronta. Usamos api.whatsapp.com/send e não wa.me:
 * o redirecionamento do wa.me estraga emojis no WhatsApp Web (viram "�").
 */
export function whatsappLink(e164: string, text?: string): string {
  const number = e164.replace(/\D/g, "");
  return `https://api.whatsapp.com/send?phone=${number}${text ? `&text=${encodeURIComponent(text)}` : ""}`;
}
