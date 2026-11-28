import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { buildIcs, icsFilename } from "@/lib/ics";
import { createClient } from "@/lib/supabase/server";

/** GET /api/agenda/<id> → arquivo .ics do evento (admin ou equipe escalada). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/agenda/[id]">) {
  const { id } = await ctx.params;
  const profile = await getCurrentProfile();
  if (!profile || profile.role === "parceiro") return new NextResponse("Não autorizado", { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Não encontrado", { status: 404 });

  const supabase = await createClient();
  const { data: ev } = await supabase
    .from("events")
    .select("id, title, event_date, start_time, end_time, venue_name, venue_address, venue_map_url")
    .eq("id", id)
    .maybeSingle();
  if (!ev) return new NextResponse("Não encontrado", { status: 404 });

  const ics = buildIcs({
    uid: `${ev.id}@jkgestao`,
    title: ev.title,
    date: ev.event_date,
    startTime: ev.start_time,
    endTime: ev.end_time,
    location: [ev.venue_name, ev.venue_address].filter(Boolean).join(" — ") || null,
    description: ev.venue_map_url ? `Mapa: ${ev.venue_map_url}` : null,
    url: `${request.nextUrl.origin}/eventos/${ev.id}`,
  });

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFilename(ev.title)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
