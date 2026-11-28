"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors } from "@/features/eventos/schema";
import { parseSupplierForm, type SupplierInput } from "./schema";

export type SupplierFormState = { error?: string; fields?: Record<string, string> };

function publicColumns(s: SupplierInput) {
  return {
    category_id: s.category_id,
    name: s.name,
    contact_name: s.contact_name,
    whatsapp: s.whatsapp,
    email: s.email,
    instagram: s.instagram,
    website: s.website,
    cities: s.cities,
    preferred: s.preferred,
    active: s.active,
  };
}

function privateColumns(s: SupplierInput) {
  return { price_range: s.price_range, internal_notes: s.internal_notes, rating: s.rating };
}

export async function createSupplier(_: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  await requireProfile(["admin"]);
  const parsed = parseSupplierForm(formData);
  if (!parsed.success) return { error: "Confira os campos destacados.", fields: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from("suppliers").insert(publicColumns(parsed.data)).select("id").single();
  if (error || !data) return { error: "Não foi possível salvar o fornecedor." };
  await supabase.from("supplier_private").insert({ supplier_id: data.id, ...privateColumns(parsed.data) });
  revalidatePath("/fornecedores");
  redirect(`/fornecedores/${data.id}?novo=1`);
}

export async function updateSupplier(id: string, _: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  await requireProfile(["admin"]);
  const parsed = parseSupplierForm(formData);
  if (!parsed.success) return { error: "Confira os campos destacados.", fields: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").update(publicColumns(parsed.data)).eq("id", id);
  if (error) return { error: "Não foi possível salvar as alterações." };
  await supabase
    .from("supplier_private")
    .upsert({ supplier_id: id, ...privateColumns(parsed.data) }, { onConflict: "supplier_id" });
  revalidatePath("/fornecedores");
  revalidatePath(`/fornecedores/${id}`);
  redirect(`/fornecedores/${id}?salvo=1`);
}

/** Grava a foto já enviada ao Storage pelo navegador (no máximo 6 por fornecedor). */
export async function addSupplierMedia(
  supplierId: string,
  paths: { large: string; thumb: string },
): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const prefix = `${profile.orgId}/fornecedores/${supplierId}/`;
  if (![paths.large, paths.thumb].every((p) => p.startsWith(prefix) && !p.includes(".."))) {
    return { error: "Caminho de imagem inválido." };
  }
  const supabase = await createClient();
  const { data: existing } = await supabase.from("supplier_media").select("sort").eq("supplier_id", supplierId);
  const used = new Set((existing ?? []).map((m) => m.sort as number));
  const free = [0, 1, 2, 3, 4, 5].find((n) => !used.has(n));
  if (free === undefined) {
    await supabase.storage.from("supplier-media").remove([paths.large, paths.thumb]);
    return { error: "Já há 6 fotos. Apague uma para enviar outra." };
  }
  const { error } = await supabase
    .from("supplier_media")
    .insert({ supplier_id: supplierId, path: paths.large, thumb_path: paths.thumb, sort: free });
  if (error) return { error: "Não foi possível salvar a foto." };
  revalidatePath(`/fornecedores/${supplierId}`);
  revalidatePath("/fornecedores");
  return {};
}

export async function removeSupplierMedia(mediaId: string): Promise<{ error?: string }> {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data: m } = await supabase.from("supplier_media").select("supplier_id, path, thumb_path").eq("id", mediaId).maybeSingle();
  if (!m) return { error: "Foto não encontrada." };
  const { error } = await supabase.from("supplier_media").delete().eq("id", mediaId);
  if (error) return { error: "Não foi possível apagar a foto." };
  await supabase.storage.from("supplier-media").remove([m.path, m.thumb_path].filter(Boolean) as string[]);
  revalidatePath(`/fornecedores/${m.supplier_id}`);
  revalidatePath("/fornecedores");
  return {};
}
