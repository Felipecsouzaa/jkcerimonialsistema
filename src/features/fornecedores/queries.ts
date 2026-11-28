import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type {
  SupplierCategoryRow,
  SupplierMediaRow,
  SupplierPrivateRow,
  SupplierReviewRow,
  SupplierRow,
  SupplierStatus,
} from "@/types/db";

export const getCategories = cache(async (includeInactive = false): Promise<SupplierCategoryRow[]> => {
  const supabase = await createClient();
  let q = supabase.from("supplier_categories").select("id, name, slug, icon, sort, active").order("sort").order("name");
  if (!includeInactive) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as SupplierCategoryRow[];
});

export type SupplierListItem = SupplierRow & { cover: string | null; rating: number | null };

export async function listSuppliers(filters: { categoria?: string; cidade?: string; q?: string; inativos?: boolean }) {
  const supabase = await createClient();
  let q = supabase
    .from("suppliers")
    .select("*, supplier_media(path, thumb_path, sort), supplier_private(rating)")
    .order("preferred", { ascending: false })
    .order("name");
  if (filters.categoria) q = q.eq("category_id", filters.categoria);
  if (!filters.inativos) q = q.eq("active", true);
  if (filters.q) q = q.ilike("name", `%${filters.q.replace(/[%_]/g, "")}%`);
  if (filters.cidade) q = q.contains("cities", [filters.cidade]);
  const { data } = await q.limit(300);

  return (data ?? []).map((row) => {
    const media = ((row.supplier_media ?? []) as Array<{ path: string; thumb_path: string | null; sort: number }>).sort(
      (a, b) => a.sort - b.sort,
    );
    const priv = row.supplier_private as { rating: number | null } | Array<{ rating: number | null }> | null;
    const rating = Array.isArray(priv) ? (priv[0]?.rating ?? null) : (priv?.rating ?? null);
    const { supplier_media: _m, supplier_private: _p, ...rest } = row;
    void _m;
    void _p;
    return { ...(rest as SupplierRow), cover: media[0]?.thumb_path ?? media[0]?.path ?? null, rating };
  }) as SupplierListItem[];
}

/** Todas as cidades usadas no catálogo (para o filtro). */
export async function listCities(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("cities").eq("active", true);
  const all = new Set<string>();
  for (const r of data ?? []) for (const c of (r.cities as string[]) ?? []) all.add(c);
  return [...all].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export const getSupplier = cache(async (id: string): Promise<SupplierRow | null> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("*").eq("id", id).maybeSingle();
  return (data as SupplierRow | null) ?? null;
});

/** Dados internos (só a admin consegue ler; para a equipe volta null). */
export async function getSupplierPrivate(id: string): Promise<SupplierPrivateRow | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("supplier_private").select("*").eq("supplier_id", id).maybeSingle();
  return (data as SupplierPrivateRow | null) ?? null;
}

export async function getSupplierMedia(id: string): Promise<SupplierMediaRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("supplier_media").select("*").eq("supplier_id", id).order("sort");
  return (data ?? []) as SupplierMediaRow[];
}

export type SupplierHistoryItem = {
  id: string;
  status: SupplierStatus;
  event: { id: string; title: string; event_date: string } | null;
  review: SupplierReviewRow | null;
};

/** Eventos em que o fornecedor foi indicado/contratado, com a avaliação pós-evento (admin). */
export async function getSupplierHistory(id: string): Promise<SupplierHistoryItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("event_suppliers")
    .select("id, status, events(id, title, event_date), supplier_reviews(*)")
    .eq("supplier_id", id)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => {
    const reviews = r.supplier_reviews as unknown as SupplierReviewRow | SupplierReviewRow[] | null;
    return {
      id: r.id as string,
      status: r.status as SupplierStatus,
      event: r.events as unknown as SupplierHistoryItem["event"],
      review: Array.isArray(reviews) ? (reviews[0] ?? null) : reviews,
    };
  });
}
