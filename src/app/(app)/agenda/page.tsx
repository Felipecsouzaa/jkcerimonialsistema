import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Agenda" };

export default async function Page() {
  await requireProfile(["admin", "equipe"]);
  return <ComingSoon title="Agenda" stage="Etapa 3" />;
}
