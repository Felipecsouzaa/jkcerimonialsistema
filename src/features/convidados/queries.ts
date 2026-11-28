import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { GroupView, GuestView } from "./types";

/** Convites do evento com as pessoas, na ordem de cadastro. */
export async function getGuestGroups(eventId: string): Promise<GroupView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("guest_groups")
    .select(
      "id, name, max_seats, contact_phone, contact_email, side, send_status, sort, guests(id, name, phone, email, age_range, side, notes, rsvp_status, checked_in_at, sort)",
    )
    .eq("event_id", eventId)
    .order("sort")
    .order("created_at");
  return (data ?? []).map((g) => {
    const { guests, sort: _s, ...rest } = g as unknown as GroupView & { sort: number; guests: Array<GuestView & { sort: number }> };
    void _s;
    return { ...rest, people: [...(guests ?? [])].sort((a, b) => a.sort - b.sort).map(({ sort: _p, ...p }) => (void _p, p)) };
  });
}
