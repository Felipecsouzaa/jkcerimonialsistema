import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Baby, CalendarClock, Hourglass, Mail, MapPin, Phone, Shirt, UserCheck, Users } from "lucide-react";
import { FlashToast } from "@/components/flash-toast";
import { Card, CardHeader, RsvpBar, StatCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { StaffCard } from "@/features/eventos/staff-card";
import { HostLinkCard } from "@/features/anfitriao/host-link-card";
import { RecalcPrompt } from "@/features/planejamento/recalc-prompt";
import { createClient } from "@/lib/supabase/server";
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
import { formatDate, formatTime, isPast } from "@/lib/dates";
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

export default async function ResumoPage({ params, searchParams }: PageProps<"/eventos/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const recalc = Number(typeof sp.recalcular === "string" ? sp.recalcular : 0);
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

  // Para oferecer o planejamento ao marcar "contratado".
  const supabase = await createClient();
  const [{ count: taskCount }, { count: kids }, { data: tpls }, { data: hostLink }] = await Promise.all([
    supabase.from("event_tasks").select("id", { count: "exact", head: true }).eq("event_id", id),
    supabase.from("guests").select("id", { count: "exact", head: true }).eq("event_id", id).neq("age_range", "adulto"),
    isAdmin
      ? supabase.from("plan_templates").select("id, name, event_type, plan_template_items(count)").eq("active", true)
      : Promise.resolve({ data: [] as never[] }),
    isAdmin
      ? supabase.from("host_links").select("locked_at").eq("event_id", id).eq("active", true).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const templates = (tpls ?? [])
    .map((t) => ({
      id: t.id as string,
      name: t.name as string,
      mine: t.event_type === event.type,
      items: (t.plan_template_items as Array<{ count: number }> | null)?.[0]?.count ?? 0,
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine))
    .map(({ id: tid, name, items }) => ({ id: tid, name, items }));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <Suspense>
        <FlashToast messages={{ novo: "Evento criado", salvo: "Alterações salvas" }} />
      </Suspense>
      {recalc > 0 && isAdmin ? <RecalcPrompt eventId={id} openTasks={recalc} /> : null}

      <div className="space-y-4 min-w-0">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <StatCard label="Convidados" value={c.total} icon={Users} detail={event.guest_limit ? `limite ${event.guest_limit}` : undefined} />
          <StatCard label="Confirmados" value={c.confirmed} icon={UserCheck} />
          <StatCard label="Pendentes" value={c.pending} icon={Hourglass} />
          <StatCard label="Crianças" value={kids ?? 0} icon={Baby} />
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
            <StatusSelect eventId={event.id} status={event.status} hasPlan={(taskCount ?? 0) > 0} templates={templates} />
            <p className="text-xs text-ink-mute mt-2">
              Ao marcar “Contratado”, o sistema oferece criar o planejamento pelo modelo.
            </p>
          </Card>
        ) : null}
        {isAdmin ? (
          <HostLinkCard
            eventId={event.id}
            eventTitle={event.title}
            hosts={hosts.map((h) => ({ name: h.name, phone: h.phone }))}
            hasLink={Boolean(hostLink)}
            lockedAt={(hostLink?.locked_at as string | null) ?? null}
            locked={isPast(hostLink?.locked_at as string | null)}
          />
        ) : null}
        <StaffCard eventId={event.id} staff={staff} team={team} canEdit={isAdmin} />
      </aside>
    </div>
  );
}
