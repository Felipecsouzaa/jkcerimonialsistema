import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarDays, CalendarPlus, ChevronRight, CircleDashed, Hourglass, MessageSquare, Star } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { EventCard } from "@/features/eventos/event-card";
import { getRsvpCounts } from "@/features/eventos/queries";
import { getClientRequests, getHomeAlerts, getWeekTasks } from "@/features/inicio/queries";
import { firstName, requireProfile } from "@/lib/auth";
import { addDays } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { formatDate, greeting, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { AgendaEvent } from "@/types/db";

export const metadata: Metadata = { title: "Início" };

export default async function InicioPage() {
  const profile = await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const today = todayISO();

  const { data } = await supabase.rpc("agenda_events", { p_from: today, p_to: addDays(today, 365) });
  const upcoming = ((data ?? []) as AgendaEvent[]).filter((e) => e.status !== "cancelado");
  // Para a equipe, o Início mostra só os eventos em que ela está escalada.
  const cards = (profile.role === "admin" ? upcoming : upcoming.filter((e) => e.is_mine)).slice(0, 6);

  const counts = await getRsvpCounts(upcoming.filter((e) => e.is_mine).map((e) => e.id));
  const [alerts, tasks, requests] = await Promise.all([
    getHomeAlerts(profile, upcoming, counts, today),
    getWeekTasks(profile, today),
    getClientRequests(profile),
  ]);

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ink-mute">{greeting()},</p>
          <h1 className="font-display text-[38px] md:text-[44px] leading-tight font-medium">{firstName(profile.fullName)}</h1>
        </div>
        {profile.role === "admin" ? (
          <div className="hidden md:flex gap-2">
            <ButtonLink href="/agenda" variant="secondary">
              <Icon icon={CalendarDays} /> Agenda
            </ButtonLink>
            <ButtonLink href="/eventos/novo">
              <Icon icon={CalendarPlus} /> Novo evento
            </ButtonLink>
          </div>
        ) : null}
      </header>

      {alerts.length ? (
        <section aria-label="Alertas" className="mb-8 space-y-2">
          {alerts.map((a) => {
            const body = (
              <span
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-card)] border px-4 py-3",
                  a.tone === "pending" ? "bg-pending-bg border-pending/30 text-pending-text" : "bg-declined-bg border-declined/30 text-declined-text",
                )}
              >
                <Icon icon={a.tone === "pending" ? Hourglass : AlertTriangle} className="shrink-0" />
                <span className="flex-1 text-[14.5px] font-medium">{a.text}</span>
                {a.href ? <Icon icon={ChevronRight} size={18} className="shrink-0" /> : null}
              </span>
            );
            return a.href ? (
              <Link key={a.id} href={a.href} className="block rounded-[var(--radius-card)] hover:opacity-90">
                {body}
              </Link>
            ) : (
              <div key={a.id}>{body}</div>
            );
          })}
        </section>
      ) : null}

      <section aria-labelledby="proximos" className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 id="proximos" className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep">
            Próximos eventos
          </h2>
          <Link href="/agenda?vista=lista" className="text-sm text-forest-deep hover:underline underline-offset-4 min-h-9 inline-flex items-center">
            Ver todos
          </Link>
        </div>
        {cards.length === 0 ? (
          <Card>
            <EmptyState
              title="Nenhum evento à frente"
              action={profile.role === "admin" ? <ButtonLink href="/eventos/novo">Novo evento</ButtonLink> : null}
            >
              {profile.role === "admin" ? "Quando um evento for cadastrado, ele aparece aqui." : "Quando você for escalada num evento, ele aparece aqui."}
            </EmptyState>
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((e) => (
              <li key={e.id}>
                <EventCard event={e} counts={counts.get(e.id)} href={e.is_mine ? `/eventos/${e.id}` : undefined} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Minhas tarefas da semana" description="De todos os eventos, incluindo as atrasadas." />
          {tasks.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/eventos/${t.event_id}/planejamento`} className="flex items-center gap-3 px-5 py-3 hover:bg-paper/60">
                    <Icon icon={CircleDashed} size={18} className="text-ink-mute shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-ink truncate">{t.title}</span>
                      <span className="block text-sm text-ink-mute truncate">{t.event_title}</span>
                    </span>
                    {t.due_date ? (
                      <span className={cn("text-sm tabular shrink-0", t.overdue ? "text-declined-text font-medium" : "text-ink-mute")}>
                        {t.overdue ? "Atrasada · " : ""}
                        {formatDate(t.due_date).slice(0, 5)}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-ink-mute">
              Nenhuma tarefa para esta semana. As tarefas aparecem quando o planejamento dos eventos for criado.
            </p>
          )}
        </Card>

        {profile.role === "admin" ? (
          <Card>
            <CardHeader title="Pedidos dos clientes" description="Mudanças de data e fornecedores escolhidos." />
            {requests.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {requests.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/eventos/${r.event_id}/${r.kind === "fornecedor" ? "fornecedores" : "planejamento"}`}
                      className="flex items-center gap-3 px-5 py-3 hover:bg-paper/60"
                    >
                      <Icon icon={r.kind === "fornecedor" ? Star : MessageSquare} size={18} className="text-pending shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-ink truncate">{r.text}</span>
                        <span className="block text-sm text-ink-mute truncate">{r.event_title}</span>
                      </span>
                      <Icon icon={ChevronRight} size={18} className="text-ink-mute shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-5 text-sm text-ink-mute">Nenhum pedido aguardando resposta.</p>
            )}
          </Card>
        ) : null}
      </div>
    </>
  );
}
