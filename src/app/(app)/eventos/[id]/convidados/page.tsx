import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Convidados" };

export default async function Page() {
  await requireProfile(["admin"]);
  return (
    <Card>
      <EmptyState title="Convidados chega em breve">
        Grupos, pessoas, importação de planilha e lista colada.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 4</span>
      </EmptyState>
    </Card>
  );
}
