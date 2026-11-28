"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { PhoneInput } from "@/components/ui/phone-input";
import type { SupplierCategoryRow, SupplierPrivateRow, SupplierRow } from "@/types/db";
import type { SupplierFormState } from "./actions";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {description ? <p className="text-sm text-ink-mute mt-0.5">{description}</p> : null}
      <div className="mt-5 grid gap-5 md:grid-cols-2">{children}</div>
    </Card>
  );
}

export function SupplierForm({
  action,
  categories,
  supplier,
  priv,
  defaultCategory,
  cancelHref,
}: {
  action: (s: SupplierFormState, f: FormData) => Promise<SupplierFormState>;
  categories: SupplierCategoryRow[];
  supplier?: SupplierRow;
  priv?: SupplierPrivateRow | null;
  defaultCategory?: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const f = state.fields ?? {};
  const err = (k: string) => (f[k] ? { error: f[k] } : {});

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-[var(--radius-btn)] bg-declined-bg text-declined-text text-sm px-4 py-3">
          {state.error}
        </p>
      ) : null}

      <Section title="Fornecedor">
        <Field label="Categoria" htmlFor="category_id" {...err("category_id")}>
          <Select id="category_id" name="category_id" defaultValue={supplier?.category_id ?? defaultCategory ?? ""} required>
            <option value="" disabled>
              Escolha…
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nome" htmlFor="name" {...err("name")}>
          <Input id="name" name="name" defaultValue={supplier?.name} required placeholder="Foto Lume" />
        </Field>
        <Field label="Responsável" htmlFor="contact_name" optional>
          <Input id="contact_name" name="contact_name" defaultValue={supplier?.contact_name ?? ""} />
        </Field>
        <Field
          label="Cidades atendidas"
          htmlFor="cities"
          optional
          hint="Separe por vírgula. Ex.: São Luís, Raposa"
        >
          <Input id="cities" name="cities" defaultValue={supplier?.cities.join(", ") ?? "São Luís"} />
        </Field>
        <div className="md:col-span-2 grid gap-1 sm:grid-cols-2">
          <Checkbox
            id="preferred"
            name="preferred"
            label="Parceiro preferencial"
            hint="Aparece primeiro no catálogo, com selo."
            defaultChecked={supplier?.preferred ?? false}
          />
          <input type="hidden" name="active_present" value="1" />
          <Checkbox
            id="active"
            name="active"
            label="Ativo"
            hint="Desmarque para tirar do catálogo sem apagar o histórico."
            defaultChecked={supplier?.active ?? true}
          />
        </div>
      </Section>

      <Section title="Contatos">
        <Field label="WhatsApp" htmlFor="whatsapp" optional {...err("whatsapp")}>
          <PhoneInput id="whatsapp" name="whatsapp" defaultValue={supplier?.whatsapp ?? ""} />
        </Field>
        <Field label="E-mail" htmlFor="email" optional {...err("email")}>
          <Input id="email" name="email" type="email" inputMode="email" defaultValue={supplier?.email ?? ""} />
        </Field>
        <Field label="Instagram" htmlFor="instagram" optional {...err("instagram")}>
          <Input id="instagram" name="instagram" defaultValue={supplier?.instagram ? `@${supplier.instagram}` : ""} placeholder="@fotolume" />
        </Field>
        <Field label="Site ou portfólio" htmlFor="website" optional {...err("website")}>
          <Input id="website" name="website" type="url" inputMode="url" defaultValue={supplier?.website ?? ""} placeholder="https://" />
        </Field>
      </Section>

      <Section title="Interno da JK" description="Só você vê. O cliente e a equipe nunca veem estes campos.">
        <Field label="Faixa de preço" htmlFor="price_range" optional>
          <Input id="price_range" name="price_range" defaultValue={priv?.price_range ?? ""} placeholder="R$ 5 a 8 mil" />
        </Field>
        <Field label="Avaliação interna" htmlFor="rating" optional {...err("rating")}>
          <Select id="rating" name="rating" defaultValue={priv?.rating?.toString() ?? ""}>
            <option value="">Sem avaliação</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {"★".repeat(n)}
                {"☆".repeat(5 - n)} ({n})
              </option>
            ))}
          </Select>
        </Field>
        <div className="md:col-span-2">
          <Field label="Observações internas" htmlFor="internal_notes" optional>
            <Textarea id="internal_notes" name="internal_notes" defaultValue={priv?.internal_notes ?? ""} />
          </Field>
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-16 md:bottom-0 md:left-60 z-20 border-t border-line bg-white/95 backdrop-blur safe-bottom">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 md:px-10 py-3 flex justify-end gap-2">
          <Link href={cancelHref} className={buttonClass("secondary")}>
            Cancelar
          </Link>
          <Button type="submit" loading={pending}>
            {supplier ? "Salvar alterações" : "Cadastrar fornecedor"}
          </Button>
        </div>
      </div>
    </form>
  );
}
