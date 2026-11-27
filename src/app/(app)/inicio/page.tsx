import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, CalendarDays, MapPin } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { EventStatusBadge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { firstName, requireProfile } from "@/lib/auth";
import { daysUntil, formatTime, greeting, todayISO } from "@/lib/dates";
import { EVENT_TYPE_LABEL } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Início" };

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

type AgendaRow = {
  id: string;
  type: string;
  title: string;
  status: string;
  event_date: string;
  start_time: string | null;
  venue_name: string | null;
  is_mine: boolean;
};

export default async function InicioPage() {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const today = todayISO();
  const until = new Date(Date.parse(`${today}T12:00:00Z`) + 365 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await supabase.rpc("agenda_events", { p_from: today, p_to: until });
  const events = ((data ?? []) as AgendaRow[]).filter((e) => e.status !== "cancelado").slice(0, 6);

  return (
    <>
      <header className="mb-8">
        <p className="text-ink-mute">{greeting()},</p>
        <h1 className="font-display text-[38px] md:text-[44px] leading-tight font-medium">
          {firstName(profile.fullName)}
        </h1>
      </header>

      <section aria-labelledby="proximos" className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 id="proximos" className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep">
            Próximos eventos
          </h2>
          <Link href="/agenda" className="text-sm text-forest-deep hover:underline underline-offset-4">
            Ver agenda
          </Link>
        </div>

        {events.length === 0 ? (
          <Card>
            <EmptyState
              title="Nenhum evento à frente"
              action={profile.role === "admin" ? <ButtonLink href="/eventos/novo">Novo evento</ButtonLink> : null}
            >
              Quando um evento for cadastrado, ele aparece aqui.
            </EmptyState>
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((e) => {
              const [, m, d] = e.event_date.split("-");
              const days = daysUntil(e.event_date);
              const soon = days <= 7;
              return (
                <li key={e.id}>
                  <Card className="flex gap-4 p-4 h-full">
                    <div
                      className={`flex flex-col items-center justify-center w-16 h-16 shrink-0 rounded-[10px] ${soon ? "bg-jk text-paper" : "bg-paper-2 text-jk"}`}
                    >
                      <span className="text-[22px] leading-none font-semibold tabular">{d}</span>
                      <span className="text-xs uppercase tracking-wide">{MONTHS[Number(m) - 1]}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-mute">
                        {EVENT_TYPE_LABEL[e.type]} ·{" "}
                        <span className="tabular">
                          {days === 0 ? "hoje" : days === 1 ? "amanhã" : `em ${days} dias`}
                        </span>
                      </p>
                      <p className="font-display text-[21px] leading-snug text-ink truncate">{e.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-mute">
                        {e.start_time ? (
                          <span className="inline-flex items-center gap-1">
                            <Icon icon={CalendarDays} size={15} />
                            {formatTime(e.start_time)}
                          </span>
                        ) : null}
                        {e.venue_name ? (
                          <span className="inline-flex items-center gap-1 min-w-0">
                            <Icon icon={MapPin} size={15} />
                            <span className="truncate">{e.venue_name}</span>
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2.5">
                        <EventStatusBadge status={e.status} />
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {profile.role === "admin" ? (
        <section aria-label="Atalhos" className="flex flex-wrap gap-2">
          <ButtonLink href="/eventos/novo">
            <Icon icon={CalendarPlus} /> Novo evento
          </ButtonLink>
          <ButtonLink href="/agenda" variant="secondary">
            <Icon icon={CalendarDays} /> Agenda
          </ButtonLink>
        </section>
      ) : null}
    </>
  );
}
