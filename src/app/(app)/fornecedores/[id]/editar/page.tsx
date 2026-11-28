import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { updateSupplier } from "@/features/fornecedores/actions";
import { getCategories, getSupplier, getSupplierPrivate } from "@/features/fornecedores/queries";
import { SupplierForm } from "@/features/fornecedores/supplier-form";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Editar fornecedor" };

export default async function EditarFornecedorPage({ params }: PageProps<"/fornecedores/[id]/editar">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const [supplier, priv, categories] = await Promise.all([getSupplier(id), getSupplierPrivate(id), getCategories(true)]);
  if (!supplier) notFound();
  return (
    <div className="pb-28">
      <PageHeader title="Editar fornecedor" description={supplier.name} />
      <SupplierForm
        action={updateSupplier.bind(null, id)}
        categories={categories}
        supplier={supplier}
        priv={priv}
        cancelHref={`/fornecedores/${id}`}
      />
    </div>
  );
}
