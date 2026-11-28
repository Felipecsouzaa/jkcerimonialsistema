"use client";

import { useActionState, useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PhoneInput } from "@/components/ui/phone-input";
import { useToast } from "@/components/ui/toast";
import { formatPhoneBR } from "@/lib/phone";
import type { ProfileRow } from "@/types/db";
import { inviteMember, setMemberActive } from "./actions";

const ROLE_LABEL = { admin: "Administradora", equipe: "Equipe", parceiro: "Parceiro de sites" } as const;

export function InviteButton() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(inviteMember, {});
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon icon={UserPlus} /> Convidar
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Convidar pessoa" description="Ela recebe um e-mail para criar a senha.">
        <form action={action} className="space-y-4" id="convite-form">
          {state.error ? (
            <p role="alert" className="rounded-[var(--radius-btn)] bg-declined-bg text-declined-text text-sm px-3.5 py-2.5">
              {state.error}
            </p>
          ) : null}
          {state.ok ? (
            <p role="status" className="rounded-[var(--radius-btn)] bg-ok-bg text-forest-deep text-sm px-3.5 py-2.5">
              {state.ok}
            </p>
          ) : null}
          <Field label="Nome" htmlFor="inv-nome">
            <Input id="inv-nome" name="full_name" required />
          </Field>
          <Field label="E-mail" htmlFor="inv-email">
            <Input id="inv-email" name="email" type="email" inputMode="email" required />
          </Field>
          <Field label="WhatsApp" htmlFor="inv-tel" optional>
            <PhoneInput id="inv-tel" name="phone" />
          </Field>
          <Field
            label="Papel"
            htmlFor="inv-papel"
            hint="Equipe: vê a agenda e os eventos em que for escalada, sem valores. Parceiro: só a aba Site dos eventos dele."
          >
            <Select id="inv-papel" name="role" defaultValue="equipe">
              <option value="equipe">Equipe</option>
              <option value="parceiro">Parceiro de sites</option>
              <option value="admin">Administradora</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Fechar
            </Button>
            <Button type="submit" loading={pending}>
              Enviar convite
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function TeamList({ members, meId }: { members: ProfileRow[]; meId: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Card className="divide-y divide-line">
      {members.map((m) => (
        <div key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <Avatar name={m.full_name} />
          <div className="min-w-0 flex-1">
            <p className="text-ink">
              {m.full_name}
              {m.id === meId ? <span className="text-ink-mute"> (você)</span> : null}
            </p>
            <p className="text-sm text-ink-mute truncate">
              {[m.email, formatPhoneBR(m.phone)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Badge tone={m.role === "admin" ? "info" : "neutral"}>{ROLE_LABEL[m.role]}</Badge>
          {!m.active ? <Badge tone="cancelled">Acesso desativado</Badge> : null}
          {m.id !== meId ? (
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await setMemberActive(m.id, !m.active);
                  toast(r.error ? { title: r.error, tone: "error" } : { title: m.active ? "Acesso desativado" : "Acesso reativado" });
                })
              }
            >
              {m.active ? "Desativar" : "Reativar"}
            </Button>
          ) : null}
        </div>
      ))}
    </Card>
  );
}
