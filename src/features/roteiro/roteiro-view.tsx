"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDownUp,
  CheckCircle2,
  Copy,
  EyeOff,
  GripVertical,
  Link2,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Smartphone,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink, IconButton, buttonClass } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea, TimeInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { eventMinutes, firstStartOf, minutesLabel, timeLabel } from "@/lib/schedule";
import type { ScheduleTrack } from "@/types/db";
import {
  deleteDayItem,
  duplicateSchedule,
  reorderDayItems,
  saveDayItem,
  sortDayItemsByTime,
  supplierLink,
  type DayItemInput,
} from "./actions";
import type { RoteiroItem, RoteiroSupplier } from "./queries";

const TRACK_LABEL: Record<ScheduleTrack, string> = { cerimonial: "Cerimonial", fornecedores: "Fornecedores", convidados: "Convidados" };
const TRACK_COLOR: Record<ScheduleTrack, string> = { cerimonial: "#3F7D53", fornecedores: "#B7892F", convidados: "#5B8FB0" };

export type RoteiroData = {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  items: RoteiroItem[];
  suppliers: RoteiroSupplier[];
  people: Array<{ id: string; name: string }>;
  otherEvents: Array<{ id: string; title: string; date: string }>;
};

export function RoteiroView({ data }: { data: RoteiroData }) {
  const [view, setView] = useState<"lista" | "linha">("lista");
  const [editing, setEditing] = useState<RoteiroItem | "novo" | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="Vista do roteiro" className="inline-flex rounded-[var(--radius-btn)] border border-line bg-white p-0.5">
          {(["lista", "linha"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={v === view}
              onClick={() => setView(v)}
              className={cn("inline-flex items-center min-h-10 px-4 rounded-[6px] text-sm font-medium", v === view ? "bg-jk text-paper" : "text-ink-mute hover:text-jk")}
            >
              {v === "lista" ? "Lista" : "Linha do tempo"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/dia-d/${data.eventId}`} variant="secondary">
            <Icon icon={Smartphone} size={18} /> Modo dia D
          </ButtonLink>
          <a href={`/imprimir/roteiro/${data.eventId}`} target="_blank" className={buttonClass("secondary")}>
            <Icon icon={Printer} size={18} /> PDF / imprimir
          </a>
          <Button onClick={() => setEditing("novo")}>
            <Icon icon={Plus} size={18} /> Novo bloco
          </Button>
        </div>
      </div>

      {data.items.length === 0 ? (
        <Card>
          <EmptyState
            title="Roteiro vazio"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setEditing("novo")}>
                  <Icon icon={Plus} size={18} /> Primeiro bloco
                </Button>
                {data.otherEvents.length ? (
                  <Button variant="secondary" onClick={() => setDuplicating(true)}>
                    <Icon icon={Copy} size={18} /> Copiar de outro evento
                  </Button>
                ) : null}
              </div>
            }
          >
            Monte o cronograma do grande dia: montagem, camarim, cerimônia, cortejo, recepção…
          </EmptyState>
        </Card>
      ) : view === "lista" ? (
        <>
          <SortableList data={data} onEdit={setEditing} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              loading={pending}
              onClick={() => start(async () => void toast((await sortDayItemsByTime(data.eventId)).error ? { title: "Erro ao ordenar", tone: "error" } : { title: "Ordenado por horário" }))}
            >
              <Icon icon={ArrowDownUp} size={18} /> Ordenar por horário
            </Button>
            {data.otherEvents.length ? (
              <Button variant="ghost" onClick={() => setDuplicating(true)}>
                <Icon icon={Copy} size={18} /> Copiar blocos de outro evento
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <Timeline data={data} onEdit={setEditing} />
      )}

      <SupplierLinks data={data} />

      {editing ? (
        <ItemModal key={editing === "novo" ? "novo" : editing.id} data={data} item={editing === "novo" ? null : editing} onClose={() => setEditing(null)} />
      ) : null}
      <DuplicateModal data={data} open={duplicating} onClose={() => setDuplicating(false)} />
    </>
  );
}

function SupplierChips({ ids, suppliers }: { ids: string[]; suppliers: RoteiroSupplier[] }) {
  const list = suppliers.filter((s) => ids.includes(s.id));
  if (!list.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {list.map((s) => (
        <span key={s.id} className="inline-flex items-center gap-1 h-7 px-2 rounded-full bg-pending-bg text-pending-text text-xs font-medium">
          <CategoryIcon name={s.icon} size={14} /> {s.name}
        </span>
      ))}
    </span>
  );
}

function SortableList({ data, onEdit }: { data: RoteiroData; onEdit: (i: RoteiroItem) => void }) {
  const [order, setOrder] = useState<string[] | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = order ?? data.items.map((i) => i.id);
  const byId = new Map(data.items.map((i) => [i.id, i]));

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    setOrder(next);
    start(async () => {
      const r = await reorderDayItems(data.eventId, next);
      if (r.error) {
        toast({ title: r.error, tone: "error" });
        setOrder(null);
      }
    });
  }

  return (
    <DndContext id="roteiro-lista" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="space-y-2">
          {ids.map((id) => {
            const item = byId.get(id);
            return item ? <SortableRow key={id} item={item} data={data} onEdit={onEdit} /> : null;
          })}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ item, data, onEdit }: { item: RoteiroItem; data: RoteiroData; onEdit: (i: RoteiroItem) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const staff = data.people.find((p) => p.id === item.staff_profile_id);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex gap-3 rounded-[var(--radius-card)] border border-line bg-white p-3 sm:p-4", isDragging && "relative z-10 shadow-[0_8px_24px_rgba(13,46,30,.18)]")}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Arrastar ${item.title}`}
        className="-ml-1 self-stretch flex items-center px-1 text-ink-mute cursor-grab touch-none hover:text-jk"
      >
        <Icon icon={GripVertical} size={18} />
      </button>
      <div className="w-16 shrink-0">
        <p className="font-semibold text-ink tabular text-[17px]">{timeLabel(item.starts_at)}</p>
        {item.ends_at ? <p className="text-xs text-ink-mute tabular">até {timeLabel(item.ends_at)}</p> : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-ink font-medium">
          <span className="size-2 rounded-full shrink-0" style={{ background: TRACK_COLOR[item.track] }} aria-hidden="true" />
          {item.title}
          {item.done_at ? <Icon icon={CheckCircle2} size={16} className="text-ok" aria-label="Realizado" /> : null}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-ink-mute">
          <span>{TRACK_LABEL[item.track]}</span>
          {item.location ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon={MapPin} size={14} /> {item.location}
            </span>
          ) : null}
          {staff ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon={User} size={14} /> {staff.name}
            </span>
          ) : null}
          {!item.visible_to_host ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon={EyeOff} size={14} /> cliente não vê
            </span>
          ) : null}
        </p>
        {item.description ? <p className="mt-1 text-sm text-ink-soft whitespace-pre-line">{item.description}</p> : null}
        <div className="mt-2">
          <SupplierChips ids={item.supplier_ids} suppliers={data.suppliers} />
        </div>
      </div>
      <IconButton label={`Editar ${item.title}`} onClick={() => onEdit(item)} className="-mr-2 -mt-1">
        <Icon icon={Pencil} size={18} />
      </IconButton>
    </li>
  );
}

