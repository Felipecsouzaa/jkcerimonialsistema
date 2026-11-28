import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return (
    <Card>
      <EmptyState title="Fornecedores chega em breve">
        Indicações por categoria, escolha do cliente e contratados.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 3B</span>
      </EmptyState>
    </Card>
  );
}
