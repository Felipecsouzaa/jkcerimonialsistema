/** Datas sempre no fuso de São Luís e no formato brasileiro. */
export const TIME_ZONE = "America/Fortaleza";

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const longFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * Datas do banco do tipo `date` ("2027-03-20") não têm fuso: viram meio-dia UTC
 * para nunca escorregarem de dia ao formatar.
 */
function toDate(value: Date | string): Date {
  if (value instanceof Date) return value;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

/** 20/03/2027 */
export function formatDate(value: Date | string): string {
  return dateFmt.format(toDate(value));
}

/** sábado, 20 de março de 2027 */
export function formatDateLong(value: Date | string): string {
  return longFmt.format(toDate(value));
}

/** "18:30:00" → "18h30" */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  const [h, m] = value.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

/** Data de hoje (aaaa-mm-dd) no fuso de São Luís. */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA já sai como aaaa-mm-dd
}

/** Dias inteiros de hoje até a data (negativo se já passou). */
export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const a = Date.parse(`${todayISO(now)}T00:00:00Z`);
  const b = Date.parse(`${isoDate}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Saudação pela hora em São Luís. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }).format(now),
  );
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** O instante já passou? (para travas e prazos com hora) */
export function isPast(iso: string | null | undefined, now: Date = new Date()): boolean {
  return Boolean(iso) && Date.parse(iso as string) <= now.getTime();
}
