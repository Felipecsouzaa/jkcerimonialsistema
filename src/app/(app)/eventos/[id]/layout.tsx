/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Pencil } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { EventStatusBadge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { TabNav } from "@/components/ui/tabs";
import { CoverPicker } from "@/features/eventos/cover-picker";
import { getEvent } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";
import { daysUntil, formatDateLong, formatTime } from "@/lib/dates";
import { EVENT_TYPE_LABEL } from "@/lib/labels";
import { publicImageUrl } from "@/lib/storage";

/** Cabeçalho do evento (capa, nome, data, status) e as abas. */
export default async function EventLayout({ children, params }: LayoutProps<"/eventos/[id]">) {
  const { id } = await params;
  const profile = await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();

  const isAdmin = profile.role === "admin";
  const cover = publicImageUrl(event.cover_public_path);
  const days = daysUntil(event.event_date);
  const base = `/eventos/${event.id}`;

  // Equipe: planejamento, roteiro, fornecedores e check-in. Admin: tudo.
  const tabs = [
    { href: base, label: "Resumo", team: true },
    { href: `${base}/convidados`, label: "Convidados", team: false },
    { href: `${base}/convite`, label: "Convite", team: false },
    { href: `${base}/planejamento`, label: "Planejamento", team: true },
    { href: `${base}/roteiro`, label: "Roteiro do dia", team: true },
    { href: `${base}/fornecedores`, label: "Fornecedores", team: true },
    { href: `${base}/envio`, label: "Envio", team: false },
    { href: `${base}/site`, label: "Site", team: false },
    { href: `${base}/checkin`, label: "Check-in", team: true },
    { href: `${base}/atividade`, label: "Atividade", team: false },
  ].filter((t) => isAdmin || t.team);

  return (
    <>
      <Link href="/eventos" className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-jk mb-3 -ml-1 min-h-9">
        <Icon icon={ChevronLeft} size={18} /> Eventos
      </Link>

      <header className="mb-5">
        <div className="relative h-36 sm:h-48 md:h-56 overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper-2">
          {cover ? (
            <>
              <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-pine/55 via-pine/10 to-transparent" />
              <div className="absolute right-3 top-3">
                <CoverPicker eventId={event.id} orgId={event.org_id} hasCover />
              </div>
            </>
          ) : (
            <CoverPicker eventId={event.id} orgId={event.org_id} hasCover={false} variant="empty" />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-ink-mute">
              {EVENT_TYPE_LABEL[event.type]} ·{" "}
              <span className="tabular">
                {days === 0 ? "hoje" : days === 1 ? "amanhã" : days > 0 ? `faltam ${days} dias` : `há ${-days} dias`}
              </span>
            </p>
            <h1 className="font-display text-[34px] md:text-[42px] leading-[1.1] font-medium text-ink">{event.title}</h1>
            <p className="mt-1 text-ink-soft first-letter:uppercase">
              {formatDateLong(event.event_date)}
              {event.start_time ? ` · ${formatTime(event.start_time)}` : ""}
              {event.venue_name ? ` · ${event.venue_name}` : ""}
            </p>
            <div className="mt-2.5">
              <EventStatusBadge status={event.status} />
            </div>
          </div>
          {isAdmin ? (
            <Link href={`${base}/editar`} className={buttonClass("secondary")}>
              <Icon icon={Pencil} size={18} /> Editar
            </Link>
          ) : null}
        </div>
      </header>

      <TabNav label="Seções do evento" items={tabs.map(({ href, label }) => ({ href, label }))} />
      <div className="pt-6">{children}</div>
    </>
  );
}
