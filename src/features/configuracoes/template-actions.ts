"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };

const itemSchema = z.object({
  phase_name: z.string().trim().min(2, "Informe a fase.").max(60),
  phase_order: z.number().int().min(1).max(50),
  title: z.string().trim().min(2, "Informe o título.").max(200),
  description: z.string().max(2000).nullable(),
  days_before: z.number().int().min(-365).max(1000).nullable(),
  default_assignee: z.enum(["jk", "equipe", "cliente", "fornecedor"]),
  supplier_category_id: z.string().uuid().nullable(),
  services: z.array(z.enum(["assessoria", "cerimonial", "completo"])).min(1, "Marque pelo menos um serviço."),
  visible_to_host: z.boolean(),
  is_milestone: z.boolean(),
});

export type TemplateItemInput = z.infer<typeof itemSchema>;

function refresh(templateId: string) {
  revalidatePath(`/configuracoes/modelos/${templateId}`);
  revalidatePath("/configuracoes");
}

export async function saveTemplateItem(templateId: string, itemId: string | null, input: TemplateItemInput): Promise<Result> {
  await requireProfile(["admin"]);
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = { ...parsed.data, description: parsed.data.description?.trim() || null };
  const supabase = await createClient();
  if (itemId) {
    const { error } = await supabase.from("plan_template_items").update(row).eq("id", itemId).eq("template_id", templateId);
    if (error) return { error: "Não foi possível salvar." };
  } else {
    const { count } = await supabase.from("plan_template_items").select("id", { count: "exact", head: true }).eq("template_id", templateId);
    const { error } = await supabase.from("plan_template_items").insert({ ...row, template_id: templateId, sort: count ?? 0 });
    if (error) return { error: "Não foi possível criar." };
  }
  refresh(templateId);
  return {};
}

export async function deleteTemplateItem(templateId: string, itemId: string): Promise<Result> {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("plan_template_items").delete().eq("id", itemId).eq("template_id", templateId);
  if (error) return { error: "Não foi possível apagar." };
  refresh(templateId);
  return {};
}

export async function renameTemplate(templateId: string, name: string, active: boolean): Promise<Result> {
  await requireProfile(["admin"]);
  if (name.trim().length < 2) return { error: "Nome muito curto." };
  const supabase = await createClient();
  const { error } = await supabase.from("plan_templates").update({ name: name.trim(), active }).eq("id", templateId);
  if (error) return { error: "Não foi possível salvar." };
  refresh(templateId);
  return {};
}
