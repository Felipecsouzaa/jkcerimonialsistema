import { getInvite } from "@/features/convite/queries";
import { OG_SIZE, inviteOgImage } from "@/features/convite/og-image";
import { defaultStyle } from "@/features/convite/styles";
import { publicImageUrl } from "@/lib/storage";

export const alt = "Convite";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await getInvite(token);
  return inviteOgImage({
    title: data ? data.template?.display_title || data.event.title : "Convite",
    date: data?.event.date ?? new Date().toISOString().slice(0, 10),
    coverUrl: data ? publicImageUrl(data.event.cover) : null,
    style: data?.template?.style ?? defaultStyle(data?.event.type ?? ""),
    greeting: data ? `Convite para ${data.group.name}` : null,
  });
}
