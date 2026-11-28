import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CategoriesEditor } from "@/features/configuracoes/categories-editor";
import { getCategories } from "@/features/fornecedores/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  await requireProfile(["admin"]);
  const categories = await getCategories(true);
  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <CategoriesEditor categories={categories} />
        <Card>
          <EmptyState title="Modelos de planejamento">
            As etapas e prazos padrão por tipo de evento chegam na Etapa 3C.
          </EmptyState>
        </Card>
      </div>
    </>
  );
}
