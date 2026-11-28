"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Baby, Download, FileText, Hourglass, MessageSquareText, Pencil, PhoneOff, Plus, Search, UserCheck, Users } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, EmptyState, RsvpBar, StatCard } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatPhoneBR } from "@/lib/phone";
import { createGroup, deleteGroup, importGroups, setGuestRsvp, updateGroup } from "./actions";
import { GroupEditor } from "./group-editor";
import { PasteListButton, SpreadsheetButton } from "./importers";
import { nameKey } from "./parse";
import { AGE_LABEL, SIDE_LABEL, guestStats, type GroupView, type GuestView } from "./types";

type Filters = { q: string; rsvp: string; side: string; age: string; envio: string };

export function GuestsView({ eventId, groups, guestLimit }: { eventId: string; groups: GroupView[]; guestLimit: number | null }) {
  const [f, setF] = useState<Filters>({ q: "", rsvp: "", side: "", age: "", envio: "" });
  const [editing, setEditing] = useState<GroupView | "novo" | null>(null);
  const s = guestStats(groups);
  const existing = useMemo(() => groups.flatMap((g) => g.people.map((p) => ({ name: p.name, phone: p.phone }))), [groups]);

  const shown = useMemo(() => {
    const q = nameKey(f.q);
    return groups
      .map((g) => {
        const groupHit = !q || nameKey(g.name).includes(q);
        const people = g.people.filter(
          (p) =>
            (groupHit || nameKey(p.name).includes(q)) &&
            (!f.rsvp || p.rsvp_status === f.rsvp) &&
            (!f.age || p.age_range === f.age) &&
            (!f.side || (p.side ?? g.side) === f.side),
        );
        return { ...g, shownPeople: people };
      })
      .filter((g) => g.shownPeople.length && (!f.envio || g.send_status === f.envio));
  }, [groups, f]);
  const filtering = Object.values(f).some(Boolean);
  const over = guestLimit && s.people > guestLimit;

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        <StatCard label="Pessoas" value={s.people} icon={Users} detail={`${s.groups} convites${guestLimit ? ` · limite ${guestLimit}` : ""}`} />
        <StatCard label="Confirmados" value={s.confirmed} icon={UserCheck} />
        <StatCard label="Pendentes" value={s.pending} icon={Hourglass} detail={s.declined ? `${s.declined} recusaram` : undefined} />
        <StatCard label="Crianças" value={s.children} icon={Baby} detail={s.children ? `${s.babies} de 0 a 5 anos` : undefined} />
      </div>
      {s.people ? (
        <Card className="p-4 mb-3">
          <RsvpBar confirmed={s.confirmed} pending={s.pending} declined={s.declined} />
        </Card>
      ) : null}
      {over ? (
        <p role="alert" className="mb-3 flex items-center gap-2 rounded-[var(--radius-card)] border border-declined/30 bg-declined-bg px-4 py-3 text-declined-text text-sm font-medium">
          <Icon icon={AlertTriangle} /> A lista passou do limite do evento: {s.people} pessoas para {guestLimit} lugares.
        </p>
      ) : null}
      {s.noPhone ? (
        <p className="mb-3 flex items-center gap-2 rounded-[var(--radius-card)] border border-pending/30 bg-pending-bg px-4 py-3 text-pending-text text-sm">
          <Icon icon={PhoneOff} /> {s.noPhone} convite{s.noPhone > 1 ? "s" : ""} sem telefone: corrija antes de enviar pelo WhatsApp.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2 mb-4">
        <Button onClick={() => setEditing("novo")}>
          <Icon icon={Plus} size={18} /> Novo convite
        </Button>
        <PasteListButton save={importGroups.bind(null, eventId)} existing={existing} />
        <SpreadsheetButton save={importGroups.bind(null, eventId)} existing={existing} />
        <span className="hidden sm:block flex-1" />
        <a href={`/api/eventos/${eventId}/convidados.csv`} className={buttonClass("ghost")}>
          <Icon icon={Download} size={18} /> CSV
        </a>
        <a href={`/imprimir/convidados/${eventId}`} target="_blank" className={buttonClass("ghost")}>
          <Icon icon={FileText} size={18} /> Lista de presença (PDF)
        </a>
      </div>

      {groups.length ? (
        <div className="grid gap-2 grid-cols-2 lg:grid-cols-[1fr_170px_150px_150px_160px] mb-4" role="search">
          <label className="relative col-span-2 lg:col-span-1">
            <span className="sr-only">Buscar por nome</span>
            <Icon icon={Search} size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
            <Input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Buscar por nome" className="pl-10" />
          </label>
          <Select aria-label="Presença" value={f.rsvp} onChange={(e) => setF({ ...f, rsvp: e.target.value })}>
            <option value="">Toda presença</option>
            <option value="confirmado">Confirmados</option>
            <option value="pendente">Pendentes</option>
            <option value="recusado">Recusaram</option>
          </Select>
          <Select aria-label="Lado" value={f.side} onChange={(e) => setF({ ...f, side: e.target.value })}>
            <option value="">Todos os lados</option>
            {Object.entries(SIDE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select aria-label="Faixa etária" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })}>
            <option value="">Todas as idades</option>
            {Object.entries(AGE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select aria-label="Envio" value={f.envio} onChange={(e) => setF({ ...f, envio: e.target.value })}>
            <option value="">Todo envio</option>
            <option value="nao_enviado">Não enviados</option>
            <option value="enviado">Enviados</option>
            <option value="visualizado">Visualizados</option>
          </Select>
        </div>
      ) : null}

      {!groups.length ? (
        <Card>
          <EmptyState title="Nenhum convidado ainda">
            Comece por “Novo convite”, cole uma lista ou importe a planilha dos anfitriões. Na Etapa 5, eles mesmos cadastram pelo link.
          </EmptyState>
        </Card>
      ) : !shown.length ? (
        <Card>
          <EmptyState title="Ninguém com esses filtros">Tente outro nome ou limpe os filtros.</EmptyState>
        </Card>
      ) : (
        <>
          {filtering ? (
            <p className="text-sm text-ink-mute mb-2 tabular">
              {shown.reduce((n, g) => n + g.shownPeople.length, 0)} pessoas em {shown.length} convites
            </p>
          ) : null}
          <ul className="grid gap-3 lg:grid-cols-2">
            {shown.map((g) => (
              <GroupCard key={g.id} eventId={eventId} group={g} people={g.shownPeople} onEdit={() => setEditing(g)} />
            ))}
          </ul>
        </>
      )}

      <GroupEditor
        actions={{
          save: (input, groupId) => (groupId ? updateGroup(eventId, groupId, input) : createGroup(eventId, input)),
          remove: (groupId) => deleteGroup(eventId, groupId),
        }}
        group={editing === "novo" ? null : editing}
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function GroupCard({ eventId, group, people, onEdit }: { eventId: string; group: GroupView; people: GuestView[]; onEdit: () => void }) {
  const phone = group.contact_phone ?? group.people.find((p) => p.phone)?.phone ?? null;
  const confirmed = group.people.filter((p) => p.rsvp_status === "confirmado").length;
  return (
    <li>
      <Card className="h-full">
        <div className="flex items-start gap-3 px-4 pt-3.5 pb-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink truncate">{group.name}</p>
            <p className="text-sm text-ink-mute tabular">
              {[
                `${group.people.length}/${group.max_seats} lugar${group.max_seats > 1 ? "es" : ""}`,
                group.side ? SIDE_LABEL[group.side] : "",
                phone ? formatPhoneBR(phone).replace(" ", " ") : "", // telefone não quebra de linha
                confirmed ? `${confirmed} confirmado${confirmed > 1 ? "s" : ""}` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              {!phone ? <span className="text-pending-text"> · sem telefone</span> : null}
            </p>
          </div>
          <StatusBadge kind="envio" status={group.send_status} />
          <button type="button" onClick={onEdit} aria-label={`Editar ${group.name}`} className="-mr-2 -mt-1 inline-flex size-10 items-center justify-center rounded-[8px] text-ink-soft hover:bg-paper-2">
            <Icon icon={Pencil} size={18} />
          </button>
        </div>
        <ul className="border-t border-line divide-y divide-line">
          {people.map((p) => (
            <GuestRow key={p.id} eventId={eventId} guest={p} />
          ))}
        </ul>
      </Card>
    </li>
  );
}

function GuestRow({ eventId, guest: p }: { eventId: string; guest: GuestView }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <li className="flex items-center gap-2 px-4 py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] text-ink truncate">
          {p.name}
          {p.notes ? (
            <span title={p.notes} className="ml-1.5 inline-flex align-middle text-pending">
              <Icon icon={MessageSquareText} size={15} aria-label={`Observação: ${p.notes}`} />
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap gap-1 mt-0.5">
          {p.age_range !== "adulto" ? <Badge tone="neutral">{AGE_LABEL[p.age_range]}</Badge> : null}
          {p.notes ? <span className="text-xs text-ink-mute truncate max-w-[220px]">{p.notes}</span> : null}
        </span>
      </span>
      <label className="sr-only" htmlFor={`rsvp-${p.id}`}>
        Presença de {p.name}
      </label>
      <select
        id={`rsvp-${p.id}`}
        value={p.rsvp_status}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            const r = await setGuestRsvp(eventId, p.id, e.target.value as GuestView["rsvp_status"]);
            if (r.error) toast({ title: r.error, tone: "error" });
          })
        }
        className={cn(
          "min-h-9 rounded-full border px-2.5 text-[12.5px] font-medium cursor-pointer appearance-none text-center",
          p.rsvp_status === "confirmado" && "bg-ok-bg text-forest-deep border-ok/25",
          p.rsvp_status === "pendente" && "bg-pending-bg text-pending-text border-pending/30",
          p.rsvp_status === "recusado" && "bg-declined-bg text-declined-text border-declined/30",
        )}
      >
        <option value="pendente">Pendente</option>
        <option value="confirmado">Confirmado</option>
        <option value="recusado">Recusado</option>
      </select>
    </li>
  );
}
