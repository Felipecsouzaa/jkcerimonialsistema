"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Clock, Lock, MapPin } from "lucide-react";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { EventStatusBadge } from "@/components/ui/badge";
import { Card, EmptyState } from "@/components/ui/card";
import { Drawer } from "@/components/ui/dialog";
import { Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import {
  WEEKDAY_LETTER,
  WEEKDAY_SHORT,
  addDays,
  addMonths,
  monthGrid,
  monthLabel,
  sameMonth,
  startOfWeek,
  weekDays,
} from "@/lib/calendar";
import { formatDateLong, formatTime } from "@/lib/dates";
import { EVENT_STATUS_LABEL, EVENT_TYPE_COLOR, EVENT_TYPE_LABEL } from "@/lib/labels";
import type { AgendaEvent } from "@/types/db";

export type AgendaViewMode = "mes" | "semana" | "lista";

const VIEWS: Record<AgendaViewMode, string> = { mes: "Mês", semana: "Semana", lista: "Lista" };

export function AgendaView({
  view,
  date,
  today,
  events,
  filters,
}: {
  view: AgendaViewMode;
  date: string;
  today: string;
  events: AgendaEvent[];
  filters: { tipo: string; status: string };
}) {
  const router = useRouter();
  const [open, setOpen] = useState<AgendaEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState<string>(date);

  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEvent[]>();
    for (const e of events) m.set(e.event_date, [...(m.get(e.event_date) ?? []), e]);
    return m;
  }, [events]);

  const href = (patch: Partial<{ vista: string; data: string; tipo: string; status: string }>) => {
    const p = new URLSearchParams({ vista: view, data: date, tipo: filters.tipo, status: filters.status, ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/agenda?${p}`;
  };

  const prev = view === "mes" ? addMonths(date, -1) : view === "semana" ? addDays(date, -7) : addMonths(date, -1);
  const next = view === "mes" ? addMonths(date, 1) : view === "semana" ? addDays(date, 7) : addMonths(date, 1);
  const title =
    view === "semana"
      ? (() => {
          const s = startOfWeek(date);
          const e = addDays(s, 6);
          return `${Number(s.slice(8))}/${s.slice(5, 7)} a ${Number(e.slice(8))}/${e.slice(5, 7)}`;
        })()
      : monthLabel(date);

  const soon = (d: string) => d > today && d <= addDays(today, 7);

  return (
    <>
      {/* Barra de navegação */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1">
          <Link href={href({ data: prev })} className={buttonClass("ghost", "px-3")} aria-label="Anterior">
            <Icon icon={ChevronLeft} />
          </Link>
          <Link href={href({ data: next })} className={buttonClass("ghost", "px-3")} aria-label="Próximo">
            <Icon icon={ChevronRight} />
          </Link>
          <h2 className="ml-1 text-lg font-semibold text-ink first-letter:uppercase tabular" aria-live="polite">
            {title}
          </h2>
          <Link href={href({ data: today })} className={buttonClass("secondary", "ml-2 min-h-9 px-3 text-sm")}>
            Hoje
          </Link>
        </div>
        <nav aria-label="Vista" className="inline-flex rounded-[var(--radius-btn)] border border-line bg-white p-0.5">
          {(Object.keys(VIEWS) as AgendaViewMode[]).map((v) => (
            <Link
              key={v}
              href={href({ vista: v })}
              aria-current={v === view ? "page" : undefined}
              className={cn(
                "inline-flex items-center min-h-10 px-4 rounded-[6px] text-sm font-medium transition-colors",
                v === view ? "bg-jk text-paper" : "text-ink-mute hover:text-jk",
              )}
            >
              {VIEWS[v]}
            </Link>
          ))}
        </nav>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mb-5">
        <div className="sm:w-48">
          <Select aria-label="Filtrar por tipo" value={filters.tipo} onChange={(e) => router.push(href({ tipo: e.target.value }))}>
            <option value="">Todos os tipos</option>
            {Object.entries(EVENT_TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:w-52">
          <Select aria-label="Filtrar por status" value={filters.status} onChange={(e) => router.push(href({ status: e.target.value }))}>
            <option value="">Todos (sem cancelados)</option>
            {Object.entries(EVENT_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </div>
        <ul className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mute sm:ml-auto" aria-label="Legenda das cores">
          {Object.entries(EVENT_TYPE_LABEL).map(([v, l]) => (
            <li key={v} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: EVENT_TYPE_COLOR[v as keyof typeof EVENT_TYPE_COLOR] }} />
              {l}
            </li>
          ))}
        </ul>
      </div>

      {view === "mes" ? (
        <MonthView
          date={date}
          today={today}
          byDay={byDay}
          soon={soon}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onOpen={setOpen}
        />
      ) : view === "semana" ? (
        <WeekView date={date} today={today} byDay={byDay} soon={soon} onOpen={setOpen} />
      ) : (
        <ListView events={events} today={today} soon={soon} onOpen={setOpen} />
      )}

      <EventDrawer event={open} onClose={() => setOpen(null)} />
    </>
  );
}

function EventChip({ e, onOpen, compact }: { e: AgendaEvent; onOpen: (e: AgendaEvent) => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(e)}
      className={cn(
        "w-full text-left rounded-[6px] bg-white border border-line hover:border-jk/30 transition-colors",
        "flex items-start gap-1.5 overflow-hidden",
        compact ? "px-1.5 py-1 text-[12px]" : "px-2.5 py-2 text-sm",
      )}
    >
      <span className="mt-[5px] size-2 shrink-0 rounded-full" style={{ background: EVENT_TYPE_COLOR[e.type] }} aria-hidden="true" />
      <span className="min-w-0">
        <span className={cn("block font-medium text-ink", compact ? "truncate" : "break-words")}>
          {e.start_time ? <span className="tabular text-ink-mute font-normal">{formatTime(e.start_time)} </span> : null}
          {e.title}
        </span>
        {!compact ? (
          <span className="block text-xs text-ink-mute">
            {EVENT_TYPE_LABEL[e.type]} · {EVENT_STATUS_LABEL[e.status]}
          </span>
        ) : (
          <span className="sr-only">
            {EVENT_TYPE_LABEL[e.type]}, {EVENT_STATUS_LABEL[e.status]}
          </span>
        )}
      </span>
    </button>
  );
}

function MonthView({
  date,
  today,
  byDay,
  soon,
  selectedDay,
  onSelectDay,
  onOpen,
}: {
  date: string;
  today: string;
  byDay: Map<string, AgendaEvent[]>;
  soon: (d: string) => boolean;
  selectedDay: string;
  onSelectDay: (d: string) => void;
  onOpen: (e: AgendaEvent) => void;
}) {
  const weeks = monthGrid(date);
  const dayEvents = byDay.get(selectedDay) ?? [];
  return (
    <>
      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line bg-paper/60" aria-hidden="true">
          {WEEKDAY_SHORT.map((d, i) => (
            <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-[.06em] text-ink-mute">
              <span className="hidden md:inline">{d}</span>
              <span className="md:hidden">{WEEKDAY_LETTER[i]}</span>
            </div>
          ))}
        </div>
        <div role="grid" aria-label="Calendário do mês">
          {weeks.map((week) => (
            <div role="row" key={week[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
              {week.map((d) => {
                const list = byDay.get(d) ?? [];
                const outside = !sameMonth(d, date);
                const isToday = d === today;
                const selected = d === selectedDay;
                return (
                  <div
                    role="gridcell"
                    key={d}
                    className={cn(
                      "min-h-14 md:min-h-28 border-r border-line last:border-r-0 p-1 md:p-1.5",
                      outside && "bg-paper/50",
                      soon(d) && !outside && "bg-ok-bg/50",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDay(d)}
                      aria-label={`${formatDateLong(d)}${list.length ? `, ${list.length} evento${list.length > 1 ? "s" : ""}` : ""}`}
                      aria-pressed={selected}
                      className={cn(
                        "flex md:inline-flex w-full md:w-auto flex-col items-center md:items-start rounded-md min-h-11 md:min-h-0",
                        selected && "md:bg-transparent bg-paper-2",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex size-7 items-center justify-center rounded-full text-sm tabular",
                          isToday ? "bg-jk text-paper font-semibold" : outside ? "text-ink-mute/60" : "text-ink",
                        )}
                      >
                        {Number(d.slice(8))}
                      </span>
                      {/* celular: pontos */}
                      <span className="md:hidden flex gap-0.5 mt-0.5 h-1.5" aria-hidden="true">
                        {list.slice(0, 3).map((e) => (
                          <span key={e.id} className="size-1.5 rounded-full" style={{ background: EVENT_TYPE_COLOR[e.type] }} />
                        ))}
                      </span>
                    </button>
                    {/* desktop: chips */}
                    <div className="hidden md:block space-y-1 mt-1">
                      {list.slice(0, 3).map((e) => (
                        <EventChip key={e.id} e={e} onOpen={onOpen} compact />
                      ))}
                      {list.length > 3 ? (
                        <button type="button" onClick={() => onSelectDay(d)} className="text-xs text-forest-deep hover:underline px-1">
                          +{list.length - 3} mais
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Card>

      {/* Dia selecionado (principalmente no celular) */}
      <section className="mt-4 md:hidden" aria-live="polite">
        <h3 className="text-sm font-semibold text-ink mb-2 first-letter:uppercase">{formatDateLong(selectedDay)}</h3>
        {dayEvents.length ? (
          <div className="space-y-2">
            {dayEvents.map((e) => (
              <EventChip key={e.id} e={e} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-mute">Nenhum evento neste dia.</p>
        )}
      </section>
    </>
  );
}

function WeekView({
  date,
  today,
  byDay,
  soon,
  onOpen,
}: {
  date: string;
  today: string;
  byDay: Map<string, AgendaEvent[]>;
  soon: (d: string) => boolean;
  onOpen: (e: AgendaEvent) => void;
}) {
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {weekDays(date).map((d, i) => {
        const list = byDay.get(d) ?? [];
        const isToday = d === today;
        return (
          <Card key={d} className={cn("p-2.5 md:min-h-64", isToday && "border-jk/40", soon(d) && "bg-ok-bg/40")}>
            <p className="flex items-center gap-2 mb-2">
              <span className="text-xs uppercase tracking-[.06em] text-ink-mute">{WEEKDAY_SHORT[i]}</span>
              <span
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full text-sm tabular",
                  isToday ? "bg-jk text-paper font-semibold" : "text-ink",
                )}
              >
                {Number(d.slice(8))}
              </span>
            </p>
            <div className="space-y-1.5">
              {list.length ? (
                list.map((e) => <EventChip key={e.id} e={e} onOpen={onOpen} />)
              ) : (
                <p className="text-xs text-ink-mute/80 md:hidden">Livre</p>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function ListView({
  events,
  today,
  soon,
  onOpen,
}: {
  events: AgendaEvent[];
  today: string;
  soon: (d: string) => boolean;
  onOpen: (e: AgendaEvent) => void;
}) {
  if (!events.length) {
    return (
      <Card>
        <EmptyState title="Agenda livre">Nenhum evento nos próximos seis meses com esses filtros.</EmptyState>
      </Card>
    );
  }
  const months = new Map<string, AgendaEvent[]>();
  for (const e of events) months.set(e.event_date.slice(0, 7), [...(months.get(e.event_date.slice(0, 7)) ?? []), e]);

  return (
    <div className="space-y-6">
      {[...months.entries()].map(([m, list]) => (
        <section key={m}>
          <h3 className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep mb-2">{monthLabel(`${m}-01`)}</h3>
          <Card className="divide-y divide-line">
            {list.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onOpen(e)}
                className={cn(
                  "w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-paper/60 transition-colors",
                  e.event_date < today && "opacity-60",
                )}
              >
                <span
                  className={cn(
                    "flex flex-col items-center justify-center w-12 h-12 shrink-0 rounded-[8px]",
                    e.event_date === today || soon(e.event_date) ? "bg-jk text-paper" : "bg-paper-2 text-jk",
                  )}
                >
                  <span className="text-lg leading-none font-semibold tabular">{Number(e.event_date.slice(8))}</span>
                  <span className="text-[10px] uppercase">{WEEKDAY_SHORT[new Date(`${e.event_date}T12:00:00Z`).getUTCDay()]}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs text-ink-mute">
                    <span className="size-2 rounded-full" style={{ background: EVENT_TYPE_COLOR[e.type] }} aria-hidden="true" />
                    {EVENT_TYPE_LABEL[e.type]}
                    {e.start_time ? <span className="tabular">· {formatTime(e.start_time)}</span> : null}
                  </span>
                  <span className="block font-display text-[19px] leading-snug text-ink truncate">{e.title}</span>
                  {e.venue_name ? <span className="block text-sm text-ink-mute truncate">{e.venue_name}</span> : null}
                </span>
                <span className="hidden sm:block">
                  <EventStatusBadge status={e.status} />
                </span>
              </button>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

function EventDrawer({ event, onClose }: { event: AgendaEvent | null; onClose: () => void }) {
  return (
    <Drawer
      open={Boolean(event)}
      onClose={onClose}
      title={event?.title ?? ""}
      description={event ? EVENT_TYPE_LABEL[event.type] : undefined}
      footer={
        event?.is_mine ? (
          <>
            <a href={`/api/agenda/${event.id}`} className={buttonClass("secondary")}>
              <Icon icon={CalendarPlus} size={18} /> Google Agenda (.ics)
            </a>
            <ButtonLink href={`/eventos/${event.id}`}>Abrir evento</ButtonLink>
          </>
        ) : null
      }
    >
      {event ? (
        <div className="space-y-4">
          <EventStatusBadge status={event.status} />
          <p className="flex items-start gap-2.5">
            <Icon icon={CalendarDays} className="text-forest mt-0.5 shrink-0" />
            <span className="first-letter:uppercase">{formatDateLong(event.event_date)}</span>
          </p>
          {event.start_time ? (
            <p className="flex items-center gap-2.5">
              <Icon icon={Clock} className="text-forest" />
              <span className="tabular">
                {formatTime(event.start_time)}
                {event.end_time ? ` às ${formatTime(event.end_time)}` : ""}
              </span>
            </p>
          ) : null}
          {event.venue_name ? (
            <p className="flex items-center gap-2.5">
              <Icon icon={MapPin} className="text-forest" />
              {event.venue_name}
            </p>
          ) : null}
          {!event.is_mine ? (
            <p className="flex items-start gap-2.5 rounded-[10px] bg-paper p-3 text-sm text-ink-mute">
              <Icon icon={Lock} size={18} className="mt-0.5 shrink-0" />
              Você não está escalada neste evento. Os detalhes ficam com a equipe do dia.
            </p>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}
