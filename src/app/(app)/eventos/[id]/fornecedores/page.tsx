import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/features/eventos/queries";
import { EventSuppliers, type EventSupplierView, type CatalogOption } from "@/features/fornecedores/event-suppliers";
import { getCategories, listSuppliers } from "@/features/fornecedores/queries";
import { requireProfile } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { EventSupplierPrivateRow, EventSupplierRow, SupplierReviewRow } from "@/types/db";

export const metadata: Metadata = { title: "Fornecedores do evento" };

type Joined = EventSupplierRow & {
  suppliers: { name: string; instagram: string | null; whatsapp: string | null; supplier_media: Array<{ thumb_path: string | null; path: string; sort: number }> } | null;
  event_supplier_private?: EventSupplierPrivateRow | EventSupplierPrivateRow[] | null;
  supplier_reviews?: SupplierReviewRow | SupplierReviewRow[] | null;
};

const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export default async function EventFornecedoresPage({ params }: PageProps<"/eventos/[id]/fornecedores">) {
  const { id } = await params;
  const profile = await requireProfile(["admin", "equipe"]);
  const isAdmin = profile.role === "admin";
  const event = await getEvent(id);
  if (!event) notFound();

  const supabase = await createClient();
  const select = isAdmin
    ? "*, suppliers(name, instagram, whatsapp, supplier_media(thumb_path, path, sort)), event_supplier_private(*), supplier_reviews(*)"
    : "*, suppliers(name, instagram, whatsapp, supplier_media(thumb_path, path, sort))";
  const [{ data }, categories, catalog] = await Promise.all([
    supabase.from("event_suppliers").select(select).eq("event_id", id).order("created_at"),
    getCategories(),
    listSuppliers({}),
  ]);

  const items: EventSupplierView[] = ((data ?? []) as unknown as Joined[]).map((r) => {
    const media = [...(r.suppliers?.supplier_media ?? [])].sort((a, b) => a.sort - b.sort);
    return {
      row: r,
      name: r.suppliers?.name ?? "Fornecedor",
      instagram: r.suppliers?.instagram ?? null,
      whatsapp: r.suppliers?.whatsapp ?? null,
      thumb: media[0]?.thumb_path ?? media[0]?.path ?? null,
      priv: first(r.event_supplier_private),
      review: first(r.supplier_reviews),
    };
  });

  const options: CatalogOption[] = catalog.map((s) => ({
    id: s.id,
    name: s.name,
    category_id: s.category_id,
    cities: s.cities,
    preferred: s.preferred,
    rating: isAdmin ? s.rating : null,
    thumb: s.cover,
  }));

  return (
    <EventSuppliers
      eventId={id}
      categories={categories}
      items={items}
      catalog={options}
      isAdmin={isAdmin}
      eventPast={event.event_date < todayISO() || event.status === "realizado"}
    />
  );
}
