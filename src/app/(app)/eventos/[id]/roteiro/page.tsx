import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Roteiro do dia" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return (
    <Card>
      <EmptyState title="Roteiro do dia chega em breve">
        Cronograma do grande dia com os fornecedores em cada bloco.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 3C</span>
      </EmptyState>
    </Card>
  );
}
