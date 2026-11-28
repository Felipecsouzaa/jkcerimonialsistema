/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import { EventStatusBadge } from "@/components/ui/badge";
import { Card, RsvpBar } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { daysUntil, formatTime } from "@/lib/dates";
import { EVENT_TYPE_COLOR, EVENT_TYPE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";
import type { EventStatus, EventType, RsvpCounts } from "@/types/db";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export type EventCardData = {
  id: string;
  type: EventType;
  title: string;
  status: EventStatus;
  event_date: string;
  start_time: string | null;
  venue_name: string | null;
  thumb?: string | null;
};

/** Card de evento: data em destaque, tipo, status e barra de confirmações. */
export function EventCard({
  event,
  counts,
  href,
}: {
  event: EventCardData;
  counts?: RsvpCounts;
  href?: string;
}) {
  const [, m, d] = event.event_date.split("-");
  const days = daysUntil(event.event_date);
  const soon = days >= 0 && days <= 7;
  const when =
    days === 0 ? "hoje" : days === 1 ? "amanhã" : days > 1 ? `em ${days} dias` : days === -1 ? "ontem" : `há ${-days} dias`;

  const body = (
    <Card
      className={cn(
        "relative flex gap-4 p-4 h-full overflow-hidden transition-colors duration-150",
        href && "hover:border-jk/25",
      )}
    >
      <span aria-hidden="true" className="absolute left-0 inset-y-0 w-1" style={{ background: EVENT_TYPE_COLOR[event.type] }} />
      <div
        className={cn(
          "flex flex-col items-center justify-center w-16 h-16 shrink-0 rounded-[10px]",
          soon ? "bg-jk text-paper" : "bg-paper-2 text-jk",
        )}
      >
        <span className="text-[22px] leading-none font-semibold tabular">{d}</span>
        <span className="text-xs uppercase tracking-wide">{MONTHS[Number(m) - 1]}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-mute">
          {EVENT_TYPE_LABEL[event.type]} · <span className="tabular">{when}</span>
        </p>
        <p className="font-display text-[21px] leading-snug text-ink truncate">{event.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-mute">
          {event.start_time ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon={Clock} size={15} />
              {formatTime(event.start_time)}
            </span>
          ) : null}
          {event.venue_name ? (
            <span className="inline-flex items-center gap-1 min-w-0">
              <Icon icon={MapPin} size={15} />
              <span className="truncate">{event.venue_name}</span>
            </span>
          ) : null}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <EventStatusBadge status={event.status} />
        </div>
        {counts && counts.total > 0 ? (
          <div className="mt-3">
            <RsvpBar confirmed={counts.confirmed} pending={counts.pending} declined={counts.declined} />
          </div>
        ) : null}
      </div>
      {event.thumb ? (
        <img src={event.thumb} alt="" className="hidden sm:block size-16 rounded-[10px] object-cover shrink-0" />
      ) : null}
    </Card>
  );

  return href ? (
    <Link href={href} className="block h-full rounded-[var(--radius-card)]">
      {body}
    </Link>
  ) : (
    body
  );
}
