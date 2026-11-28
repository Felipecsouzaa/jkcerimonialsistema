import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { CategoriesEditor } from "@/features/configuracoes/categories-editor";
import { getCategories } from "@/features/fornecedores/queries";
import { requireProfile } from "@/lib/auth";
import { EVENT_TYPE_LABEL } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import type { EventType } from "@/types/db";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const [categories, { data: templates }] = await Promise.all([
    getCategories(true),
    supabase.from("plan_templates").select("id, name, event_type, active, plan_template_items(count)").order("event_type"),
  ]);

  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Card>
          <CardHeader title="Modelos de planejamento" description="Etapas e prazos padrão por tipo de evento." />
          <ul className="divide-y divide-line border-t border-line">
            {(templates ?? []).map((t) => (
              <li key={t.id as string}>
                <Link href={`/configuracoes/modelos/${t.id}`} className="flex items-center gap-3 px-5 min-h-14 hover:bg-paper/60">
                  <span className="flex-1">
                    <span className="block text-ink">{t.name as string}</span>
                    <span className="block text-sm text-ink-mute">
                      {EVENT_TYPE_LABEL[t.event_type as EventType]} · {(t.plan_template_items as Array<{ count: number }>)?.[0]?.count ?? 0} tarefas
                    </span>
                  </span>
                  {!t.active ? <Badge tone="cancelled">Inativo</Badge> : null}
                  <Icon icon={ChevronRight} className="text-ink-mute" />
                </Link>
              </li>
            ))}
            {!templates?.length ? <li className="px-5 py-4 text-sm text-ink-mute">Nenhum modelo cadastrado.</li> : null}
          </ul>
        </Card>
        <CategoriesEditor categories={categories} />
      </div>
    </>
  );
}
