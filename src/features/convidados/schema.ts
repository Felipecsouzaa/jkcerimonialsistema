import { z } from "zod";
import { normalizePhoneBR } from "@/lib/phone";

/** Validação de convite + pessoas (vale para a JK e para o anfitrião). */
const side = z.enum(["noiva", "noivo", "anfitriao", "empresa"]).nullable();
const age = z.enum(["adulto", "crianca_0_5", "crianca_6_12"]);

const phoneField = z
  .string()
  .nullable()
  .optional()
  .transform((v, ctx) => {
    if (!v || !v.trim()) return null;
    const n = normalizePhoneBR(v);
    if (!n) ctx.addIssue({ code: "custom", message: `Telefone inválido: ${v}` });
    return n;
  });

const emailField = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v?.trim() ? v.trim().toLowerCase() : null))
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido.");

const personSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nome muito curto.").max(120),
  phone: phoneField,
  email: emailField,
  age_range: age.default("adulto"),
  side: side.optional().default(null),
  notes: z
    .string()
    .max(500)
    .nullable()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : null)),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao convite.").max(120),
  max_seats: z.number().int().min(1).max(50).optional(),
  contact_phone: phoneField,
  contact_email: emailField,
  side: side.optional().default(null),
  people: z.array(personSchema).min(1, "O convite precisa de pelo menos uma pessoa.").max(50),
});

export type GroupInput = z.input<typeof groupSchema>;
export type GroupOutput = z.output<typeof groupSchema>;
