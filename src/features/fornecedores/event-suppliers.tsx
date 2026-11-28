"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ExternalLink, Lightbulb, Plus, Star, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Drawer } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Switch, Textarea, TimeInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PhoneInput } from "@/components/ui/phone-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { publicImageUrl } from "@/lib/storage";
import type {
  EventSupplierPrivateRow,
  EventSupplierRow,
  SupplierCategoryRow,
  SupplierReviewRow,
  SupplierStatus,
} from "@/types/db";
import {
  indicateSuppliers,
  removeEventSupplier,
  saveSupplierReview,
  updateEventSupplier,
  updateEventSupplierPrivate,
} from "./event-actions";

export type EventSupplierView = {
  row: EventSupplierRow;
  name: string;
  instagram: string | null;
  whatsapp: string | null;
  thumb: string | null;
  priv: EventSupplierPrivateRow | null;
  review: SupplierReviewRow | null;
};

export type CatalogOption = {
  id: string;
  name: string;
  category_id: string;
  cities: string[];
  preferred: boolean;
  rating: number | null;
  thumb: string | null;
};

const STATUS_ORDER: Record<SupplierStatus, number> = { contratado: 0, escolhido_pelo_cliente: 1, indicado: 2, descartado: 3 };
const STATUS_LABEL: Record<SupplierStatus, string> = {
  indicado: "Indicado",
  escolhido_pelo_cliente: "Escolhido pelo cliente",
  contratado: "Contratado",
  descartado: "Descartado",
};

const img = (p: string | null) => publicImageUrl(p, "supplier-media");

