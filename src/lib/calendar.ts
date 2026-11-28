/**
 * Contas de calendário com datas "aaaa-mm-dd" (sem fuso: sempre meio-dia UTC por dentro).
 * Semana começa no domingo, como no calendário brasileiro de parede.
 */
const DAY = 86_400_000;

function toUTC(iso: string): number {
  return Date.parse(`${iso}T12:00:00Z`);
}

function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isISODate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toUTC(v));
}

export function addDays(iso: string, n: number): string {
  return fromUTC(toUTC(iso) + n * DAY);
}

export function addMonths(iso: string, n: number): string {
  const d = new Date(toUTC(iso));
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return fromUTC(d.getTime());
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/** Domingo da semana da data. */
export function startOfWeek(iso: string): string {
  const dow = new Date(toUTC(iso)).getUTCDay();
  return addDays(iso, -dow);
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Grade do mês: semanas completas (domingo a sábado), incluindo dias do mês vizinho. */
export function monthGrid(iso: string): string[][] {
  const first = startOfMonth(iso);
  const start = startOfWeek(first);
  const nextMonth = startOfMonth(addMonths(first, 1));
  const weeks: string[][] = [];
  let cursor = start;
  while (cursor < nextMonth || weeks.length === 0) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cursor, i)));
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export function sameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const WEEKDAY_LETTER = ["D", "S", "T", "Q", "Q", "S", "S"];
export const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export function monthLabel(iso: string): string {
  return `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
}
