"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_ICON_NAMES } from "./icon-names";

type Result = { error?: string };

const schema = z.object({
  name: z.string().trim().min(2, "Nome muito curto.").max(60),
  icon: z.enum(CATEGORY_ICON_NAMES),
});

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function refresh() {
  revalidatePath("/configuracoes");
  revalidatePath("/fornecedores");
}

export async function createCategory(input: { name: string; icon: string }): Promise<Result> {
  await requireProfile(["admin"]);
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: last } = await supabase.from("supplier_categories").select("sort").order("sort", { ascending: false }).limit(1);
  const { error } = await supabase.from("supplier_categories").insert({
    name: parsed.data.name,
    slug: slugify(parsed.data.name),
    icon: parsed.data.icon,
    sort: (last?.[0]?.sort ?? 0) + 1,
  });
  if (error) return { error: error.code === "23505" ? "Já existe uma categoria com esse nome." : "Não foi possível criar." };
  refresh();
  return {};
}

export async function updateCategory(id: string, input: { name: string; icon: string; active: boolean }): Promise<Result> {
  await requireProfile(["admin"]);
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase
    .from("supplier_categories")
    .update({ name: parsed.data.name, icon: parsed.data.icon, active: input.active })
    .eq("id", id);
  if (error) return { error: "Não foi possível salvar." };
  refresh();
  return {};
}

/** Troca a posição com a vizinha (para cima ou para baixo). */
export async function moveCategory(id: string, direction: -1 | 1): Promise<Result> {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("supplier_categories").select("id, sort").order("sort").order("name");
  const list = data ?? [];
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return {};
  // Renumera tudo para não depender de valores repetidos.
  const order = list.map((c) => c.id);
  [order[i], order[j]] = [order[j], order[i]];
  for (const [n, cid] of order.entries()) {
    await supabase.from("supplier_categories").update({ sort: n + 1 }).eq("id", cid);
  }
  refresh();
  return {};
}
