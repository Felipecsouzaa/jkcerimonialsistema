import { z } from "zod";
import { normalizePhoneBR } from "@/lib/phone";

/** "18.500,00" / "18500" / "R$ 18.500,5" → 18500.5 ; vazio → null */
export function parseBRL(input: string | null | undefined): number | null {
  if (!input) return null;
  const clean = input.replace(/[^\d,.-]/g, "");
  if (!clean) return null;
  // Formato brasileiro: ponto de milhar, vírgula decimal.
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean.replace(/\.(?=\d{3}(\D|$))/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

const optionalText = z
  .string()
  .trim()
  .max(2000)
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida.");

const optionalTime = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^\d{2}:\d{2}(:\d{2})?$/.test(v), "Horário inválido.");

export const hostSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Informe o nome do anfitrião.").max(120),
  role: z.enum(["noiva", "noivo", "debutante", "responsavel", "empresa", "outro"]),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = normalizePhoneBR(v);
      if (!n) ctx.addIssue({ code: "custom", message: `Telefone inválido: ${v}` });
      return n;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || z.string().email().safeParse(v).success, "E-mail do anfitrião inválido."),
});

export type HostInput = z.infer<typeof hostSchema>;

export const eventSchema = z
  .object({
    type: z.enum(["casamento", "15_anos", "1_ano", "aniversario", "corporativo", "outro"], {
      message: "Escolha o tipo do evento.",
    }),
    title: z.string().trim().min(2, "Dê um nome ao evento.").max(120),
    status: z.enum(["orcamento", "contratado", "em_planejamento", "realizado", "cancelado"]).default("orcamento"),
    service: z
      .enum(["assessoria", "cerimonial", "completo", ""])
      .optional()
      .transform((v) => (v ? v : null)),
    event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data do evento."),
    start_time: optionalTime,
    end_time: optionalTime,
    venue_name: optionalText,
    venue_address: optionalText,
    venue_map_url: optionalText.refine(
      (v) => v === null || /^https?:\/\/\S+$/.test(v),
      "O link do mapa precisa começar com https://",
    ),
    dress_code: optionalText,
    rsvp_deadline: optionalDate,
    guest_limit: z
      .string()
      .trim()
      .optional()
      .transform((v, ctx) => {
        if (!v) return null;
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) ctx.addIssue({ code: "custom", message: "Limite de convidados inválido." });
        return n;
      }),
    internal_notes: optionalText,
    contract_value: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v || !v.trim()) return null;
        const n = parseBRL(v);
        if (n === null) ctx.addIssue({ code: "custom", message: "Valor inválido. Ex.: 18.500,00" });
        return n;
      }),
    hosts: z.array(hostSchema).max(6, "No máximo 6 anfitriões."),
  })
  .refine((e) => !e.rsvp_deadline || e.rsvp_deadline <= e.event_date, {
    message: "O prazo de confirmação precisa ser antes da data do evento.",
    path: ["rsvp_deadline"],
  });

export type EventInput = z.infer<typeof eventSchema>;

/** Lê o FormData do formulário do evento (anfitriões chegam como JSON). */
export function parseEventForm(formData: FormData) {
  const get = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : undefined;
  };
  let hosts: unknown = [];
  try {
    hosts = JSON.parse(get("hosts") ?? "[]");
  } catch {
    hosts = [];
  }
  return eventSchema.safeParse({
    type: get("type"),
    title: get("title"),
    status: get("status") || undefined,
    service: get("service"),
    event_date: get("event_date"),
    start_time: get("start_time"),
    end_time: get("end_time"),
    venue_name: get("venue_name"),
    venue_address: get("venue_address"),
    venue_map_url: get("venue_map_url"),
    dress_code: get("dress_code"),
    rsvp_deadline: get("rsvp_deadline"),
    guest_limit: get("guest_limit"),
    internal_notes: get("internal_notes"),
    contract_value: get("contract_value"),
    hosts,
  });
}

/** Erros do zod em { campo: mensagem } (o primeiro de cada campo). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] === "hosts" ? "hosts" : String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Prazo de RSVP padrão: N dias antes do evento (configuração da org, padrão 15). */
export function defaultRsvpDeadline(eventDate: string, daysBefore = 15): string {
  const d = new Date(`${eventDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - daysBefore);
  return d.toISOString().slice(0, 10);
}
