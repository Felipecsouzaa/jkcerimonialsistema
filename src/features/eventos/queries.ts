import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { EventHostRow, EventRow, EventStaffRow, ProfileRow, RsvpCounts } from "@/types/db";

/** Evento visível para o usuário (RLS: admin ou equipe escalada). Uma consulta por requisição. */
export const getEvent = cache(async (id: string): Promise<EventRow | null> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  return (data as EventRow | null) ?? null;
});

export async function getEventHosts(eventId: string): Promise<EventHostRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("event_hosts").select("*").eq("event_id", eventId).order("sort");
  return (data ?? []) as EventHostRow[];
}

export async function getEventStaff(eventId: string): Promise<EventStaffRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("event_staff")
    .select("id, event_id, profile_id, day_role, profiles(full_name, phone)")
    .eq("event_id", eventId)
    .order("created_at");
  return (data ?? []) as unknown as EventStaffRow[];
}

/** Valor do contrato: só a admin consegue ler (RLS); para os outros volta null. */
export async function getContractValue(eventId: string): Promise<number | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("event_financials").select("contract_value").eq("event_id", eventId).maybeSingle();
  return data?.contract_value != null ? Number(data.contract_value) : null;
}

export async function getTeamProfiles(): Promise<ProfileRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, org_id, full_name, email, phone, role, active")
    .in("role", ["admin", "equipe"])
    .eq("active", true)
    .order("full_name");
  return (data ?? []) as ProfileRow[];
}

export async function getRsvpCounts(eventIds: string[]): Promise<Map<string, RsvpCounts>> {
  const map = new Map<string, RsvpCounts>();
  if (!eventIds.length) return map;
  const supabase = await createClient();
  const { data } = await supabase.rpc("event_rsvp_counts", { p_events: eventIds });
  for (const row of (data ?? []) as RsvpCounts[]) map.set(row.event_id, row);
  return map;
}

/** Configurações da org (prazo padrão de RSVP etc.). */
export async function getOrgSettings(): Promise<{ rsvpDaysBefore: number }> {
  const supabase = await createClient();
  const { data } = await supabase.from("orgs").select("settings").maybeSingle();
  const days = Number((data?.settings as Record<string, unknown> | null)?.rsvp_default_days_before);
  return { rsvpDaysBefore: Number.isInteger(days) && days > 0 ? days : 15 };
}
