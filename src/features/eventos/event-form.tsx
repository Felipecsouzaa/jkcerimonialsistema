"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateInput, Field, Input, Select, Textarea, TimeInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PhoneInput } from "@/components/ui/phone-input";
import {
  EVENT_STATUS_LABEL,
  EVENT_TYPE_LABEL,
  HOST_ROLE_LABEL,
  SERVICE_LABEL,
  defaultHostRoles,
} from "@/lib/labels";
import type { EventHostRow, EventRow, EventType, HostRole } from "@/types/db";
import type { EventFormState } from "./actions";
import { defaultRsvpDeadline } from "./schema";

type HostDraft = { key: string; id?: string; name: string; role: HostRole; phone: string; email: string };

let keySeq = 0;
const newKey = () => `h${++keySeq}`;

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {description ? <p className="text-sm text-ink-mute mt-0.5">{description}</p> : null}
      <div className="mt-5 grid gap-5 md:grid-cols-2">{children}</div>
    </Card>
  );
}

export function EventForm({
  action,
  event,
  hosts = [],
  contractValue,
  rsvpDaysBefore = 15,
  cancelHref,
}: {
  action: (state: EventFormState, formData: FormData) => Promise<EventFormState>;
  event?: EventRow;
  hosts?: EventHostRow[];
  contractValue?: number | null;
  rsvpDaysBefore?: number;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const f = state.fields ?? {};

  const [type, setType] = useState<EventType>(event?.type ?? "casamento");
  const [date, setDate] = useState(event?.event_date ?? "");
  const [rsvp, setRsvp] = useState(event?.rsvp_deadline ?? "");
  const [rsvpTouched, setRsvpTouched] = useState(Boolean(event?.rsvp_deadline));
  const [hostList, setHostList] = useState<HostDraft[]>(() =>
    hosts.length
      ? hosts.map((h) => ({
          key: newKey(),
          id: h.id,
          name: h.name,
          role: h.role,
          phone: h.phone ?? "",
          email: h.email ?? "",
        }))
      : defaultHostRoles(event?.type ?? "casamento").map((role) => ({ key: newKey(), name: "", role, phone: "", email: "" })),
  );

  function onTypeChange(next: EventType) {
    setType(next);
    // Ainda sem nada digitado nos anfitriões? Troca os papéis sugeridos.
    if (hostList.every((h) => !h.name && !h.phone && !h.email && !h.id)) {
      setHostList(defaultHostRoles(next).map((role) => ({ key: newKey(), name: "", role, phone: "", email: "" })));
    }
  }

  function onDateChange(next: string) {
    setDate(next);
    if (!rsvpTouched && /^\d{4}-\d{2}-\d{2}$/.test(next)) setRsvp(defaultRsvpDeadline(next, rsvpDaysBefore));
  }

  const updateHost = (key: string, patch: Partial<HostDraft>) =>
    setHostList((all) => all.map((h) => (h.key === key ? { ...h, ...patch } : h)));

  // Anfitriões sem nome são ignorados (linhas sugeridas e não usadas).
  const hostsJson = JSON.stringify(
    hostList
      .filter((h) => h.name.trim())
      .map(({ id, name, role, phone, email }) => ({ id, name, role, phone, email })),
  );

  const err = (k: string) => (f[k] ? { error: f[k] } : {});
  const inv = (k: string) => (f[k] ? { "aria-invalid": true as const, "aria-describedby": `${k}-erro` } : {});

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-[var(--radius-btn)] bg-declined-bg text-declined-text text-sm px-4 py-3">
          {state.error}
        </p>
      ) : null}

      <Section title="O evento">
        <Field label="Tipo" htmlFor="type" {...err("type")}>
          <Select id="type" name="type" value={type} onChange={(e) => onTypeChange(e.target.value as EventType)}>
            {Object.entries(EVENT_TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nome do evento" htmlFor="title" hint="Como aparece na agenda e no convite." {...err("title")}>
          <Input
            id="title"
            name="title"
            required
            defaultValue={event?.title}
            placeholder={type === "casamento" ? "Mariana & Pedro" : type === "15_anos" ? "Os 15 anos de Sofia" : ""}
            {...inv("title")}
          />
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={event?.status ?? "orcamento"}>
            {Object.entries(EVENT_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Serviço contratado" htmlFor="service" optional>
          <Select id="service" name="service" defaultValue={event?.service ?? ""}>
            <option value="">Ainda não definido</option>
            {Object.entries(SERVICE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Data e local">
        <Field label="Data" htmlFor="event_date" {...err("event_date")}>
          <DateInput
            id="event_date"
            name="event_date"
            required
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            {...inv("event_date")}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Início" htmlFor="start_time" optional {...err("start_time")}>
            <TimeInput id="start_time" name="start_time" defaultValue={event?.start_time?.slice(0, 5) ?? ""} />
          </Field>
          <Field label="Fim" htmlFor="end_time" optional {...err("end_time")}>
            <TimeInput id="end_time" name="end_time" defaultValue={event?.end_time?.slice(0, 5) ?? ""} />
          </Field>
        </div>
        <Field label="Local" htmlFor="venue_name" optional>
          <Input id="venue_name" name="venue_name" defaultValue={event?.venue_name ?? ""} placeholder="Espaço Villa Reale" />
        </Field>
        <Field label="Endereço" htmlFor="venue_address" optional>
          <Input id="venue_address" name="venue_address" defaultValue={event?.venue_address ?? ""} />
        </Field>
        <Field
          label="Link do mapa"
          htmlFor="venue_map_url"
          optional
          hint="Cole o link do Google Maps."
          {...err("venue_map_url")}
        >
          <Input
            id="venue_map_url"
            name="venue_map_url"
            type="url"
            inputMode="url"
            defaultValue={event?.venue_map_url ?? ""}
            placeholder="https://maps.app.goo.gl/…"
            {...inv("venue_map_url")}
          />
        </Field>
        <Field label="Traje" htmlFor="dress_code" optional>
          <Input id="dress_code" name="dress_code" defaultValue={event?.dress_code ?? ""} placeholder="Esporte fino" />
        </Field>
      </Section>

      <Section title="Convidados">
        <Field
          label="Prazo para confirmar presença"
          htmlFor="rsvp_deadline"
          optional
          hint={`Sugerido: ${rsvpDaysBefore} dias antes do evento.`}
          {...err("rsvp_deadline")}
        >
          <DateInput
            id="rsvp_deadline"
            name="rsvp_deadline"
            value={rsvp}
            onChange={(e) => {
              setRsvp(e.target.value);
              setRsvpTouched(true);
            }}
            {...inv("rsvp_deadline")}
          />
        </Field>
        <Field label="Limite de convidados" htmlFor="guest_limit" optional {...err("guest_limit")}>
          <Input
            id="guest_limit"
            name="guest_limit"
            type="number"
            inputMode="numeric"
            min={1}
            defaultValue={event?.guest_limit ?? ""}
            {...inv("guest_limit")}
          />
        </Field>
      </Section>

      <Card className="p-5 md:p-6">
        <h2 className="text-[15px] font-semibold text-ink">Anfitriões</h2>
        <p className="text-sm text-ink-mute mt-0.5">Quem contratou e vai receber o link para cadastrar os convidados.</p>
        {f.hosts ? (
          <p role="alert" className="mt-3 text-sm text-declined-text">
            {f.hosts}
          </p>
        ) : null}
        <ul className="mt-5 space-y-4">
          {hostList.map((h, i) => (
            <li key={h.key} className="rounded-[10px] border border-line p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-ink">Anfitrião {i + 1}</p>
                <IconButton
                  label={`Remover anfitrião ${i + 1}`}
                  onClick={() => setHostList((all) => all.filter((x) => x.key !== h.key))}
                  className="-my-2 -mr-2"
                >
                  <Icon icon={Trash2} size={18} />
                </IconButton>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Nome" htmlFor={`${h.key}-name`}>
                  <Input
                    id={`${h.key}-name`}
                    value={h.name}
                    onChange={(e) => updateHost(h.key, { name: e.target.value })}
                  />
                </Field>
                <Field label="Papel" htmlFor={`${h.key}-role`}>
                  <Select
                    id={`${h.key}-role`}
                    value={h.role}
                    onChange={(e) => updateHost(h.key, { role: e.target.value as HostRole })}
                  >
                    {Object.entries(HOST_ROLE_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="WhatsApp" htmlFor={`${h.key}-phone`} optional>
                  <HostPhone value={h.phone} id={`${h.key}-phone`} onChange={(phone) => updateHost(h.key, { phone })} />
                </Field>
                <Field label="E-mail" htmlFor={`${h.key}-email`} optional>
                  <Input
                    id={`${h.key}-email`}
                    type="email"
                    inputMode="email"
                    value={h.email}
                    onChange={(e) => updateHost(h.key, { email: e.target.value })}
                  />
                </Field>
              </div>
            </li>
          ))}
        </ul>
        {hostList.length < 6 ? (
          <Button
            type="button"
            variant="secondary"
            className="mt-4"
            onClick={() =>
              setHostList((all) => [...all, { key: newKey(), name: "", role: "responsavel", phone: "", email: "" }])
            }
          >
            <Icon icon={Plus} /> Adicionar anfitrião
          </Button>
        ) : null}
        <input type="hidden" name="hosts" value={hostsJson} />
      </Card>

      <Section title="Interno da JK" description="Não aparece para clientes. O valor só a administradora vê.">
        <Field label="Valor do contrato" htmlFor="contract_value" optional hint="Ex.: 18.500,00" {...err("contract_value")}>
          <Input
            id="contract_value"
            name="contract_value"
            inputMode="decimal"
            defaultValue={
              contractValue != null
                ? contractValue.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : ""
            }
            placeholder="0,00"
            {...inv("contract_value")}
          />
        </Field>
        <Field label="Observações internas" htmlFor="internal_notes" optional>
          <Textarea id="internal_notes" name="internal_notes" defaultValue={event?.internal_notes ?? ""} />
        </Field>
      </Section>

      <div className="fixed inset-x-0 bottom-16 md:bottom-0 md:left-60 z-20 border-t border-line bg-white/95 backdrop-blur safe-bottom">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 md:px-10 py-3 flex justify-end gap-2">
          <Link href={cancelHref} className={buttonClass("secondary")}>
            Cancelar
          </Link>
          <Button type="submit" loading={pending}>
            {event ? "Salvar alterações" : "Criar evento"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Telefone do anfitrião com máscara, controlado pelo formulário. */
function HostPhone({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <PhoneInput
      key={id}
      id={id}
      defaultValue={value}
      onInput={(e) => onChange((e.target as HTMLInputElement).value)}
    />
  );
}
