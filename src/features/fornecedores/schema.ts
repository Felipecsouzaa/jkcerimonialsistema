import { z } from "zod";
import { normalizePhoneBR } from "@/lib/phone";

const text = (max = 300) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/** "@fotolume" / "instagram.com/fotolume/" / "fotolume" → "fotolume" */
export function normalizeInstagram(v: string | null | undefined): string | null {
  if (!v) return null;
  const handle = v
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle.toLowerCase() : null;
}

/** "São Luís, Raposa; São José de Ribamar" → ["São Luís", "Raposa", "São José de Ribamar"] */
export function parseCities(v: string | null | undefined): string[] {
  if (!v) return [];
  return [...new Set(v.split(/[,;\n]/).map((c) => c.trim()).filter(Boolean))].slice(0, 20);
}

export const supplierSchema = z.object({
  category_id: z.string().uuid("Escolha a categoria."),
  name: z.string().trim().min(2, "Informe o nome do fornecedor.").max(120),
  contact_name: text(120),
  whatsapp: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = normalizePhoneBR(v);
      if (!n) ctx.addIssue({ code: "custom", message: "WhatsApp inválido." });
      return n;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || z.string().email().safeParse(v).success, "E-mail inválido."),
  instagram: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) return null;
      const h = normalizeInstagram(v);
      if (!h) ctx.addIssue({ code: "custom", message: "Instagram inválido. Ex.: @fotolume" });
      return h;
    }),
  website: text(300).refine((v) => v === null || /^https?:\/\/\S+$/.test(v), "O site precisa começar com https://"),
  cities: z.string().optional().transform(parseCities),
  preferred: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  active: z.preprocess((v) => v === undefined || v === "on" || v === "true", z.boolean()),
  // só admin (tabela supplier_private)
  price_range: text(120),
  internal_notes: text(2000),
  rating: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 5), "Avaliação de 1 a 5."),
});

export type SupplierInput = z.infer<typeof supplierSchema>;

export function parseSupplierForm(formData: FormData) {
  const obj: Record<string, unknown> = {};
  for (const k of [
    "category_id",
    "name",
    "contact_name",
    "whatsapp",
    "email",
    "instagram",
    "website",
    "cities",
    "preferred",
    "price_range",
    "internal_notes",
    "rating",
  ]) {
    const v = formData.get(k);
    if (typeof v === "string") obj[k] = v;
  }
  // checkbox "ativo": o formulário manda um hidden "active_present" para saber que o campo existia
  obj.active = formData.get("active_present") ? (formData.get("active") ?? "off") : undefined;
  return supplierSchema.safeParse(obj);
}
