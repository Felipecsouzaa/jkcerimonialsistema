/**
 * Horários do roteiro do dia. Festas viram a madrugada: um bloco às 01h00 de um
 * evento que começou às 18h00 vem DEPOIS, não antes. Esta é a única regra de ordenação.
 */
export function rawMinutes(t: string): number {
  return Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
}

/** Minutos "do evento": antes das 6h, quando o roteiro começa depois das 10h, conta como dia seguinte. */
export function eventMinutes(t: string, firstStart: number): number {
  const m = rawMinutes(t);
  return m < 360 && firstStart >= 600 ? m + 1440 : m;
}

/**
 * Início do roteiro: o bloco mais cedo a partir das 6h. Blocos da madrugada (00h–06h)
 * só contam como início se o roteiro inteiro for de madrugada.
 */
export function firstStartOf(times: string[]): number {
  if (!times.length) return 0;
  const all = times.map(rawMinutes);
  const daytime = all.filter((m) => m >= 360);
  return Math.min(...(daytime.length ? daytime : all));
}

/** 1110 → "18h30"; 1500 → "01h00" */
export function minutesLabel(m: number): string {
  const n = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, "0")}h${String(n % 60).padStart(2, "0")}`;
}

/** "18:30:00" → "18h30" (sempre com minutos, padrão de roteiro) */
export function timeLabel(t: string | null | undefined): string {
  return t ? `${t.slice(0, 2)}h${t.slice(3, 5)}` : "";
}
