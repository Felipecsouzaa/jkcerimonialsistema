import type { Metadata } from "next";
import { Suspense } from "react";
import { HostPlanView } from "@/features/anfitriao/host-plan";
import { getHostPlan, getHostPortal } from "@/features/anfitriao/queries";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Nosso planejamento" };

export default async function HostPlanPage({ params }: PageProps<"/a/[token]/planejamento">) {
  const { token } = await params;
  const portal = await getHostPortal(token);
  if (!portal) return null;
  const plan = await getHostPlan(token);
  return (
    <Suspense>
      <HostPlanView token={token} plan={plan} today={todayISO()} />
    </Suspense>
  );
}
