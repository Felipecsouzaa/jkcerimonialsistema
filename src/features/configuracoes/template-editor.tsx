"use client";

import { useMemo, useState, useTransition } from "react";
import { EyeOff, Flag, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import type { PlanTemplateItemRow, PlanTemplateRow, ServiceType, SupplierCategoryRow } from "@/types/db";
import { deleteTemplateItem, renameTemplate, saveTemplateItem, type TemplateItemInput } from "./template-actions";

const ASSIGNEE = { jk: "JK", equipe: "Equipe", cliente: "Cliente", fornecedor: "Fornecedor" } as const;
const SERVICES: Record<ServiceType, string> = { assessoria: "Assessoria", cerimonial: "Cerimonial", completo: "Completo" };

function daysText(n: number | null) {
  if (n === null) return "sem prazo";
  if (n === 0) return "no dia";
  return n > 0 ? `${n} dias antes` : `${-n} dias depois`;
}

/** Editor de um modelo de planejamento (fases, tarefas, prazos relativos). */
export function TemplateEditor({
  template,
  items,
  categories,
}: {
  template: PlanTemplateRow;
  items: PlanTemplateItemRow[];
  categories: SupplierCategoryRow[];
}) {
  const [editing, setEditing] = useState<PlanTemplateItemRow | "novo" | null>(null);
  const [name, setName] = useState(template.name);
  const [active, setActive] = useState(template.active);
  const [pending, start] = useTransition();
  const toast = useToast();

  const phases = useMemo(() => {
    const m = new Map<string, { name: string; order: number; items: PlanTemplateItemRow[] }>();
    for (const i of items) {
      const g = m.get(i.phase_name) ?? { name: i.phase_name, order: i.phase_order, items: [] };
      g.items.push(i);
      g.order = Math.min(g.order, i.phase_order);
      m.set(i.phase_name, g);
    }
    for (const g of m.values()) g.items.sort((a, b) => (b.days_before ?? -9999) - (a.days_before ?? -9999));
    return [...m.values()].sort((a, b) => a.order - b.order);
  }, [items]);

  return (
    <>
      <Card className="p-5 mb-4 grid gap-4 sm:grid-cols-[1fr_auto_auto] items-end">
        <Field label="Nome do modelo" htmlFor="tpl-nome">
          <Input id="tpl-nome" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Switch id="tpl-ativo" label="Ativo" checked={active} onChange={(e) => setActive(e.target.checked)} className="min-h-11" />
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => start(async () => void toast((await renameTemplate(template.id, name, active)).error ? { title: "Erro ao salvar", tone: "error" } : { title: "Modelo salvo" }))}
        >
          Salvar
        </Button>
      </Card>

      <div className="flex justify-end mb-3">
        <Button onClick={() => setEditing("novo")}>
          <Icon icon={Plus} size={18} /> Nova tarefa no modelo
        </Button>
      </div>

      <div className="space-y-4">
        {phases.map((g) => (
          <Card key={g.name}>
            <CardHeader title={`${g.order}. ${g.name}`} description={`${g.items.length} tarefa${g.items.length > 1 ? "s" : ""}`} />
            <ul className="divide-y divide-line border-t border-line">
              {g.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="w-28 shrink-0 text-sm text-ink-mute tabular">{daysText(i.days_before)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-ink">
                      {i.is_milestone ? <Icon icon={Flag} size={15} className="text-forest" /> : null}
                      {i.title}
                    </span>
                    <span className="flex flex-wrap gap-1.5 mt-0.5">
                      <Badge tone="neutral">{ASSIGNEE[i.default_assignee]}</Badge>
                      {i.services.length < 3 ? <Badge tone="info">{i.services.map((s) => SERVICES[s]).join(" e ")}</Badge> : null}
                      {!i.visible_to_host ? (
                        <Badge tone="cancelled" icon={EyeOff}>
                          interna
                        </Badge>
                      ) : null}
                    </span>
                  </span>
                  <IconButton label={`Editar ${i.title}`} onClick={() => setEditing(i)}>
                    <Icon icon={Pencil} size={18} />
                  </IconButton>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      {editing ? (
        <ItemModal
          key={editing === "novo" ? "novo" : editing.id}
          templateId={template.id}
          item={editing === "novo" ? null : editing}
          phases={phases.map((p) => ({ name: p.name, order: p.order }))}
          categories={categories}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

function ItemModal({
  templateId,
  item,
  phases,
  categories,
  onClose,
}: {
  templateId: string;
  item: PlanTemplateItemRow | null;
  phases: Array<{ name: string; order: number }>;
  categories: SupplierCategoryRow[];
  onClose: () => void;
}) {
  const [f, setF] = useState<TemplateItemInput & { daysText: string }>(() => ({
    phase_name: item?.phase_name ?? phases[0]?.name ?? "Planejamento",
    phase_order: item?.phase_order ?? phases[0]?.order ?? 1,
    title: item?.title ?? "",
    description: item?.description ?? "",
    days_before: item?.days_before ?? null,
    daysText: item?.days_before?.toString() ?? "",
    default_assignee: item?.default_assignee ?? "jk",
    supplier_category_id: item?.supplier_category_id ?? null,
    services: item?.services ?? ["assessoria", "cerimonial", "completo"],
    visible_to_host: item?.visible_to_host ?? true,
    is_milestone: item?.is_milestone ?? false,
  }));
  const [pending, start] = useTransition();
  const toast = useToast();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Modal
      open
      onClose={onClose}
      title={item ? "Editar tarefa do modelo" : "Nova tarefa no modelo"}
      description="Vale para os próximos eventos. Planejamentos já criados não mudam."
      footer={
        <>
          {item ? (
            <Button
              variant="danger"
              className="sm:mr-auto"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Tirar "${item.title}" do modelo?`)) return;
                start(async () => {
                  const r = await deleteTemplateItem(templateId, item.id);
                  toast(r.error ? { title: r.error, tone: "error" } : { title: "Tarefa removida do modelo" });
                  if (!r.error) onClose();
                });
              }}
            >
              Remover
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              start(async () => {
                const days = f.daysText.trim() === "" ? null : Number(f.daysText);
                if (days !== null && !Number.isInteger(days)) {
                  toast({ title: "Prazo em dias inválido", tone: "error" });
                  return;
                }
                const { daysText: _d, ...rest } = f;
                void _d;
                const r = await saveTemplateItem(templateId, item?.id ?? null, { ...rest, days_before: days });
                toast(r.error ? { title: r.error, tone: "error" } : { title: "Modelo atualizado" });
                if (!r.error) onClose();
              })
            }
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Título" htmlFor="ti-titulo">
            <Input id="ti-titulo" value={f.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
        </div>
        <Field label="Fase" htmlFor="ti-fase" hint="Escreva uma fase nova se precisar.">
          <Input
            id="ti-fase"
            list="fases-modelo"
            value={f.phase_name}
            onChange={(e) => {
              const p = phases.find((x) => x.name === e.target.value);
              setF((x) => ({ ...x, phase_name: e.target.value, phase_order: p?.order ?? x.phase_order }));
            }}
          />
          <datalist id="fases-modelo">
            {phases.map((p) => (
              <option key={p.name} value={p.name} />
            ))}
          </datalist>
        </Field>
        <Field label="Ordem da fase" htmlFor="ti-ordem">
          <Input id="ti-ordem" type="number" min={1} max={50} value={f.phase_order} onChange={(e) => set("phase_order", Number(e.target.value) || 1)} />
        </Field>
        <Field label="Prazo (dias antes do evento)" htmlFor="ti-dias" optional hint="Ex.: 180. Negativo = depois do evento. Vazio = sem prazo.">
          <Input id="ti-dias" inputMode="numeric" value={f.daysText} onChange={(e) => set("daysText", e.target.value)} />
        </Field>
        <Field label="Responsável padrão" htmlFor="ti-resp">
          <Select id="ti-resp" value={f.default_assignee} onChange={(e) => set("default_assignee", e.target.value as TemplateItemInput["default_assignee"])}>
            {Object.entries(ASSIGNEE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Categoria de fornecedor ligada" htmlFor="ti-cat" optional>
            <Select id="ti-cat" value={f.supplier_category_id ?? ""} onChange={(e) => set("supplier_category_id", e.target.value || null)}>
              <option value="">Nenhuma</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Descrição" htmlFor="ti-desc" optional>
            <Textarea id="ti-desc" rows={2} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium text-ink mb-1">Entra nos serviços</legend>
          <div className="flex flex-wrap gap-x-5">
            {(Object.keys(SERVICES) as ServiceType[]).map((s) => (
              <Checkbox
                key={s}
                id={`ti-svc-${s}`}
                label={SERVICES[s]}
                checked={f.services.includes(s)}
                onChange={(e) => set("services", e.target.checked ? [...f.services, s] : f.services.filter((x) => x !== s))}
              />
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2 grid gap-1">
          <Switch id="ti-visivel" label="Visível ao cliente" checked={f.visible_to_host} onChange={(e) => set("visible_to_host", e.target.checked)} />
          <Switch id="ti-marco" label="Marco (visitas, ensaios, grande dia)" checked={f.is_milestone} onChange={(e) => set("is_milestone", e.target.checked)} />
        </div>
      </div>
    </Modal>
  );
}
