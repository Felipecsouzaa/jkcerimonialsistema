import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, EmptyState } from "@/components/ui/card";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { getCategories, listCities, listSuppliers } from "@/features/fornecedores/queries";
import { SupplierCard } from "@/features/fornecedores/supplier-card";
import { requireProfile } from "@/lib/auth";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function FornecedoresPage({ searchParams }: PageProps<"/fornecedores">) {
  const profile = await requireProfile(["admin", "equipe"]);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const categoria = one("categoria");
  const cidade = one("cidade");
  const busca = one("q");
  const inativos = profile.role === "admin" && one("inativos") === "on";

  const [categories, cities, suppliers] = await Promise.all([
    getCategories(),
    listCities(),
    listSuppliers({ categoria: /^[0-9a-f-]{36}$/.test(categoria) ? categoria : undefined, cidade, q: busca, inativos }),
  ]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const filtered = Boolean(categoria || cidade || busca);

  const chipHref = (id: string) => {
    const p = new URLSearchParams();
    if (id) p.set("categoria", id);
    if (cidade) p.set("cidade", cidade);
    if (busca) p.set("q", busca);
    return `/fornecedores${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Fornecedores"
        description="Catálogo de parceiros da JK para indicar aos clientes."
        actions={
          profile.role === "admin" ? (
            <ButtonLink href={`/fornecedores/novo${categoria ? `?categoria=${categoria}` : ""}`}>
              <Icon icon={Plus} /> Novo fornecedor
            </ButtonLink>
          ) : null
        }
      />

      {/* Categorias como atalhos */}
      <nav aria-label="Categorias" className="-mx-4 px-4 sm:mx-0 sm:px-0 mb-4 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link
          href={chipHref("")}
          aria-current={!categoria ? "page" : undefined}
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full border text-sm transition-colors",
            !categoria ? "bg-jk text-paper border-jk" : "bg-white border-line text-ink-soft hover:border-jk/30",
          )}
        >
          Todas
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={chipHref(c.id)}
            aria-current={categoria === c.id ? "page" : undefined}
            className={cn(
              "shrink-0 inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full border text-sm transition-colors",
              categoria === c.id ? "bg-jk text-paper border-jk" : "bg-white border-line text-ink-soft hover:border-jk/30",
            )}
          >
            <CategoryIcon name={c.icon} size={16} />
            {c.name}
          </Link>
        ))}
      </nav>

      <form role="search" className="mb-5 grid gap-2 sm:grid-cols-[1fr_220px_auto] items-center">
        {categoria ? <input type="hidden" name="categoria" value={categoria} /> : null}
        <label className="relative">
          <span className="sr-only">Buscar pelo nome</span>
          <Icon icon={Search} size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
          <Input name="q" defaultValue={busca} placeholder="Buscar pelo nome" className="pl-10" />
        </label>
        <Select name="cidade" defaultValue={cidade} aria-label="Cidade">
          <option value="">Todas as cidades</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <button type="submit" className={buttonClass("secondary")}>
          Filtrar
        </button>
        {profile.role === "admin" ? (
          <Checkbox id="inativos" name="inativos" label="Mostrar inativos" defaultChecked={inativos} className="sm:col-span-3" />
        ) : null}
      </form>

      {suppliers.length === 0 ? (
        <Card>
          <EmptyState
            title={filtered ? "Nenhum fornecedor encontrado" : "Catálogo vazio"}
            action={
              profile.role === "admin" && !filtered ? <ButtonLink href="/fornecedores/novo">Cadastrar o primeiro</ButtonLink> : null
            }
          >
            {filtered ? "Tente outra categoria, cidade ou nome." : "Cadastre os fornecedores parceiros para indicar aos clientes."}
          </EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {suppliers.map((s) => (
            <li key={s.id}>
              <SupplierCard s={s} category={byId.get(s.category_id)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
