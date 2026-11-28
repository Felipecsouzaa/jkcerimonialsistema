import type { Metadata } from "next";
import { HostGuests } from "@/features/anfitriao/host-guests";
import { getHostGroups, getHostPortal } from "@/features/anfitriao/queries";

export const metadata: Metadata = { title: "Convidados" };

export default async function HostGuestsPage({ params }: PageProps<"/a/[token]/convidados">) {
  const { token } = await params;
  const portal = await getHostPortal(token);
  if (!portal) return null;
  const groups = await getHostGroups(token);
  return <HostGuests token={token} groups={groups} locked={portal.locked} guestLimit={portal.event.guest_limit} />;
}
