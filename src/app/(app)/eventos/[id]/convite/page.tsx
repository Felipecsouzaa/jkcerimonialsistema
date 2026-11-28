import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Convite" };

export default async function Page() {
  await requireProfile(["admin"]);
  return (
    <Card>
      <EmptyState title="Convite chega em breve">
        Editor do convite digital com prévia e os 5 estilos.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 6</span>
      </EmptyState>
    </Card>
  );
}
