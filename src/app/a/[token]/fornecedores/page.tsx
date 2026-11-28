import type { Metadata } from "next";
import { HostSuppliers } from "@/features/anfitriao/host-suppliers";
import { getHostPortal, getHostSuppliers } from "@/features/anfitriao/queries";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function HostSuppliersPage({ params }: PageProps<"/a/[token]/fornecedores">) {
  const { token } = await params;
  const portal = await getHostPortal(token);
  if (!portal) return null;
  const suppliers = await getHostSuppliers(token);
  return <HostSuppliers token={token} suppliers={suppliers} eventTitle={portal.event.title} />;
}
