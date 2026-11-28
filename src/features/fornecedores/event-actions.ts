"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { normalizePhoneBR } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { parseBRL } from "@/features/eventos/schema";

type Result = { error?: string };

const MAX_INDICATED = 3;

function refresh(eventId: string) {
  revalidatePath(`/eventos/${eventId}/fornecedores`);
  revalidatePath("/inicio");
}

/** Indica de 1 a 3 fornecedores do catálogo numa categoria, com uma nota para o cliente. */
export async function indicateSuppliers(
  eventId: string,
  categoryId: string,
  supplierIds: string[],
  note: string,
): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const ids = [...new Set(supplierIds)].filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (!ids.length) return { error: "Escolha pelo menos um fornecedor." };

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("event_suppliers")
    .select("id, status")
    .eq("event_id", eventId)
    .eq("category_id", categoryId)
    .neq("status", "descartado");
  if ((current?.length ?? 0) + ids.length > MAX_INDICATED) {
    return { error: `No máximo ${MAX_INDICATED} indicações por categoria.` };
  }

  const rows = ids.map((supplier_id) => ({
    event_id: eventId,
    supplier_id,
    category_id: categoryId,
    status: "indicado",
    note_for_host: note.trim() || null,
  }));
  // Se já foi descartado antes, volta a ser indicado.
  const { error } = await supabase.from("event_suppliers").upsert(rows, { onConflict: "event_id,supplier_id" });
  if (error) return { error: "Não foi possível indicar." };
  await logActivity(supabase, profile, { eventId, action: "fornecedor.indicado", data: { quantidade: ids.length } });
  refresh(eventId);
  return {};
}

const timeOrNull = z
  .string()
  .optional()
  .transform((v) => (v && /^\d{2}:\d{2}/.test(v) ? v : null));

const patchSchema = z.object({
  status: z.enum(["indicado", "escolhido_pelo_cliente", "contratado", "descartado"]).optional(),
  note_for_host: z.string().max(500).optional().transform((v) => (v?.trim() ? v.trim() : null)),
  arrival_time: timeOrNull,
  departure_time: timeOrNull,
  day_contact_name: z.string().max(120).optional().transform((v) => (v?.trim() ? v.trim() : null)),
  day_contact_phone: z.string().optional(),
  notes_for_supplier: z.string().max(2000).optional().transform((v) => (v?.trim() ? v.trim() : null)),
});

/** Atualiza status e dados do dia de um fornecedor no evento. */
export async function updateEventSupplier(eventId: string, id: string, input: Record<string, string>): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = patchSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { day_contact_phone, ...rest } = parsed.data;
  let phone: string | null | undefined = undefined;
  if (day_contact_phone !== undefined) {
    phone = day_contact_phone.trim() ? normalizePhoneBR(day_contact_phone) : null;
    if (day_contact_phone.trim() && !phone) return { error: "Telefone de contato no dia inválido." };
  }
  // Só grava os campos que vieram no pedido (o resto fica como está).
  const all: Record<string, unknown> = { ...rest, day_contact_phone: phone };
  const patch = Object.fromEntries(Object.entries(all).filter(([k]) => k in input));
  if (!Object.keys(patch).length) return {};
  const supabase = await createClient();
  const { error } = await supabase.from("event_suppliers").update(patch).eq("id", id).eq("event_id", eventId);
  if (error) return { error: "Não foi possível salvar." };
  if (parsed.data.status) {
    await logActivity(supabase, profile, { eventId, action: "fornecedor.status", entityId: id, data: { status: parsed.data.status } });
  }
  refresh(eventId);
  return {};
}

/** Valor combinado e observações internas (só a admin). */
export async function updateEventSupplierPrivate(
  eventId: string,
  id: string,
  input: { agreed_value: string; value_visible_to_host: boolean; internal_notes: string },
): Promise<Result> {
  await requireProfile(["admin"]);
  const value = input.agreed_value.trim() ? parseBRL(input.agreed_value) : null;
  if (input.agreed_value.trim() && value === null) return { error: "Valor inválido. Ex.: 6.500,00" };
  const supabase = await createClient();
  const { error } = await supabase.from("event_supplier_private").upsert(
    {
      event_supplier_id: id,
      agreed_value: value,
      value_visible_to_host: input.value_visible_to_host,
      internal_notes: input.internal_notes.trim() || null,
    },
    { onConflict: "event_supplier_id" },
  );
  if (error) return { error: "Não foi possível salvar o valor." };
  refresh(eventId);
  return {};
}

export async function removeEventSupplier(eventId: string, id: string): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase.from("event_suppliers").delete().eq("id", id).eq("event_id", eventId);
  if (error) return { error: "Não foi possível remover." };
  await logActivity(supabase, profile, { eventId, action: "fornecedor.removido", entityId: id });
  refresh(eventId);
  return {};
}

/** Avaliação pós-evento (alimenta o catálogo). Só a admin. */
export async function saveSupplierReview(
  eventId: string,
  id: string,
  input: { rating: number | null; punctual: boolean | null; would_recommend: boolean | null; notes: string },
): Promise<Result> {
  await requireProfile(["admin"]);
  if (input.rating !== null && !(Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5)) {
    return { error: "Avaliação de 1 a 5." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("supplier_reviews").upsert(
    {
      event_supplier_id: id,
      rating: input.rating,
      punctual: input.punctual,
      would_recommend: input.would_recommend,
      notes: input.notes.trim() || null,
    },
    { onConflict: "event_supplier_id" },
  );
  if (error) return { error: "Não foi possível salvar a avaliação." };
  refresh(eventId);
  return {};
}
