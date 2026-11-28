"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { normalizePhoneBR } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { newStoredToken, toBytea } from "@/lib/tokens";

type Result = { error?: string };

function refresh(eventId: string) {
  revalidatePath(`/eventos/${eventId}/convidados`);
  revalidatePath(`/eventos/${eventId}`);
  revalidatePath("/inicio");
}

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

const groupSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao convite.").max(120),
  max_seats: z.number().int().min(1).max(50).optional(),
  contact_phone: phoneField,
  contact_email: emailField,
  side: side.optional().default(null),
  people: z.array(personSchema).min(1, "O convite precisa de pelo menos uma pessoa.").max(50),
});

export type GroupInput = z.input<typeof groupSchema>;

/** Uma linha de grupo pronta para gravar (com o token do convite individual). */
function groupRow(eventId: string, g: z.output<typeof groupSchema>, createdBy: "admin" | "equipe", sort: number) {
  const t = newStoredToken();
  // Contato principal: o informado ou o primeiro telefone/e-mail das pessoas.
  return {
    id: randomUUID(),
    event_id: eventId,
    name: g.name,
    max_seats: Math.max(g.max_seats ?? g.people.length, g.people.length),
    contact_phone: g.contact_phone ?? g.people.find((p) => p.phone)?.phone ?? null,
    contact_email: g.contact_email ?? g.people.find((p) => p.email)?.email ?? null,
    side: g.side ?? g.people.find((p) => p.side)?.side ?? null,
    token_hash: toBytea(t.hash),
    token_enc: toBytea(t.enc),
    created_by_type: createdBy,
    sort,
  };
}

function personRows(eventId: string, groupId: string, g: z.output<typeof groupSchema>) {
  return g.people.map((p, i) => ({
    event_id: eventId,
    group_id: groupId,
    name: p.name,
    phone: p.phone,
    email: p.email,
    age_range: p.age_range,
    side: p.side ?? g.side ?? null,
    notes: p.notes,
    sort: i,
  }));
}

async function nextSort(supabase: Awaited<ReturnType<typeof createClient>>, eventId: string) {
  const { data } = await supabase.from("guest_groups").select("sort").eq("event_id", eventId).order("sort", { ascending: false }).limit(1);
  return (data?.[0]?.sort ?? 0) + 1;
}

/** Cria um convite (grupo) com as pessoas. */
export async function createGroup(eventId: string, input: GroupInput): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  let row;
  try {
    row = groupRow(eventId, parsed.data, profile.role === "admin" ? "admin" : "equipe", await nextSort(supabase, eventId));
  } catch {
    return { error: "Chave de links não configurada (TOKEN_ENCRYPTION_KEY)." };
  }
  const { error } = await supabase.from("guest_groups").insert(row);
  if (error) return { error: "Não foi possível salvar o convite." };
  const { error: e2 } = await supabase.from("guests").insert(personRows(eventId, row.id, parsed.data));
  if (e2) {
    await supabase.from("guest_groups").delete().eq("id", row.id);
    return { error: "Não foi possível salvar as pessoas do convite." };
  }
  await logActivity(supabase, profile, { eventId, action: "convidados.grupo", entityId: row.id, data: { nome: row.name, pessoas: parsed.data.people.length } });
  refresh(eventId);
  return {};
}

