/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { InviteView } from "@/features/convite/invite-view";
import { entryQrSvg, getInvite } from "@/features/convite/queries";
import { defaultInviteText } from "@/features/convite/styles";
import { formatDateLong } from "@/lib/dates";
import { publicImageUrl } from "@/lib/storage";

export async function generateMetadata({ params }: PageProps<"/c/[token]">): Promise<Metadata> {
  const { token } = await params;
  const data = await getInvite(token);
  if (!data) return { title: "Convite", robots: { index: false, follow: false } };
  const title = data.template?.display_title || data.event.title;
  const description = `${formatDateLong(data.event.date)} · ${data.template?.invite_text || defaultInviteText(data.event.type, data.hosts)}`;
  return {
    title: { absolute: `Convite · ${title}` },
    description,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    // A imagem vem de ./opengraph-image.tsx (gerada por convite).
    openGraph: { title, description, type: "website", locale: "pt_BR", siteName: "JK Cerimonial" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ConvitePage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const data = await getInvite(token);

  if (!data) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center text-center px-6">
        <img src="/brand/monograma-jk-verde.svg" alt="" width={48} height={46} className="opacity-30 mb-5" />
        <h1 className="font-display text-3xl">Convite indisponível</h1>
        <p className="mt-2 max-w-sm text-ink-mute">Este link não está mais valendo. Fale com quem enviou o convite.</p>
      </main>
    );
  }

  const qrSvg = data.people.some((p) => p.rsvp_status === "confirmado") ? await entryQrSvg(data.group.id) : null;
  return <InviteView data={data} token={token} coverUrl={publicImageUrl(data.event.cover)} qrSvg={qrSvg} showOpening={!data.answered} />;
}
