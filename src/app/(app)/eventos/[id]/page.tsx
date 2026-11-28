import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Baby, CalendarClock, Hourglass, Mail, MapPin, Phone, Shirt, UserCheck, Users } from "lucide-react";
import { FlashToast } from "@/components/flash-toast";
import { Card, CardHeader, RsvpBar, StatCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { StaffCard } from "@/features/eventos/staff-card";
import { StatusSelect } from "@/features/eventos/status-select";
import {
  getContractValue,
  getEvent,
  getEventHosts,
  getEventStaff,
  getRsvpCounts,
  getTeamProfiles,
} from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/dates";
import { HOST_ROLE_LABEL, SERVICE_LABEL } from "@/lib/labels";
import { formatPhoneBR, whatsappLink } from "@/lib/phone";

export async function generateMetadata({ params }: PageProps<"/eventos/[id]">): Promise<Metadata> {
  const event = await getEvent((await params).id);
  return { title: event?.title ?? "Evento" };
}

function Row({ icon, label, children }: { icon: Parameters<typeof Icon>[0]["icon"]; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-2.5">
      <Icon icon={icon} className="mt-0.5 text-forest shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-ink-mute">{label}</p>
        <div className="text-ink-soft">{children}</div>
      </div>
    </div>
  );
}

export default async function ResumoPage({ params }: PageProps<"/eventos/[id]">) {
  const { id } = await params;
  const profile = await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const isAdmin = profile.role === "admin";

  const [hosts, staff, team, counts, value] = await Promise.all([
    getEventHosts(id),
    getEventStaff(id),
    isAdmin ? getTeamProfiles() : Promise.resolve([]),
    getRsvpCounts([id]),
    isAdmin ? getContractValue(id) : Promise.resolve(null),
  ]);
  const c = counts.get(id) ?? { total: 0, confirmed: 0, pending: 0, declined: 0 };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <Suspense>
        <FlashToast messages={{ novo: "Evento criado", salvo: "Alterações salvas" }} />
      </Suspense>

      <div className="space-y-4 min-w-0">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <StatCard label="Convidados" value={c.total} icon={Users} detail={event.guest_limit ? `limite ${event.guest_limit}` : undefined} />
          <StatCard label="Confirmados" value={c.confirmed} icon={UserCheck} />
          <StatCard label="Pendentes" value={c.pending} icon={Hourglass} />
          <StatCard label="Crianças" value="—" icon={Baby} detail="na Etapa 4" />
        </div>
        {c.total ? (
          <Card className="p-5">
            <RsvpBar confirmed={c.confirmed} pending={c.pending} declined={c.declined} />
          </Card>
        ) : null}

        <Card>
          <CardHeader title="Dados do evento" />
          <div className="px-5 pb-4 grid sm:grid-cols-2 gap-x-6">
            <Row icon={CalendarClock} label="Data e horário">
              {formatDate(event.event_date)}
              {event.start_time ? ` · ${formatTime(event.start_time)}` : ""}
              {event.end_time ? ` às ${formatTime(event.end_time)}` : ""}
            </Row>
            <Row icon={MapPin} label="Local">
              {event.venue_name ?? "A definir"}
              {event.venue_address ? <span className="block text-sm text-ink-mute">{event.venue_address}</span> : null}
              {event.venue_map_url ? (
                <a href={event.venue_map_url} target="_blank" rel="noopener noreferrer" className="text-sm text-forest-deep underline-offset-4 hover:underline">
                  Abrir no mapa
                </a>
              ) : null}
            </Row>
            <Row icon={Shirt} label="Traje">
              {event.dress_code ?? "—"}
            </Row>
            <Row icon={Hourglass} label="Prazo para confirmar presença">
              {event.rsvp_deadline ? formatDate(event.rsvp_deadline) : "—"}
            </Row>
            <Row icon={Users} label="Serviço contratado">
              {event.service ? SERVICE_LABEL[event.service] : "Ainda não definido"}
            </Row>
            {isAdmin ? (
              <Row icon={Users} label="Valor do contrato (só você vê)">
                <span className="tabular">
                  {value != null ? value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"}
                </span>
              </Row>
            ) : null}
          </div>
          {event.internal_notes ? (
            <div className="mx-5 mb-5 rounded-[10px] bg-paper p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-[.06em] text-ink-mute mb-1">Observações internas</p>
              <p className="whitespace-pre-line">{event.internal_notes}</p>
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader title="Anfitriões" />
          {hosts.length ? (
            <ul className="px-5 pb-3 divide-y divide-line">
              {hosts.map((h) => (
                <li key={h.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-ink">{h.name}</p>
                    <p className="text-sm text-ink-mute">{HOST_ROLE_LABEL[h.role]}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {h.phone ? (
                      <a href={whatsappLink(h.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-forest-deep hover:underline underline-offset-4 min-h-9">
                        <Icon icon={Phone} size={16} /> {formatPhoneBR(h.phone)}
                      </a>
                    ) : null}
                    {h.email ? (
                      <a href={`mailto:${h.email}`} className="inline-flex items-center gap-1.5 text-forest-deep hover:underline underline-offset-4 min-h-9">
                        <Icon icon={Mail} size={16} /> {h.email}
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-ink-mute">Nenhum anfitrião cadastrado. Use “Editar” para incluir.</p>
          )}
        </Card>
      </div>

      <aside className="space-y-4">
        {isAdmin ? (
          <Card className="p-5">
            <StatusSelect eventId={event.id} status={event.status} />
            <p className="text-xs text-ink-mute mt-2">
              O link do anfitrião e o planejamento a partir do modelo chegam nas próximas etapas.
            </p>
          </Card>
        ) : null}
        <StaffCard eventId={event.id} staff={staff} team={team} canEdit={isAdmin} />
      </aside>
    </div>
  );
}
