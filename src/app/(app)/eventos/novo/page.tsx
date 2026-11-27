import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Novo evento" };

export default async function Page() {
  await requireProfile(["admin"]);
  return <ComingSoon title="Novo evento" stage="Etapa 3" />;
}
