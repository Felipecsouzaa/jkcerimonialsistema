import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Envio" };

export default async function Page() {
  await requireProfile(["admin"]);
  return (
    <Card>
      <EmptyState title="Envio chega em breve">
        Fila do WhatsApp, um a um, e lembretes.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 7</span>
      </EmptyState>
    </Card>
  );
}
