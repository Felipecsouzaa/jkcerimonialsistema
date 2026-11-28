import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { TIME_ZONE } from "@/lib/dates";
import { icsFilename } from "@/lib/ics";
import { formatPhoneBR } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { getGuestGroups } from "@/features/convidados/queries";
import { AGE_LABEL, SIDE_LABEL } from "@/features/convidados/types";

const PRESENCA = { confirmado: "Confirmado", pendente: "Pendente", recusado: "Recusado" } as const;
const ENVIO = { nao_enviado: "Não enviado", enviado: "Enviado", visualizado: "Visualizado" } as const;

/** GET /api/eventos/<id>/convidados.csv — lista completa para o Excel (só admin). */
export async function GET(_req: Request, ctx: RouteContext<"/api/eventos/[id]/convidados.csv">) {
  const { id } = await ctx.params;
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return new NextResponse("Não autorizado", { status: 401 });
  const supabase = await createClient();
  const { data: ev } = await supabase.from("events").select("title").eq("id", id).maybeSingle();
  if (!ev) return new NextResponse("Não encontrado", { status: 404 });

  const groups = await getGuestGroups(id);
  const when = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, dateStyle: "short", timeStyle: "short" });
  const rows = groups.flatMap((g) =>
    g.people.map((p) => [
      g.name,
      p.name,
      formatPhoneBR(p.phone ?? null),
      p.email,
      p.side ?? g.side ? SIDE_LABEL[(p.side ?? g.side)!] : "",
      AGE_LABEL[p.age_range],
      PRESENCA[p.rsvp_status],
      ENVIO[g.send_status],
      p.notes,
      p.checked_in_at ? when.format(new Date(p.checked_in_at)) : "",
    ]),
  );
  const csv = toCsv(["Convite", "Nome", "Telefone", "E-mail", "Lado", "Faixa etária", "Presença", "Envio", "Observações", "Chegada"], rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFilename(`convidados ${ev.title}`).replace(/\.ics$/, ".csv")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
