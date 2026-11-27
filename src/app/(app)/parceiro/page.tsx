import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Eventos com site" };

export default async function Page() {
  await requireProfile(["parceiro"]);
  return <ComingSoon title="Eventos com site" stage="Etapa 8" />;
}
