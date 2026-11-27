import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return <ComingSoon title="Fornecedores" stage="Etapa 3B" />;
}
