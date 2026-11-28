"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { Field, Input, Switch } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { SupplierCategoryRow } from "@/types/db";
import { createCategory, moveCategory, updateCategory } from "./category-actions";
import { CATEGORY_ICON_NAMES } from "./icon-names";

type Draft = { id?: string; name: string; icon: string; active: boolean };

/** Categorias de fornecedor: renomear, trocar ícone, ordenar, desativar e criar. */
export function CategoriesEditor({ categories }: { categories: SupplierCategoryRow[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  const save = () => {
    if (!draft) return;
    start(async () => {
      const r = draft.id
        ? await updateCategory(draft.id, { name: draft.name, icon: draft.icon, active: draft.active })
        : await createCategory({ name: draft.name, icon: draft.icon });
      if (r.error) toast({ title: r.error, tone: "error" });
      else {
        toast({ title: draft.id ? "Categoria salva" : "Categoria criada" });
        setDraft(null);
      }
    });
  };

  return (
    <Card>
      <CardHeader
        title="Categorias de fornecedor"
        description="A ordem aqui é a ordem da grade de fornecedores no evento."
        actions={
          <Button variant="secondary" onClick={() => setDraft({ name: "", icon: "briefcase", active: true })}>
            <Icon icon={Plus} size={18} /> Nova
          </Button>
        }
      />
      <ul className="divide-y divide-line border-t border-line">
        {categories.map((c, i) => (
          <li key={c.id} className={cn("flex items-center gap-2 px-5 py-2", !c.active && "opacity-60")}>
            <CategoryIcon name={c.icon} className="text-forest shrink-0" />
            <span className="flex-1 text-ink">{c.name}</span>
            {!c.active ? <Badge tone="cancelled">Desativada</Badge> : null}
            <IconButton
              label={`Subir ${c.name}`}
              disabled={pending || i === 0}
              onClick={() => start(async () => void (await moveCategory(c.id, -1)))}
            >
              <Icon icon={ArrowUp} size={18} />
            </IconButton>
            <IconButton
              label={`Descer ${c.name}`}
              disabled={pending || i === categories.length - 1}
              onClick={() => start(async () => void (await moveCategory(c.id, 1)))}
            >
              <Icon icon={ArrowDown} size={18} />
            </IconButton>
            <IconButton label={`Editar ${c.name}`} onClick={() => setDraft({ id: c.id, name: c.name, icon: c.icon, active: c.active })}>
              <Icon icon={Pencil} size={18} />
            </IconButton>
          </li>
        ))}
      </ul>

      <Modal
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Editar categoria" : "Nova categoria"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button onClick={save} loading={pending} disabled={!draft?.name.trim()}>
              Salvar
            </Button>
          </>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <Field label="Nome" htmlFor="cat-nome">
              <Input id="cat-nome" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <fieldset>
              <legend className="text-sm font-medium text-ink mb-1.5">Ícone</legend>
              <div className="grid grid-cols-6 gap-1.5">
                {CATEGORY_ICON_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={draft.icon === name}
                    onClick={() => setDraft({ ...draft, icon: name })}
                    className={cn(
                      "flex items-center justify-center h-11 rounded-[8px] border transition-colors",
                      draft.icon === name ? "border-jk bg-paper-2 text-jk" : "border-line text-ink-mute hover:text-jk",
                    )}
                  >
                    <CategoryIcon name={name} />
                  </button>
                ))}
              </div>
            </fieldset>
            {draft.id ? (
              <Switch
                id="cat-ativa"
                label="Ativa"
                hint="Desativada some do catálogo e da grade, sem apagar nada."
                checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
    </Card>
  );
}
