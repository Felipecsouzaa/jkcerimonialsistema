import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Configurações" };

export default async function Page() {
  await requireProfile(["admin"]);
  return <ComingSoon title="Configurações" stage="Etapa 3C" />;
}
