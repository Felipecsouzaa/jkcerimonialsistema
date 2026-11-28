import "server-only";
import { cache } from "react";
import type { GroupView } from "@/features/convidados/types";
import { createAnonClient } from "@/lib/supabase/anon";
import { isTokenShape } from "@/lib/tokens";
import type { EventType, TaskStatus } from "@/types/db";

export type HostPortal = {
  event: {
    title: string;
    type: EventType;
    date: string;
    start_time: string | null;
    venue_name: string | null;
    venue_address: string | null;
    rsvp_deadline: string | null;
    guest_limit: number | null;
    cover: string | null;
    host_can_send: boolean;
  };
  hosts: string[];
  locked_at: string | null;
  locked: boolean;
  counts: { people: number; groups: number; confirmed: number; pending: number; declined: number; children: number };
  jk: { name: string; whatsapp: string | null; site: string | null };
};

/** Dados gerais do link (uma chamada por requisição). null = link inválido. */
export const getHostPortal = cache(async (token: string): Promise<HostPortal | null> => {
  if (!isTokenShape(token)) return null;
  const { data, error } = await createAnonClient().rpc("host_portal", { p_token: token });
  if (error || !data) return null;
  return data as HostPortal;
});

export async function getHostGroups(token: string): Promise<GroupView[]> {
  const { data } = await createAnonClient().rpc("host_guest_groups", { p_token: token });
  return ((data ?? []) as Array<Omit<GroupView, "contact_email"> & { people: Array<Record<string, unknown>> }>).map((g) => ({
    ...g,
    contact_email: null,
    people: g.people.map((p) => ({ ...p, email: null, side: null, checked_in_at: null })) as GroupView["people"],
  }));
}

export type HostTask = {
  id: string;
  phase_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: TaskStatus;
  assignee_type: "jk" | "equipe" | "cliente" | "fornecedor";
  host_can_complete: boolean;
  is_milestone: boolean;
  supplier: string | null;
  comments: number;
  pending_request: boolean;
};

export type HostPlan = { event_date: string; phases: Array<{ id: string; name: string }>; tasks: HostTask[] };

export async function getHostPlan(token: string): Promise<HostPlan> {
  const { data } = await createAnonClient().rpc("host_plan", { p_token: token });
  return (data as HostPlan | null) ?? { event_date: "", phases: [], tasks: [] };
}

export type HostSupplier = {
  id: string;
  status: "indicado" | "escolhido_pelo_cliente" | "contratado";
  note: string | null;
  category: string;
  icon: string;
  category_sort: number;
  name: string;
  instagram: string | null;
  whatsapp: string | null;
  website: string | null;
  photos: string[];
  value: number | null;
};

export async function getHostSuppliers(token: string): Promise<HostSupplier[]> {
  const { data } = await createAnonClient().rpc("host_suppliers", { p_token: token });
  return (data ?? []) as HostSupplier[];
}
