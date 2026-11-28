import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { TemplateEditor } from "@/features/configuracoes/template-editor";
import { getCategories } from "@/features/fornecedores/queries";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PlanTemplateItemRow, PlanTemplateRow } from "@/types/db";

export const metadata: Metadata = { title: "Modelo de planejamento" };

export default async function ModeloPage({ params }: PageProps<"/configuracoes/modelos/[id]">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: tpl }, { data: items }, categories] = await Promise.all([
    supabase.from("plan_templates").select("id, event_type, name, active").eq("id", id).maybeSingle(),
    supabase.from("plan_template_items").select("*").eq("template_id", id).order("phase_order").order("sort"),
    getCategories(),
  ]);
  if (!tpl) notFound();

  return (
    <>
      <Link href="/configuracoes" className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-jk mb-3 -ml-1 min-h-9">
        <Icon icon={ChevronLeft} size={18} /> Configurações
      </Link>
      <PageHeader title={(tpl as PlanTemplateRow).name} description="Fases, tarefas e prazos usados ao criar o planejamento de um evento." />
      <TemplateEditor template={tpl as PlanTemplateRow} items={(items ?? []) as PlanTemplateItemRow[]} categories={categories} />
    </>
  );
}
