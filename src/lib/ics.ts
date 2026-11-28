/**
 * Gera um arquivo .ics (Google Agenda, Apple, Outlook) para um evento.
 * Horários no fuso America/Fortaleza (UTC-3, sem horário de verão).
 */
export type IcsEvent = {
  uid: string;
  title: string;
  date: string; // aaaa-mm-dd
  startTime?: string | null; // hh:mm[:ss]
  endTime?: string | null;
  location?: string | null;
  description?: string | null;
  url?: string | null;
};

/** Escapa texto conforme a RFC 5545. */
function esc(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Quebra linhas longas em 75 octetos (aproximado por caracteres). */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join("\r\n");
}

const compactDate = (iso: string) => iso.replace(/-/g, "");
const compactTime = (t: string) => `${t.slice(0, 2)}${t.slice(3, 5)}00`;

function nextDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function buildIcs(ev: IcsEvent, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JK Cerimonial//JK Gestao//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:America/Fortaleza",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${ev.uid}`,
    `DTSTAMP:${stamp}`,
  ];

  if (ev.startTime) {
    lines.push(`DTSTART;TZID=America/Fortaleza:${compactDate(ev.date)}T${compactTime(ev.startTime)}`);
    if (ev.endTime) {
      // Termina depois da meia-noite (ex.: 18h30 às 2h) → dia seguinte.
      const endDate = ev.endTime.slice(0, 5) <= ev.startTime.slice(0, 5) ? nextDay(ev.date) : ev.date;
      lines.push(`DTEND;TZID=America/Fortaleza:${compactDate(endDate)}T${compactTime(ev.endTime)}`);
    } else {
      lines.push("DURATION:PT5H");
    }
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(ev.date)}`, `DTEND;VALUE=DATE:${compactDate(nextDay(ev.date))}`);
  }

  lines.push(`SUMMARY:${esc(ev.title)}`);
  if (ev.location) lines.push(`LOCATION:${esc(ev.location)}`);
  if (ev.description) lines.push(`DESCRIPTION:${esc(ev.description)}`);
  if (ev.url) lines.push(`URL:${ev.url}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Nome de arquivo seguro: "Mariana & Pedro" → "mariana-pedro.ics" */
export function icsFilename(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "evento"}.ics`;
}