/** Linha do tempo horizontal por faixas, para ver sobreposições. */
function Timeline({ data, onEdit }: { data: RoteiroData; onEdit: (i: RoteiroItem) => void }) {
  const first = firstStartOf(data.items.map((i) => i.starts_at));
  const spans = data.items.map((i) => {
    const s = eventMinutes(i.starts_at, first);
    let e = i.ends_at ? eventMinutes(i.ends_at, first) : s + 30;
    if (e <= s) e = s + 30;
    return { item: i, s, e };
  });
  const min = Math.floor(Math.min(...spans.map((x) => x.s)) / 60) * 60;
  const max = Math.ceil(Math.max(...spans.map((x) => x.e)) / 60) * 60;
  const PX = 2.2; // pixels por minuto
  const width = (max - min) * PX;
  const hours = Array.from({ length: (max - min) / 60 + 1 }, (_, i) => min + i * 60);

  return (
    <Card className="overflow-x-auto">
      <div style={{ width: width + 140 }} className="relative py-3">
        <div className="flex ml-[140px] relative h-6">
          {hours.map((h) => (
            <span key={h} className="absolute text-xs text-ink-mute tabular -translate-x-1/2" style={{ left: (h - min) * PX }}>
              {minutesLabel(h)}
            </span>
          ))}
        </div>
        {(Object.keys(TRACK_LABEL) as ScheduleTrack[]).map((track) => {
          const lane = spans.filter((x) => x.item.track === track);
          // Empilha blocos que se sobrepõem em linhas dentro da faixa.
          const rows: Array<typeof lane> = [];
          for (const b of [...lane].sort((a, c) => a.s - c.s)) {
            const row = rows.find((r) => r[r.length - 1].e <= b.s);
            if (row) row.push(b);
            else rows.push([b]);
          }
          return (
            <div key={track} className="flex border-t border-line">
              <div className="w-[140px] shrink-0 px-3 py-2 text-sm font-medium text-ink sticky left-0 bg-white z-10">{TRACK_LABEL[track]}</div>
              <div className="relative flex-1" style={{ height: Math.max(1, rows.length) * 44 + 8 }}>
                {hours.map((h) => (
                  <span key={h} className="absolute inset-y-0 border-l border-line/70" style={{ left: (h - min) * PX }} aria-hidden="true" />
                ))}
                {rows.map((row, ri) =>
                  row.map(({ item, s, e }) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onEdit(item)}
                      title={`${timeLabel(item.starts_at)} ${item.title}`}
                      className="absolute h-9 rounded-[6px] px-2 text-left text-xs text-white overflow-hidden hover:brightness-110"
                      style={{ left: (s - min) * PX, width: Math.max(28, (e - s) * PX - 2), top: 4 + ri * 44, background: TRACK_COLOR[track] }}
                    >
                      <span className="block font-semibold tabular">{timeLabel(item.starts_at)}</span>
                      <span className="block truncate">{item.title}</span>
                    </button>
                  )),
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ItemModal({ data, item, onClose }: { data: RoteiroData; item: RoteiroItem | null; onClose: () => void }) {
  const [form, setForm] = useState<DayItemInput>(() => ({
    starts_at: item?.starts_at.slice(0, 5) ?? "",
    ends_at: item?.ends_at?.slice(0, 5) ?? "",
    title: item?.title ?? "",
    description: item?.description ?? "",
    location: item?.location ?? "",
    track: item?.track ?? "cerimonial",
    staff_profile_id: item?.staff_profile_id ?? "",
    visible_to_host: item?.visible_to_host ?? true,
    visible_to_suppliers: item?.visible_to_suppliers ?? true,
    supplier_ids: item?.supplier_ids ?? [],
  }));
  const [pending, start] = useTransition();
  const toast = useToast();
  const set = <K extends keyof DayItemInput>(k: K, v: DayItemInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Modal
      open
      onClose={onClose}
      title={item ? "Editar bloco" : "Novo bloco"}
      footer={
        <>
          {item ? (
            <Button
              variant="danger"
              className="sm:mr-auto"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Apagar o bloco "${item.title}"?`)) return;
                start(async () => {
                  const r = await deleteDayItem(data.eventId, item.id);
                  toast(r.error ? { title: r.error, tone: "error" } : { title: "Bloco apagado" });
                  if (!r.error) onClose();
                });
              }}
            >
              Apagar
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={pending}
            disabled={!form.starts_at || form.title.trim().length < 2}
            onClick={() =>
              start(async () => {
                const r = await saveDayItem(data.eventId, item?.id ?? null, {
                  ...form,
                  ends_at: form.ends_at || null,
                  staff_profile_id: form.staff_profile_id || null,
                });
                toast(r.error ? { title: r.error, tone: "error" } : { title: item ? "Bloco salvo" : "Bloco criado" });
                if (!r.error) onClose();
              })
            }
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 grid-cols-2">
        <Field label="Início" htmlFor="b-ini">
          <TimeInput id="b-ini" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
        </Field>
        <Field label="Fim" htmlFor="b-fim" optional>
          <TimeInput id="b-fim" value={form.ends_at ?? ""} onChange={(e) => set("ends_at", e.target.value)} />
        </Field>
        <div className="col-span-2">
          <Field label="O que acontece" htmlFor="b-titulo">
            <Input id="b-titulo" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Cerimônia, cortejo, valsa…" />
          </Field>
        </div>
        <Field label="Local" htmlFor="b-local" optional>
          <Input id="b-local" value={form.location ?? ""} onChange={(e) => set("location", e.target.value)} placeholder="Camarim, salão…" />
        </Field>
        <Field label="Faixa" htmlFor="b-faixa">
          <Select id="b-faixa" value={form.track} onChange={(e) => set("track", e.target.value as ScheduleTrack)}>
            {Object.entries(TRACK_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2">
          <Field label="Responsável da equipe" htmlFor="b-resp" optional>
            <Select id="b-resp" value={form.staff_profile_id ?? ""} onChange={(e) => set("staff_profile_id", e.target.value)}>
              <option value="">Ninguém em especial</option>
              {data.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="Detalhes" htmlFor="b-desc" optional>
            <Textarea id="b-desc" rows={2} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>
        <fieldset className="col-span-2">
          <legend className="text-sm font-medium text-ink mb-1.5">Fornecedores envolvidos</legend>
          {data.suppliers.length ? (
            <div className="flex flex-wrap gap-2">
              {data.suppliers.map((s) => {
                const on = form.supplier_ids.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("supplier_ids", on ? form.supplier_ids.filter((x) => x !== s.id) : [...form.supplier_ids, s.id])}
                    className={cn(
                      "inline-flex items-center gap-1.5 min-h-10 px-3 rounded-full border text-sm transition-colors",
                      on ? "bg-pending-bg border-pending/40 text-pending-text font-medium" : "bg-white border-line text-ink-soft hover:border-jk/30",
                    )}
                  >
                    <CategoryIcon name={s.icon} size={16} /> {s.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-ink-mute">Nenhum fornecedor escolhido ou contratado ainda.</p>
          )}
        </fieldset>
        <div className="col-span-2 grid gap-1">
          <Switch id="b-cliente" label="Visível ao cliente" checked={form.visible_to_host} onChange={(e) => set("visible_to_host", e.target.checked)} />
          <Switch
            id="b-forn"
            label="Visível aos fornecedores"
            hint="Os fornecedores marcados veem este bloco no link deles."
            checked={form.visible_to_suppliers}
            onChange={(e) => set("visible_to_suppliers", e.target.checked)}
          />
        </div>
      </div>
    </Modal>
  );
}

function DuplicateModal({ data, open, onClose }: { data: RoteiroData; open: boolean; onClose: () => void }) {
  const [source, setSource] = useState(data.otherEvents[0]?.id ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Copiar roteiro de outro evento"
      description="Os blocos entram no fim do roteiro deste evento. Os fornecedores não são copiados."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={pending}
            disabled={!source}
            onClick={() =>
              start(async () => {
                const r = await duplicateSchedule(data.eventId, source);
                toast(r.error ? { title: r.error, tone: "error" } : { title: `${r.count} blocos copiados` });
                if (!r.error) onClose();
              })
            }
          >
            Copiar
          </Button>
        </>
      }
    >
      <Field label="Evento" htmlFor="dup-evento">
        <Select id="dup-evento" value={source} onChange={(e) => setSource(e.target.value)}>
          {data.otherEvents.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} — {formatDate(e.date)}
            </option>
          ))}
        </Select>
      </Field>
    </Modal>
  );
}

/** Links dos fornecedores contratados: cada um vê só os blocos dele e marca "Estou ciente". */
function SupplierLinks({ data }: { data: RoteiroData }) {
  const contracted = data.suppliers.filter((s) => s.status === "contratado");
  const [pending, start] = useTransition();
  const toast = useToast();
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of data.items) for (const id of i.supplier_ids) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [data.items]);

  const act = (s: RoteiroSupplier, mode: "copy" | "whatsapp" | "new") =>
    start(async () => {
      const r = await supplierLink(data.eventId, s.id, mode === "new");
      if (!r.url) {
        toast({ title: r.error ?? "Erro", tone: "error" });
        return;
      }
      const text = `Olá, ${s.name}! Aqui está o roteiro do evento ${data.eventTitle} (${formatDate(data.eventDate)}) com os seus horários: ${r.url}`;
      const phone = s.day_contact_phone ?? s.whatsapp;
      if (mode === "whatsapp" && phone) {
        window.open(whatsappLink(phone, text), "_blank", "noopener");
      } else {
        await navigator.clipboard.writeText(r.url).catch(() => {});
        toast({ title: mode === "new" ? "Link novo gerado e copiado" : "Link copiado", description: mode === "new" ? "O link antigo deixou de funcionar." : undefined });
      }
    });

  return (
    <Card className="mt-6">
      <CardHeader title="Links dos fornecedores" description="Cada fornecedor contratado vê só os blocos dele, o endereço e o contato da JK." />
      {contracted.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {contracted.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <CategoryIcon name={s.icon} className="text-forest" />
              <div className="min-w-0 flex-1">
                <p className="text-ink">{s.name}</p>
                <p className="text-sm text-ink-mute">
                  {s.arrival_time ? `Chegada ${timeLabel(s.arrival_time)} · ` : ""}
                  {counts.get(s.id) ?? 0} bloco{(counts.get(s.id) ?? 0) === 1 ? "" : "s"}
                </p>
              </div>
              {s.acknowledged_at ? (
                <Badge tone="ok" icon={CheckCircle2}>
                  Ciente
                </Badge>
              ) : s.has_link ? (
                <Badge tone="pending">Aguardando “ciente”</Badge>
              ) : null}
              <div className="flex gap-1">
                <Button variant="secondary" className="min-h-10 px-3 text-sm" disabled={pending} onClick={() => act(s, "copy")}>
                  <Icon icon={Link2} size={16} /> {s.has_link ? "Copiar link" : "Gerar link"}
                </Button>
                {s.day_contact_phone || s.whatsapp ? (
                  <IconButton label={`Enviar link para ${s.name} no WhatsApp`} disabled={pending} onClick={() => act(s, "whatsapp")}>
                    <Icon icon={MessageCircle} size={18} />
                  </IconButton>
                ) : null}
                {s.has_link ? (
                  <IconButton
                    label={`Gerar link novo para ${s.name} (o antigo para de funcionar)`}
                    disabled={pending}
                    onClick={() => {
                      if (confirm("Gerar um link novo? O link enviado antes deixa de funcionar.")) act(s, "new");
                    }}
                  >
                    <Icon icon={RefreshCw} size={17} />
                  </IconButton>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 pb-5 text-sm text-ink-mute">
          Nenhum fornecedor contratado. Marque como contratado na aba{" "}
          <Link href={`/eventos/${data.eventId}/fornecedores`} className="text-forest-deep underline underline-offset-4">
            Fornecedores
          </Link>
          .
        </p>
      )}
    </Card>
  );
}
