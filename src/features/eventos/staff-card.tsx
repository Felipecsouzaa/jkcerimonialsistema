"use client";

import { useState, useTransition } from "react";
import { UserPlus, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Avatar, Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { formatPhoneBR } from "@/lib/phone";
import type { EventStaffRow, ProfileRow } from "@/types/db";
import { addStaff, removeStaff } from "./actions";

/** Equipe escalada no evento. A admin escala e remove; a equipe só vê. */
export function StaffCard({
  eventId,
  staff,
  team,
  canEdit,
}: {
  eventId: string;
  staff: EventStaffRow[];
  team: ProfileRow[];
  canEdit: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [profileId, setProfileId] = useState("");
  const [role, setRole] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();

  const available = team.filter((p) => !staff.some((s) => s.profile_id === p.id));

  return (
    <Card>
      <CardHeader
        title="Equipe no dia"
        description={staff.length ? `${staff.length} pessoa${staff.length > 1 ? "s" : ""} escalada${staff.length > 1 ? "s" : ""}` : "Ninguém escalado ainda"}
      />
      <ul className="px-5 divide-y divide-line">
        {staff.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <Avatar name={s.profiles?.full_name ?? "?"} size={34} />
            <div className="min-w-0 flex-1">
              <p className="text-ink truncate">{s.profiles?.full_name}</p>
              <p className="text-sm text-ink-mute truncate">
                {[s.day_role, formatPhoneBR(s.profiles?.phone)].filter(Boolean).join(" · ") || "Sem função definida"}
              </p>
            </div>
            {canEdit ? (
              <IconButton
                label={`Remover ${s.profiles?.full_name ?? ""} da escala`}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await removeStaff(eventId, s.id);
                    toast(r.error ? { title: r.error, tone: "error" } : { title: "Removido da escala" });
                  })
                }
              >
                <Icon icon={X} size={18} />
              </IconButton>
            ) : null}
          </li>
        ))}
      </ul>

      {canEdit ? (
        <div className="px-5 pb-5 pt-2">
          {adding ? (
            <form
              className="grid gap-3 rounded-[10px] border border-line p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!profileId) return;
                start(async () => {
                  const r = await addStaff(eventId, profileId, role);
                  if (r.error) toast({ title: r.error, tone: "error" });
                  else {
                    toast({ title: "Pessoa escalada" });
                    setAdding(false);
                    setProfileId("");
                    setRole("");
                  }
                });
              }}
            >
              <Field label="Pessoa" htmlFor="staff-profile">
                <Select id="staff-profile" value={profileId} onChange={(e) => setProfileId(e.target.value)} required>
                  <option value="">Escolha…</option>
                  {available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                      {p.role === "admin" ? " (admin)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Função no dia" htmlFor="staff-role" optional>
                <Input id="staff-role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Recepção, cortejo…" />
              </Field>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="secondary" onClick={() => setAdding(false)}>
                  Cancelar
                </Button>
                <Button type="submit" loading={pending} disabled={!profileId}>
                  Escalar
                </Button>
              </div>
            </form>
          ) : available.length ? (
            <Button variant="secondary" onClick={() => setAdding(true)}>
              <Icon icon={UserPlus} size={18} /> Escalar pessoa
            </Button>
          ) : (
            <p className="text-sm text-ink-mute">
              Todas as pessoas da equipe já estão escaladas. Para incluir alguém novo, convide em Equipe.
            </p>
          )}
        </div>
      ) : null}
    </Card>
  );
}
