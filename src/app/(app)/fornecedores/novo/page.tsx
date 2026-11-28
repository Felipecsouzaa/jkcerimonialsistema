import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { createSupplier } from "@/features/fornecedores/actions";
import { getCategories } from "@/features/fornecedores/queries";
import { SupplierForm } from "@/features/fornecedores/supplier-form";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Novo fornecedor" };

export default async function NovoFornecedorPage({ searchParams }: PageProps<"/fornecedores/novo">) {
  await requireProfile(["admin"]);
  const sp = await searchParams;
  const categories = await getCategories();
  return (
    <div className="pb-28">
      <PageHeader title="Novo fornecedor" description="As fotos do portfólio você envia logo depois, no perfil." />
      <SupplierForm
        action={createSupplier}
        categories={categories}
        defaultCategory={typeof sp.categoria === "string" ? sp.categoria : undefined}
        cancelHref="/fornecedores"
      />
    </div>
  );
}