/** Aba "Fornecedores" do evento: grade por categoria + drawer de cada categoria. */
export function EventSuppliers({
  eventId,
  categories,
  items,
  catalog,
  isAdmin,
  eventPast,
}: {
  eventId: string;
  categories: SupplierCategoryRow[];
  items: EventSupplierView[];
  catalog: CatalogOption[];
  isAdmin: boolean;
  eventPast: boolean;
}) {
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [onlyUsed, setOnlyUsed] = useState(false);

  const byCat = useMemo(() => {
    const m = new Map<string, EventSupplierView[]>();
    for (const it of items) m.set(it.row.category_id, [...(m.get(it.row.category_id) ?? []), it]);
    for (const list of m.values()) list.sort((a, b) => STATUS_ORDER[a.row.status] - STATUS_ORDER[b.row.status]);
    return m;
  }, [items]);

  const contracted = items.filter((i) => i.row.status === "contratado").length;
  const chosen = items.filter((i) => i.row.status === "escolhido_pelo_cliente").length;
  const shown = onlyUsed ? categories.filter((c) => byCat.has(c.id)) : categories;
  const current = categories.find((c) => c.id === openCat) ?? null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm text-ink-mute tabular">
          <b className="text-ink font-semibold">{contracted}</b> contratados ·{" "}
          <b className="text-ink font-semibold">{chosen}</b> escolhidos pelo cliente ·{" "}
          <b className="text-ink font-semibold">{items.filter((i) => i.row.status === "indicado").length}</b> indicações
        </p>
        <Switch id="so-usadas" label="Só categorias em uso" checked={onlyUsed} onChange={(e) => setOnlyUsed(e.target.checked)} className="min-h-9" />
      </div>

      <ul className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        {shown.map((c) => {
          const list = (byCat.get(c.id) ?? []).filter((i) => i.row.status !== "descartado");
          const main = list.find((i) => i.row.status === "contratado" || i.row.status === "escolhido_pelo_cliente");
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setOpenCat(c.id)}
                className={cn(
                  "w-full h-full text-left rounded-[var(--radius-card)] border bg-white p-4 transition-colors min-h-36",
                  "hover:border-jk/30 flex flex-col",
                  main?.row.status === "contratado" ? "border-ok/40" : "border-line",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                  <CategoryIcon name={c.icon} size={18} className="text-forest" />
                  {c.name}
                </span>
                <span className="mt-auto pt-3 block">
                  {main ? (
                    <span className="flex items-center gap-2.5">
                      {main.thumb ? (
                        <img src={img(main.thumb) ?? ""} alt="" className="size-10 rounded-[8px] object-cover shrink-0" />
                      ) : null}
                      <span className="min-w-0">
                        <span className="block truncate text-[14.5px] text-ink">{main.name}</span>
                        <StatusBadge kind="fornecedor" status={main.row.status} />
                      </span>
                    </span>
                  ) : list.length ? (
                    <span className="block">
                      <span className="flex -space-x-2 mb-1.5">
                        {list.slice(0, 3).map((i) =>
                          i.thumb ? (
                            <img key={i.row.id} src={img(i.thumb) ?? ""} alt="" className="size-9 rounded-full border-2 border-white object-cover" />
                          ) : (
                            <span key={i.row.id} className="size-9 rounded-full border-2 border-white bg-paper-3" />
                          ),
                        )}
                      </span>
                      <span className="text-sm text-ink-mute">
                        {list.length} indicaç{list.length > 1 ? "ões" : "ão"}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-sm text-forest-deep font-medium">
                      <Icon icon={Plus} size={16} /> Indicar
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Drawer
        open={Boolean(current)}
        onClose={() => setOpenCat(null)}
        title={current?.name ?? ""}
        description="Indicações, escolha do cliente e dados do dia."
      >
        {current ? (
          <CategoryPanel
            key={current.id}
            eventId={eventId}
            category={current}
            items={byCat.get(current.id) ?? []}
            catalog={catalog.filter((s) => s.category_id === current.id)}
            isAdmin={isAdmin}
            eventPast={eventPast}
          />
        ) : null}
      </Drawer>
    </>
  );
}

function CategoryPanel({
  eventId,
  category,
  items,
  catalog,
  isAdmin,
  eventPast,
}: {
  eventId: string;
  category: SupplierCategoryRow;
  items: EventSupplierView[];
  catalog: CatalogOption[];
  isAdmin: boolean;
  eventPast: boolean;
}) {
  const active = items.filter((i) => i.row.status !== "descartado");
  const already = new Set(items.filter((i) => i.row.status !== "descartado").map((i) => i.row.supplier_id));
  const options = catalog.filter((s) => !already.has(s.id));
  const room = Math.max(0, 3 - active.length);

  return (
    <div className="space-y-6">
      {items.length ? (
        <ul className="space-y-3">
          {items.map((it) => (
            <li key={it.row.id}>
              <SupplierInEvent eventId={eventId} item={it} isAdmin={isAdmin} eventPast={eventPast} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-mute">Nenhum fornecedor indicado em {category.name.toLowerCase()} ainda.</p>
      )}

      {room > 0 ? (
        <IndicateForm eventId={eventId} categoryId={category.id} options={options} room={room} already={active.length > 0} />
      ) : (
        <p className="text-sm text-ink-mute">Já há 3 indicações nesta categoria. Descarte uma para indicar outra.</p>
      )}
    </div>
  );
}

function IndicateForm({
  eventId,
  categoryId,
  options,
  room,
  already,
}: {
  eventId: string;
  categoryId: string;
  options: CatalogOption[];
  room: number;
  already: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();

  if (!options.length) {
    return (
      <div className="rounded-[10px] border border-dashed border-line p-4 text-sm text-ink-mute">
        Nenhum {already ? "outro " : ""}fornecedor desta categoria no catálogo.{" "}
        <Link href={`/fornecedores/novo?categoria=${categoryId}`} className="text-forest-deep underline underline-offset-4">
          Cadastrar no catálogo
        </Link>
      </div>
    );
  }

  return (
    <section className="rounded-[10px] border border-line p-4">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <Icon icon={Lightbulb} size={18} className="text-forest" /> Indicar ao cliente
      </h3>
      <p className="text-sm text-ink-mute mt-0.5">Escolha até {room} do catálogo.</p>
      <ul className="mt-3 divide-y divide-line">
        {options.map((s) => {
          const checked = selected.includes(s.id);
          const disabled = !checked && selected.length >= room;
          return (
            <li key={s.id} className="flex items-center gap-3">
              <Checkbox
                id={`ind-${s.id}`}
                label={s.name}
                hint={[s.cities.slice(0, 2).join(", "), s.preferred ? "Parceiro preferencial" : ""].filter(Boolean).join(" · ") || undefined}
                checked={checked}
                disabled={disabled}
                onChange={(e) =>
                  setSelected((all) => (e.target.checked ? [...all, s.id] : all.filter((x) => x !== s.id)))
                }
                className="flex-1"
              />
              {s.rating ? (
                <span className="inline-flex items-center gap-0.5 text-xs text-pending-text tabular" title="Avaliação interna">
                  <Icon icon={Star} size={13} /> {s.rating}
                </span>
              ) : null}
              {s.thumb ? <img src={img(s.thumb) ?? ""} alt="" className="size-11 rounded-[8px] object-cover" /> : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <Field label="Nota para o cliente" htmlFor={`nota-${categoryId}`} optional hint="Ex.: Ótima com luz natural, já fez 12 eventos conosco.">
          <Textarea id={`nota-${categoryId}`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Field>
      </div>
      <Button
        className="mt-3 w-full sm:w-auto"
        disabled={!selected.length}
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await indicateSuppliers(eventId, categoryId, selected, note);
            if (r.error) toast({ title: r.error, tone: "error" });
            else {
              toast({ title: selected.length > 1 ? "Fornecedores indicados" : "Fornecedor indicado" });
              setSelected([]);
              setNote("");
            }
          })
        }
      >
        Indicar {selected.length ? `(${selected.length})` : ""}
      </Button>
    </section>
  );
}

function SupplierInEvent({
  eventId,
  item,
  isAdmin,
  eventPast,
}: {
  eventId: string;
  item: EventSupplierView;
  isAdmin: boolean;
  eventPast: boolean;
}) {
  const r = item.row;
  const [pending, start] = useTransition();
  const toast = useToast();
  const [open, setOpen] = useState(r.status === "contratado");

  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const res = await fn();
      toast(res.error ? { title: res.error, tone: "error" } : { title: ok });
    });

  return (
    <div className={cn("rounded-[10px] border p-3.5", r.status === "descartado" ? "border-line opacity-70" : "border-line")}>
      <div className="flex items-start gap-3">
        {item.thumb ? (
          <img src={img(item.thumb) ?? ""} alt="" className="size-12 rounded-[8px] object-cover shrink-0" />
        ) : (
          <span className="size-12 rounded-[8px] bg-paper-2 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <Link href={`/fornecedores/${r.supplier_id}`} className="inline-flex items-center gap-1 font-medium text-ink hover:underline underline-offset-4">
            {item.name} <Icon icon={ExternalLink} size={14} className="text-ink-mute" />
          </Link>
          <div className="mt-1.5">
            <Select
              aria-label={`Status de ${item.name}`}
              value={r.status}
              disabled={pending}
              onChange={(e) => {
                const status = e.target.value;
                if (status === "contratado") setOpen(true);
                run(() => updateEventSupplier(eventId, r.id, { status }), `Status: ${STATUS_LABEL[status as SupplierStatus]}`);
              }}
              className="min-h-10 text-sm"
            >
              {Object.entries(STATUS_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <IconButton
          label={`Remover ${item.name} do evento`}
          disabled={pending}
          onClick={() => run(() => removeEventSupplier(eventId, r.id), "Removido do evento")}
          className="-mr-2 -mt-1"
        >
          <Icon icon={Trash2} size={18} />
        </IconButton>
      </div>

      {r.note_for_host ? <p className="mt-2.5 text-sm text-ink-soft italic">“{r.note_for_host}”</p> : null}

      {r.status !== "descartado" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-2 text-sm text-forest-deep hover:underline underline-offset-4 min-h-9"
        >
          {open ? "Fechar detalhes" : r.status === "contratado" ? "Dados do dia e valor" : "Detalhes"}
        </button>
      ) : null}

      {open && r.status !== "descartado" ? (
        <DayDetails eventId={eventId} item={item} isAdmin={isAdmin} eventPast={eventPast} />
      ) : null}
    </div>
  );
}

function DayDetails({
  eventId,
  item,
  isAdmin,
  eventPast,
}: {
  eventId: string;
  item: EventSupplierView;
  isAdmin: boolean;
  eventPast: boolean;
}) {
  const r = item.row;
  const [pending, start] = useTransition();
  const toast = useToast();
  const id = r.id;

  return (
    <div className="mt-3 space-y-4 border-t border-line pt-3">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const input = Object.fromEntries(
            ["note_for_host", "arrival_time", "departure_time", "day_contact_name", "day_contact_phone", "notes_for_supplier"].map((k) => [
              k,
              String(f.get(k) ?? ""),
            ]),
          );
          start(async () => {
            const res = await updateEventSupplier(eventId, id, input);
            toast(res.error ? { title: res.error, tone: "error" } : { title: "Dados salvos" });
          });
        }}
      >
        <div className="sm:col-span-2">
          <Field label="Nota para o cliente" htmlFor={`${id}-nota`} optional>
            <Textarea id={`${id}-nota`} name="note_for_host" rows={2} defaultValue={r.note_for_host ?? ""} />
          </Field>
        </div>
        <Field label="Chegada no dia" htmlFor={`${id}-chegada`} optional>
          <TimeInput id={`${id}-chegada`} name="arrival_time" defaultValue={r.arrival_time?.slice(0, 5) ?? ""} />
        </Field>
        <Field label="Saída" htmlFor={`${id}-saida`} optional>
          <TimeInput id={`${id}-saida`} name="departure_time" defaultValue={r.departure_time?.slice(0, 5) ?? ""} />
        </Field>
        <Field label="Contato no dia" htmlFor={`${id}-contato`} optional>
          <Input id={`${id}-contato`} name="day_contact_name" defaultValue={r.day_contact_name ?? ""} />
        </Field>
        <Field label="Telefone no dia" htmlFor={`${id}-tel`} optional>
          <PhoneInput id={`${id}-tel`} name="day_contact_phone" defaultValue={r.day_contact_phone ?? ""} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Observações para o fornecedor" htmlFor={`${id}-obs`} optional hint="Ele vê isso no link do fornecedor (Etapa 3C).">
            <Textarea id={`${id}-obs`} name="notes_for_supplier" rows={2} defaultValue={r.notes_for_supplier ?? ""} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" variant="secondary" loading={pending}>
            Salvar dados do dia
          </Button>
        </div>
      </form>

      {isAdmin ? <PrivateBox eventId={eventId} item={item} /> : null}
      {isAdmin && eventPast && r.status === "contratado" ? <ReviewBox eventId={eventId} item={item} /> : null}
    </div>
  );
}

function PrivateBox({ eventId, item }: { eventId: string; item: EventSupplierView }) {
  const p = item.priv;
  const [visible, setVisible] = useState(p?.value_visible_to_host ?? false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const id = item.row.id;
  return (
    <form
      className="rounded-[10px] bg-paper p-3.5 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const res = await updateEventSupplierPrivate(eventId, id, {
            agreed_value: String(f.get("agreed_value") ?? ""),
            internal_notes: String(f.get("internal_notes") ?? ""),
            value_visible_to_host: visible,
          });
          toast(res.error ? { title: res.error, tone: "error" } : { title: "Valor salvo" });
        });
      }}
    >
      <p className="text-xs font-semibold uppercase tracking-[.06em] text-ink-mute">Só você vê</p>
      <Field label="Valor combinado" htmlFor={`${id}-valor`} optional>
        <Input
          id={`${id}-valor`}
          name="agreed_value"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={p?.agreed_value != null ? Number(p.agreed_value).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : ""}
        />
      </Field>
      <Switch
        id={`${id}-visivel`}
        label="Mostrar o valor ao cliente"
        hint="Por padrão, o valor fica só entre você e o fornecedor."
        checked={visible}
        onChange={(e) => setVisible(e.target.checked)}
      />
      <Field label="Observações internas" htmlFor={`${id}-int`} optional>
        <Textarea id={`${id}-int`} name="internal_notes" rows={2} defaultValue={p?.internal_notes ?? ""} />
      </Field>
      <div>
        <Button type="submit" variant="secondary" loading={pending}>
          Salvar valor
        </Button>
      </div>
    </form>
  );
}

function ReviewBox({ eventId, item }: { eventId: string; item: EventSupplierView }) {
  const rv = item.review;
  const [rating, setRating] = useState<number | null>(rv?.rating ?? null);
  const [punctual, setPunctual] = useState<string>(rv?.punctual == null ? "" : rv.punctual ? "sim" : "nao");
  const [recommend, setRecommend] = useState<string>(rv?.would_recommend == null ? "" : rv.would_recommend ? "sim" : "nao");
  const [notes, setNotes] = useState(rv?.notes ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();
  const id = item.row.id;
  const yn = (v: string) => (v === "" ? null : v === "sim");

  return (
    <section className="rounded-[10px] border border-line p-3.5">
      <h4 className="text-[15px] font-semibold text-ink">Como foi?</h4>
      <p className="text-sm text-ink-mute">Avaliação interna depois do evento. Alimenta o catálogo.</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            className="size-11 inline-flex items-center justify-center rounded-md text-pending hover:bg-pending-bg"
          >
            <Star size={22} strokeWidth={1.5} fill={rating !== null && n <= rating ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <Field label="Foi pontual?" htmlFor={`${id}-pont`}>
          <Select id={`${id}-pont`} value={punctual} onChange={(e) => setPunctual(e.target.value)}>
            <option value="">—</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </Select>
        </Field>
        <Field label="Recomendaria?" htmlFor={`${id}-rec`}>
          <Select id={`${id}-rec`} value={recommend} onChange={(e) => setRecommend(e.target.value)}>
            <option value="">—</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Comentário" htmlFor={`${id}-coment`} optional>
            <Textarea id={`${id}-coment`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </div>
      <Button
        className="mt-3"
        variant="secondary"
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await saveSupplierReview(eventId, id, { rating, punctual: yn(punctual), would_recommend: yn(recommend), notes });
            toast(res.error ? { title: res.error, tone: "error" } : { title: "Avaliação salva" });
          })
        }
      >
        Salvar avaliação
      </Button>
    </section>
  );
}
