import { NextResponse } from "next/server";
import { getInvite } from "@/features/convite/queries";
import { buildIcs, icsFilename } from "@/lib/ics";

/** "Adicionar à agenda" do convite: .ics com data, horário e local do evento. */
export async function GET(_req: Request, ctx: RouteContext<"/c/[token]/agenda.ics">) {
  const { token } = await ctx.params;
  const data = await getInvite(token);
  if (!data) return new NextResponse("Convite indisponível", { status: 404 });
  const ev = data.event;
  const title = data.template?.display_title || ev.title;
  const ics = buildIcs({
    uid: `convite-${data.group.id}@jkgestao`,
    title,
    date: ev.date,
    startTime: ev.start_time,
    endTime: ev.end_time,
    location: [ev.venue_name, ev.venue_address].filter(Boolean).join(" — ") || null,
    description: [ev.dress_code ? `Traje: ${ev.dress_code}` : "", ev.venue_map_url ? `Mapa: ${ev.venue_map_url}` : ""].filter(Boolean).join("\n") || null,
  });
  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFilename(title)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
