import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus, Search } from "lucide-react";
import { FlashToast } from "@/components/flash-toast";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { EventCard } from "@/features/eventos/event-card";
import { getRsvpCounts } from "@/features/eventos/queries";
import { requireProfile } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from "@/lib/labels";
import { publicImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { EventRow } from "@/types/db";

export const metadata: Metadata = { title: "Eventos" };

const PERIODS = { proximos: "Próximos", passados: "Já realizados", todos: "Todos" } as const;

export default async function EventosPage({ searchParams }: PageProps<"/eventos">) {
  const profile = await requireProfile(["admin", "equipe"]);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const periodo = (one("periodo") || "proximos") as keyof typeof PERIODS;
  const tipo = one("tipo");
  const status = one("status");
  const busca = one("q").trim();

  const supabase = await createClient();
  let query = supabase
    .from("events")
    .select("id, type, title, status, event_date, start_time, venue_name, cover_thumb_path");
  const today = todayISO();
  if (periodo === "proximos") query = query.gte("event_date", today).order("event_date", { ascending: true });
  else if (periodo === "passados") query = query.lt("event_date", today).order("event_date", { ascending: false });
  else query = query.order("event_date", { ascending: false });
  if (tipo in EVENT_TYPE_LABEL) query = query.eq("type", tipo);
  if (status in EVENT_STATUS_LABEL) query = query.eq("status", status);
  if (busca) query = query.ilike("title", `%${busca.replace(/[%_]/g, "")}%`);

  const { data } = await query.limit(200);
  const events = (data ?? []) as Array<Pick<EventRow, "id" | "type" | "title" | "status" | "event_date" | "start_time" | "venue_name" | "cover_thumb_path">>;
  const counts = await getRsvpCounts(events.map((e) => e.id));
  const filtered = Boolean(tipo || status || busca || periodo !== "proximos");

  return (
    <>
      <Suspense>
        <FlashToast messages={{ excluido: "Evento excluído" }} />
      </Suspense>
      <PageHeader
        title="Eventos"
        description={profile.role === "equipe" ? "Os eventos em que você está escalada." : undefined}
        actions={
          profile.role === "admin" ? (
            <ButtonLink href="/eventos/novo" className="hidden md:inline-flex">
              <Icon icon={Plus} /> Novo evento
            </ButtonLink>
          ) : null
        }
      />

      <form className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_180px_180px_200px_auto]" role="search">
        <label className="relative">
          <span className="sr-only">Buscar pelo nome</span>
          <Icon icon={Search} size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
          <Input name="q" defaultValue={busca} placeholder="Buscar pelo nome" className="pl-10" />
        </label>
        <Select name="periodo" defaultValue={periodo} aria-label="Período">
          {Object.entries(PERIODS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select name="tipo" defaultValue={tipo} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          {Object.entries(EVENT_TYPE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status} aria-label="Status">
          <option value="">Todos os status</option>
          {Object.entries(EVENT_STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <button type="submit" className={buttonClass("secondary")}>
          Filtrar
        </button>
      </form>

      {events.length === 0 ? (
        <Card>
          <EmptyState
            title={filtered ? "Nenhum evento encontrado" : "Nenhum evento à frente"}
            action={
              profile.role === "admin" && !filtered ? <ButtonLink href="/eventos/novo">Cadastrar evento</ButtonLink> : null
            }
          >
            {filtered ? "Tente outro filtro ou limpe a busca." : "Os eventos cadastrados aparecem aqui."}
          </EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((e) => (
            <li key={e.id}>
              <EventCard
                href={`/eventos/${e.id}`}
                event={{ ...e, thumb: publicImageUrl(e.cover_thumb_path) }}
                counts={counts.get(e.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
