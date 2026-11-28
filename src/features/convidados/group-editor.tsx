"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PhoneInput } from "@/components/ui/phone-input";
import { useToast } from "@/components/ui/toast";
import type { GroupInput } from "./actions";
import type { AgeRange, Side } from "./parse";
import { AGE_LABEL, SIDE_LABEL, type GroupView } from "./types";

type PersonDraft = {
  key: string;
  id?: string;
  name: string;
  phone: string;
  email: string;
  age_range: AgeRange;
  notes: string;
};

let seq = 0;
const k = () => `p${++seq}`;

/** Criar ou editar um convite (grupo) e as pessoas dele. */
export type GroupActions = {
  save: (input: GroupInput, groupId: string | null) => Promise<{ error?: string }>;
  remove: (groupId: string) => Promise<{ error?: string }>;
};

export function GroupEditor({
  actions,
  group,
  open,
  onClose,
  simple = false,
}: {
  actions: GroupActions;
  group: GroupView | null;
  open: boolean;
  onClose: () => void;
  /** Versão do anfitrião: sem lado e sem e-mail. */
  simple?: boolean;
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={group ? "Editar convite" : "Novo convite"}
      description="Um convite pode valer para uma família inteira."
    >
      {open ? (
        <Editor key={group?.id ?? "novo"} actions={actions} group={group} onClose={onClose} simple={simple} />
      ) : null}
    </Drawer>
  );
}

function Editor({
  actions,
  group,
  onClose,
  simple,
}: {
  actions: GroupActions;
  group: GroupView | null;
  onClose: () => void;
  simple: boolean;
}) {
  const [name, setName] = useState(group?.name ?? "");
  const [seats, setSeats] = useState(String(group?.max_seats ?? ""));
  const [side, setSide] = useState<Side | "">(group?.side ?? "");
  const [contactPhone, setContactPhone] = useState(group?.contact_phone ?? "");
  const [contactEmail, setContactEmail] = useState(group?.contact_email ?? "");
  const [people, setPeople] = useState<PersonDraft[]>(() =>
    group?.people.length
      ? group.people.map((p) => ({
          key: k(),
          id: p.id,
          name: p.name,
          phone: p.phone ?? "",
          email: p.email ?? "",
          age_range: p.age_range,
          notes: p.notes ?? "",
        }))
      : [{ key: k(), name: "", phone: "", email: "", age_range: "adulto", notes: "" }],
  );
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const upd = (key: string, patch: Partial<PersonDraft>) =>
    setPeople((all) => all.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const filled = people.filter((p) => p.name.trim());

  const save = () =>
    start(async () => {
      const payload = {
        name: name.trim() || (filled.length === 1 ? filled[0].name : ""),
        max_seats: seats ? Number(seats) : undefined,
        side: side || null,
        contact_phone: contactPhone || null,
        contact_email: contactEmail || null,
        people: filled.map((p) => ({
          id: p.id,
          name: p.name,
          phone: p.phone || null,
          email: p.email || null,
          age_range: p.age_range,
          notes: p.notes || null,
          side: side || null,
        })),
      };
      const r = await actions.save(payload, group?.id ?? null);
      if (r.error) toast({ title: r.error, tone: "error" });
      else {
        toast({ title: group ? "Convite salvo" : "Convite criado" });
        onClose();
        router.refresh();
      }
    });

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field
            label="Nome do convite"
            htmlFor="g-nome"
            hint="Ex.: Família Souza. Com uma pessoa só, pode deixar em branco."
          >
            <Input id="g-nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="Família Souza" />
          </Field>
        </div>
        <Field
          label="Lugares no convite"
          htmlFor="g-lugares"
          hint={`Mínimo: ${Math.max(1, filled.length)} (as pessoas da lista).`}
        >
          <Input
            id="g-lugares"
            type="number"
            min={1}
            inputMode="numeric"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            placeholder={String(Math.max(1, filled.length))}
          />
        </Field>
        {simple ? null : (
          <Field label="Lado" htmlFor="g-lado" optional>
            <Select id="g-lado" value={side} onChange={(e) => setSide(e.target.value as Side | "")}>
              <option value="">—</option>
              {Object.entries(SIDE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field
          label="WhatsApp do convite"
          htmlFor="g-tel"
          optional
          hint="Para onde vai o convite. Se vazio, usa o primeiro telefone da lista."
        >
          <PhoneInput
            id="g-tel"
            defaultValue={contactPhone}
            onInput={(e) => setContactPhone((e.target as HTMLInputElement).value)}
          />
        </Field>
        {simple ? null : (
          <Field label="E-mail do convite" htmlFor="g-email" optional>
            <Input
              id="g-email"
              type="email"
              inputMode="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </Field>
        )}
      </div>

      <section>
        <h3 className="text-sm font-semibold text-ink mb-2">Pessoas ({filled.length})</h3>
        <ul className="space-y-3">
          {people.map((p, i) => (
            <li key={p.key} className="rounded-[10px] border border-line p-3">
              <div className="flex items-start gap-2">
                <div className="flex-1 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label={`Nome ${i + 1}`} htmlFor={`${p.key}-n`}>
                      <Input
                        id={`${p.key}-n`}
                        value={p.name}
                        onChange={(e) => upd(p.key, { name: e.target.value })}
                        autoFocus={p.key === focusKey}
                      />
                    </Field>
                  </div>
                  <Field label="Faixa etária" htmlFor={`${p.key}-a`}>
                    <Select
                      id={`${p.key}-a`}
                      value={p.age_range}
                      onChange={(e) => upd(p.key, { age_range: e.target.value as AgeRange })}
                    >
                      {Object.entries(AGE_LABEL).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="WhatsApp" htmlFor={`${p.key}-t`} optional>
                    <PhoneInput
                      id={`${p.key}-t`}
                      defaultValue={p.phone}
                      onInput={(e) => upd(p.key, { phone: (e.target as HTMLInputElement).value })}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Observações" htmlFor={`${p.key}-o`} optional hint="Restrição alimentar, mobilidade…">
                      <Textarea
                        id={`${p.key}-o`}
                        rows={1}
                        value={p.notes}
                        onChange={(e) => upd(p.key, { notes: e.target.value })}
                      />
                    </Field>
                  </div>
                </div>
                {people.length > 1 ? (
                  <IconButton
                    label={`Tirar ${p.name || `pessoa ${i + 1}`} do convite`}
                    onClick={() => setPeople((all) => all.filter((x) => x.key !== p.key))}
                    className="-mr-1"
                  >
                    <Icon icon={X} size={18} />
                  </IconButton>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => {
            const key = k();
            setFocusKey(key);
            setPeople((all) => [...all, { key, name: "", phone: "", email: "", age_range: "adulto", notes: "" }]);
          }}
        >
          <Icon icon={Plus} size={18} /> Adicionar pessoa
        </Button>
      </section>

      <div className="sticky bottom-0 -mx-5 -mb-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-line bg-white px-5 py-3">
        {group ? (
          <Button
            variant="danger"
            className="sm:mr-auto"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Excluir o convite "${group.name}" e as ${group.people.length} pessoas dele?`)) return;
              start(async () => {
                const r = await actions.remove(group.id);
                toast(r.error ? { title: r.error, tone: "error" } : { title: "Convite excluído" });
                if (!r.error) onClose();
              });
            }}
          >
            <Icon icon={Trash2} size={18} /> Excluir
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={save} loading={pending} disabled={!filled.length}>
          Salvar
        </Button>
      </div>
    </div>
  );
}
