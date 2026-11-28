"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { eventMinutes, firstStartOf } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, fromBytea, newStoredToken, toBytea } from "@/lib/tokens";

type Result = { error?: string };

function refresh(eventId: string) {
  revalidatePath(`/eventos/${eventId}/roteiro`);
  revalidatePath(`/dia-d/${eventId}`);
}

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Horário inválido.");

const itemSchema = z.object({
  starts_at: time,
  ends_at: time.nullable().optional(),
  title: z.string().trim().min(2, "Dê um nome ao bloco.").max(160),
  description: z.string().max(2000).nullable().optional(),
  location: z.string().max(120).nullable().optional(),
  track: z.enum(["cerimonial", "fornecedores", "convidados"]),
  staff_profile_id: z.string().uuid().nullable().optional(),
  visible_to_host: z.boolean(),
  visible_to_suppliers: z.boolean(),
  supplier_ids: z.array(z.string().uuid()).max(20),
});

export type DayItemInput = z.infer<typeof itemSchema>;

async function setItemSuppliers(supabase: Awaited<ReturnType<typeof createClient>>, eventId: string, itemId: string, ids: string[]) {
  await supabase.from("day_item_suppliers").delete().eq("item_id", itemId).eq("event_id", eventId);
  if (ids.length) {
    const { error } = await supabase
      .from("day_item_suppliers")
      .insert(ids.map((event_supplier_id) => ({ event_id: eventId, item_id: itemId, event_supplier_id })));
    if (error) throw error;
  }
}

export async function saveDayItem(eventId: string, itemId: string | null, input: DayItemInput): Promise<Result> {
  const profile = await requireProfile(["admin", "equipe"]);
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supplier_ids, ...row } = parsed.data;
  const clean = {
    ...row,
    ends_at: row.ends_at || null,
    description: row.description?.trim() || null,
    location: row.location?.trim() || null,
    staff_profile_id: row.staff_profile_id || null,
  };
  const supabase = await createClient();
  let id = itemId;
  if (id) {
    const { error } = await supabase.from("day_schedule_items").update(clean).eq("id", id).eq("event_id", eventId);
    if (error) return { error: "Não foi possível salvar o bloco." };
  } else {
    const { data: last } = await supabase
      .from("day_schedule_items")
      .select("sort")
      .eq("event_id", eventId)
      .order("sort", { ascending: false })
      .limit(1);
    const { data, error } = await supabase
      .from("day_schedule_items")
      .insert({ event_id: eventId, ...clean, sort: (last?.[0]?.sort ?? 0) + 10 })
      .select("id")
      .single();
    if (error || !data) return { error: "Não foi possível criar o bloco." };
    id = data.id as string;
  }
  try {
    await setItemSuppliers(supabase, eventId, id, supplier_ids);
  } catch {
    return { error: "O bloco foi salvo, mas os fornecedores não." };
  }
  await logActivity(supabase, profile, { eventId, action: itemId ? "roteiro.editado" : "roteiro.bloco", entityId: id });
  refresh(eventId);
  return {};
}

export async function deleteDayItem(eventId: string, itemId: string): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase.from("day_schedule_items").delete().eq("id", itemId).eq("event_id", eventId);
  if (error) return { error: "Não foi possível apagar." };
  refresh(eventId);
  return {};
}

/** Nova ordem dos blocos (arrastar para reordenar). */
export async function reorderDayItems(eventId: string, ids: string[]): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  for (const [i, id] of ids.entries()) {
    const { error } = await supabase.from("day_schedule_items").update({ sort: (i + 1) * 10 }).eq("id", id).eq("event_id", eventId);
    if (error) return { error: "Não foi possível reordenar." };
  }
  refresh(eventId);
  return {};
}

/** Ordena todos os blocos pelo horário (madrugada depois da noite). */
export async function sortDayItemsByTime(eventId: string): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data } = await supabase.from("day_schedule_items").select("id, starts_at, sort").eq("event_id", eventId);
  const items = (data ?? []) as Array<{ id: string; starts_at: string; sort: number }>;
  if (!items.length) return {};
  const first = firstStartOf(items.map((i) => i.starts_at));
  const key = (t: string) => eventMinutes(t, first);
  const ordered = [...items].sort((a, b) => key(a.starts_at) - key(b.starts_at) || a.sort - b.sort);
  return reorderDayItems(eventId, ordered.map((i) => i.id));
}

export async function setDayItemDone(eventId: string, itemId: string, done: boolean): Promise<Result> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("day_schedule_items")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", itemId)
    .eq("event_id", eventId);
  if (error) return { error: "Não foi possível marcar." };
  refresh(eventId);
  return {};
}

/** Copia o roteiro de outro evento (sem fornecedores, que são outros). */
export async function duplicateSchedule(eventId: string, sourceEventId: string): Promise<Result & { count?: number }> {
  const profile = await requireProfile(["admin", "equipe"]);
  if (eventId === sourceEventId) return { error: "Escolha outro evento." };
  const supabase = await createClient();
  const { data: src } = await supabase
    .from("day_schedule_items")
    .select("starts_at, ends_at, title, description, location, track, visible_to_host, visible_to_suppliers, sort")
    .eq("event_id", sourceEventId)
    .order("sort");
  if (!src?.length) return { error: "O evento escolhido não tem roteiro." };
  const { data: last } = await supabase.from("day_schedule_items").select("sort").eq("event_id", eventId).order("sort", { ascending: false }).limit(1);
  const base = last?.[0]?.sort ?? 0;
  const { error } = await supabase
    .from("day_schedule_items")
    .insert(src.map((r, i) => ({ ...r, event_id: eventId, sort: base + (i + 1) * 10 })));
  if (error) return { error: "Não foi possível copiar." };
  await logActivity(supabase, profile, { eventId, action: "roteiro.duplicado", data: { blocos: src.length } });
  refresh(eventId);
  return { count: src.length };
}

/** Gera (ou mostra de novo) o link do fornecedor: /f/<token>. */
export async function supplierLink(eventId: string, eventSupplierId: string, regenerate = false): Promise<{ url?: string; error?: string }> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data: es } = await supabase
    .from("event_suppliers")
    .select("id, status, token_enc")
    .eq("id", eventSupplierId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!es) return { error: "Fornecedor não encontrado." };
  if (es.status !== "contratado") return { error: "O link é só para fornecedores contratados." };

  const base = publicEnv.appUrl.replace(/\/$/, "");
  try {
    if (es.token_enc && !regenerate) {
      return { url: `${base}/f/${decryptToken(fromBytea(es.token_enc as string))}` };
    }
    const t = newStoredToken();
    const { error } = await supabase
      .from("event_suppliers")
      .update({ token_hash: toBytea(t.hash), token_enc: toBytea(t.enc), acknowledged_at: null })
      .eq("id", eventSupplierId)
      .eq("event_id", eventId);
    if (error) return { error: "Não foi possível gerar o link." };
    refresh(eventId);
    return { url: `${base}/f/${t.token}` };
  } catch {
    return { error: "Chave de links não configurada (TOKEN_ENCRYPTION_KEY)." };
  }
}
