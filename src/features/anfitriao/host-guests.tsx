"use client";

import { useMemo, useState } from "react";
import { Lock, Pencil, Plus, Search } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { GroupEditor } from "@/features/convidados/group-editor";
import { PasteListButton, SpreadsheetButton } from "@/features/convidados/importers";
import { nameKey } from "@/features/convidados/parse";
import { AGE_LABEL, guestStats, type GroupView } from "@/features/convidados/types";
import { formatPhoneBR } from "@/lib/phone";
import { hostDeleteGroup, hostImportGroups, hostSaveGroup } from "./host-actions";

/** Lista de convidados do anfitrião: adicionar, colar, importar, editar e acompanhar. */
export function HostGuests({
  token,
  groups,
  locked,
  guestLimit,
}: {
  token: string;
  groups: GroupView[];
  locked: boolean;
  guestLimit: number | null;
}) {
  const [editing, setEditing] = useState<GroupView | "novo" | null>(null);
  const [q, setQ] = useState("");
  const s = guestStats(groups);
  const existing = useMemo(() => groups.flatMap((g) => g.people.map((p) => ({ name: p.name, phone: p.phone }))), [groups]);
  const shown = useMemo(() => {
    const k = nameKey(q);
    if (!k) return groups;
    return groups.filter((g) => nameKey(g.name).includes(k) || g.people.some((p) => nameKey(p.name).includes(k)));
  }, [groups, q]);

  return (
    <>
      <div className="flex items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-[32px] leading-tight text-ink">Convidados</h1>
          <p className="text-ink-mute tabular">
            {s.people} pessoa{s.people === 1 ? "" : "s"} em {s.groups} convite{s.groups === 1 ? "" : "s"}
            {guestLimit ? ` · até ${guestLimit}` : ""}
          </p>
        </div>
      </div>

      {locked ? (
        <p className="mb-4 flex items-center gap-2 rounded-[var(--radius-card)] bg-pending-bg px-4 py-3 text-sm text-pending-text">
          <Icon icon={Lock} size={16} /> A lista foi fechada pela JK. Para incluir ou tirar alguém, fale com a Jaciara.
        </p>
      ) : (
        <div className="mb-4 grid gap-2 sm:flex">
          <Button size="lg" className="w-full sm:w-auto" onClick={() => setEditing("novo")}>
            <Icon icon={Plus} size={20} /> Adicionar convite
          </Button>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <PasteListButton save={hostImportGroups.bind(null, token)} existing={existing} />
            <SpreadsheetButton save={hostImportGroups.bind(null, token)} existing={existing} />
          </div>
        </div>
      )}
      {guestLimit && s.people > guestLimit ? (
        <p role="alert" className="mb-4 rounded-[var(--radius-card)] bg-declined-bg px-4 py-3 text-sm text-declined-text">
          A lista passou do combinado: {s.people} pessoas para {guestLimit} lugares. Fale com a JK.
        </p>
      ) : null}

      {groups.length > 6 ? (
        <label className="relative block mb-3">
          <span className="sr-only">Buscar convidado</span>
          <Icon icon={Search} size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo nome" className="pl-10" />
        </label>
      ) : null}

      {!groups.length ? (
        <Card>
          <EmptyState title="Sua lista começa aqui">
            Cada convite pode ser de uma pessoa ou de uma família inteira. Você também pode colar a lista que já tem no celular.
          </EmptyState>
        </Card>
      ) : (
        <ul className="space-y-2">
          {shown.map((g) => {
            const phone = g.contact_phone ?? g.people.find((p) => p.phone)?.phone;
            return (
              <li key={g.id}>
                <Card>
                  <div className="flex items-start gap-2 px-4 pt-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">{g.name}</p>
                      <p className="text-sm text-ink-mute tabular">
                        {g.people.length} pessoa{g.people.length > 1 ? "s" : ""}
                        {phone ? ` · ${formatPhoneBR(phone).replace(" ", " ")}` : ""}
                      </p>
                    </div>
                    {!phone ? <Badge tone="pending">sem telefone</Badge> : null}
                    {!locked ? (
                      <button
                        type="button"
                        onClick={() => setEditing(g)}
                        aria-label={`Editar ${g.name}`}
                        className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center rounded-[8px] text-ink-soft hover:bg-paper-2"
                      >
                        <Icon icon={Pencil} size={18} />
                      </button>
                    ) : null}
                  </div>
                  <ul className="mt-2 border-t border-line divide-y divide-line">
                    {g.people.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 px-4 py-2">
                        <span className="flex-1 min-w-0">
                          <span className="block text-[14.5px] text-ink truncate">{p.name}</span>
                          {p.age_range !== "adulto" ? <span className="text-xs text-ink-mute">{AGE_LABEL[p.age_range]}</span> : null}
                        </span>
                        <StatusBadge kind="rsvp" status={p.rsvp_status} />
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <GroupEditor
        simple
        actions={{
          save: (input, groupId) => hostSaveGroup(token, input, groupId),
          remove: (groupId) => hostDeleteGroup(token, groupId),
        }}
        group={editing === "novo" ? null : editing}
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
      />
    </>
  );
}