/** Importação em lote (lista colada ou planilha), já revisada na prévia. */
export async function importGroups(eventId: string, groups: GroupInput[]): Promise<Result & { groups?: number; people?: number }> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (!groups.length) return { error: "Nada para importar." };
  if (groups.length > 1000) return { error: "Importe no máximo 1.000 convites por vez." };
  const parsed = z.array(groupSchema).safeParse(groups);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `Convite ${Number(i.path[0]) + 1}: ${i.message}` };
  }
  const supabase = await createClient();
  let sort = await nextSort(supabase, eventId);
  let rows;
  try {
    rows = parsed.data.map((g) => ({ g, row: groupRow(eventId, g, profile.role === "admin" ? "admin" : "equipe", sort++) }));
  } catch {
    return { error: "Chave de links não configurada (TOKEN_ENCRYPTION_KEY)." };
  }

  // Em lotes, para não estourar o tamanho da requisição.
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { error } = await supabase.from("guest_groups").insert(chunk.map((c) => c.row));
    if (error) return { error: `Parou no convite ${i + 1}: não foi possível salvar.` };
    const people = chunk.flatMap((c) => personRows(eventId, c.row.id, c.g));
    const { error: e2 } = await supabase.from("guests").insert(people);
    if (e2) return { error: `Parou no convite ${i + 1}: não foi possível salvar as pessoas.` };
  }
  const total = parsed.data.reduce((n, g) => n + g.people.length, 0);
  await logActivity(supabase, profile, { eventId, action: "convidados.importados", data: { convites: rows.length, pessoas: total } });
  refresh(eventId);
  return { groups: rows.length, people: total };
}

/** Edita o convite e sincroniza as pessoas (cria, atualiza e remove). */
export async function updateGroup(eventId: string, groupId: string, input: GroupInput): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const g = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("guest_groups")
    .update({
      name: g.name,
      max_seats: Math.max(g.max_seats ?? g.people.length, g.people.length),
      contact_phone: g.contact_phone,
      contact_email: g.contact_email,
      side: g.side,
    })
    .eq("id", groupId)
    .eq("event_id", eventId);
  if (error) return { error: "Não foi possível salvar o convite." };

  const { data: current } = await supabase.from("guests").select("id").eq("group_id", groupId);
  const keep = new Set(g.people.filter((p) => p.id).map((p) => p.id));
  const remove = (current ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
  if (remove.length) await supabase.from("guests").delete().in("id", remove).eq("event_id", eventId);
  // Uma requisição só para todas as pessoas (novas ganham id aqui).
  const rows = g.people.map((p, i) => ({
    id: p.id ?? randomUUID(),
    event_id: eventId,
    group_id: groupId,
    name: p.name,
    phone: p.phone,
    email: p.email,
    age_range: p.age_range,
    side: p.side ?? g.side,
    notes: p.notes,
    sort: i,
  }));
  const { error: e } = await supabase.from("guests").upsert(rows, { onConflict: "id" });
  if (e) return { error: "Não foi possível salvar as pessoas do convite." };
  await logActivity(supabase, profile, { eventId, action: "convidados.editado", entityId: groupId });
  refresh(eventId);
  return {};
}

export async function deleteGroup(eventId: string, groupId: string): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data: g } = await supabase.from("guest_groups").select("name").eq("id", groupId).eq("event_id", eventId).maybeSingle();
  const { error } = await supabase.from("guest_groups").delete().eq("id", groupId).eq("event_id", eventId);
  if (error) return { error: "Não foi possível excluir." };
  await logActivity(supabase, profile, { eventId, action: "convidados.excluido", data: { nome: g?.name } });
  refresh(eventId);
  return {};
}

/** A JK marca a presença à mão (ex.: confirmou por telefone). Fica no histórico com origem "admin". */
export async function setGuestRsvp(eventId: string, guestId: string, status: "pendente" | "confirmado" | "recusado"): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (!["pendente", "confirmado", "recusado"].includes(status)) return { error: "Status inválido." };
  const supabase = await createClient();
  const { data: before } = await supabase.from("guests").select("group_id, rsvp_status, name").eq("id", guestId).eq("event_id", eventId).maybeSingle();
  if (!before) return { error: "Convidado não encontrado." };
  const { error } = await supabase
    .from("guests")
    .update({ rsvp_status: status, responded_at: status === "pendente" ? null : new Date().toISOString() })
    .eq("id", guestId)
    .eq("event_id", eventId);
  if (error) return { error: "Não foi possível alterar." };
  await supabase.from("rsvp_responses").insert({
    event_id: eventId,
    group_id: before.group_id,
    origin: "admin",
    actor_name: profile.fullName,
    changes: [{ guest_id: guestId, de: before.rsvp_status, para: status }],
  });
  refresh(eventId);
  return {};
}
