import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Check-in" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return (
    <Card>
      <EmptyState title="Check-in chega em breve">
        Lista do dia com busca, QR code e funcionamento sem internet.
        <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">Etapa 9</span>
      </EmptyState>
    </Card>
  );
}
