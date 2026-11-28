import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Planejamento" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return (
    <Card>
      <EmptyState title="Planejamento chega em breve">
        Jornada, quadro e calendário das tarefas do evento.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 3C</span>
      </EmptyState>
    </Card>
  );
}
