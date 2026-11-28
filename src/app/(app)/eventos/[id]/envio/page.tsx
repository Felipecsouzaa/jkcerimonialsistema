import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSendQueue } from "@/features/envio/queries";
import { SendQueue } from "@/features/envio/send-queue";
import { getEvent } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Envio" };

export default async function EnvioPage({ params }: PageProps<"/eventos/[id]/envio">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const data = await getSendQueue(id, event);
  return <SendQueue data={data} />;
}
