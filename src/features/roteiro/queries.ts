import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DayItemRow } from "@/types/db";

export type RoteiroSupplier = {
  id: string; // event_supplier_id
  name: string;
  icon: string;
  category: string;
  status: string;
  arrival_time: string | null;
  departure_time: string | null;
  day_contact_name: string | null;
  day_contact_phone: string | null;
  whatsapp: string | null;
  has_link: boolean;
  acknowledged_at: string | null;
};

export type RoteiroItem = DayItemRow & { supplier_ids: string[] };

export async function getRoteiroData(eventId: string) {
  const supabase = await createClient();
  const [items, suppliers, people, others] = await Promise.all([
    supabase.from("day_schedule_items").select("*, day_item_suppliers(event_supplier_id)").eq("event_id", eventId).order("sort").order("starts_at"),
    supabase
      .from("event_suppliers")
      .select(
        "id, status, arrival_time, departure_time, day_contact_name, day_contact_phone, token_hash, acknowledged_at, suppliers(name, whatsapp), supplier_categories(name, icon)",
      )
      .eq("event_id", eventId)
      .in("status", ["escolhido_pelo_cliente", "contratado"]),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "equipe"]).eq("active", true).order("full_name"),
    supabase.from("events").select("id, title, event_date").neq("id", eventId).order("event_date", { ascending: false }).limit(50),
  ]);

  return {
    items: (items.data ?? []).map((r) => {
      const { day_item_suppliers, ...row } = r as DayItemRow & { day_item_suppliers: Array<{ event_supplier_id: string }> };
      return { ...row, supplier_ids: (day_item_suppliers ?? []).map((d) => d.event_supplier_id) } as RoteiroItem;
    }),
    suppliers: (suppliers.data ?? []).map((s) => {
      const sup = s.suppliers as unknown as { name: string; whatsapp: string | null } | null;
      const cat = s.supplier_categories as unknown as { name: string; icon: string } | null;
      return {
        id: s.id as string,
        name: sup?.name ?? "Fornecedor",
        whatsapp: sup?.whatsapp ?? null,
        icon: cat?.icon ?? "briefcase",
        category: cat?.name ?? "",
        status: s.status as string,
        arrival_time: s.arrival_time as string | null,
        departure_time: s.departure_time as string | null,
        day_contact_name: s.day_contact_name as string | null,
        day_contact_phone: s.day_contact_phone as string | null,
        has_link: Boolean(s.token_hash),
        acknowledged_at: s.acknowledged_at as string | null,
      } satisfies RoteiroSupplier;
    }),
    people: (people.data ?? []).map((p) => ({ id: p.id as string, name: p.full_name as string })),
    otherEvents: (others.data ?? []).map((e) => ({ id: e.id as string, title: e.title as string, date: e.event_date as string })),
  };
}
