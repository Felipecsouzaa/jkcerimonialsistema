import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Equipe" };

export default async function Page() {
  await requireProfile(["admin"]);
  return <ComingSoon title="Equipe" stage="Etapa 3" />;
}
