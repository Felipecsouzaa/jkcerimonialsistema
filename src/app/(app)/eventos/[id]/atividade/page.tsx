import type { Metadata } from "next";
import { Card, EmptyState } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { TIME_ZONE } from "@/lib/dates";
import { EVENT_STATUS_LABEL } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import type { EventStatus } from "@/types/db";

export const metadata: Metadata = { title: "Atividade" };

type LogRow = { id: number; actor_label: string | null; action: string; data: Record<string, unknown>; created_at: string };

/** Texto amigável para cada ação registrada. */
function describe(row: LogRow): string {
  const d = row.data ?? {};
  switch (row.action) {
    case "evento.criado":
      return "criou o evento";
    case "evento.editado":
      return d.data_para ? `mudou a data do evento` : "editou os dados do evento";
    case "evento.status":
      return `mudou o status para “${EVENT_STATUS_LABEL[d.status as EventStatus] ?? d.status}”`;
    case "evento.capa":
      return "trocou a foto de capa";
    case "equipe.escalada":
      return "escalou uma pessoa da equipe";
    case "equipe.removida":
      return "tirou uma pessoa da escala";
    default:
      return row.action;
  }
}

const when = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function AtividadePage({ params }: PageProps<"/eventos/[id]/atividade">) {
  const { id } = await params;
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("activity_log")
    .select("id, actor_label, action, data, created_at")
    .eq("event_id", id)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as LogRow[];

  if (!rows.length) {
    return (
      <Card>
        <EmptyState title="Nada registrado ainda">Tudo o que for feito neste evento aparece aqui.</EmptyState>
      </Card>
    );
  }

  return (
    <Card>
      <ol className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3">
            <p>
              <span className="font-medium text-ink">{r.actor_label ?? "Sistema"}</span> {describe(r)}
            </p>
            <time dateTime={r.created_at} className="text-sm text-ink-mute tabular shrink-0">
              {when.format(new Date(r.created_at))}
            </time>
          </li>
        ))}
      </ol>
    </Card>
  );
}
