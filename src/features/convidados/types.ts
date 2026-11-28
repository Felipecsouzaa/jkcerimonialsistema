import type { AgeRange, Side } from "./parse";

export type GuestView = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  age_range: AgeRange;
  side: Side | null;
  notes: string | null;
  rsvp_status: "pendente" | "confirmado" | "recusado";
  checked_in_at: string | null;
};

export type GroupView = {
  id: string;
  name: string;
  max_seats: number;
  contact_phone: string | null;
  contact_email: string | null;
  side: Side | null;
  send_status: "nao_enviado" | "enviado" | "visualizado";
  people: GuestView[];
};

export const SIDE_LABEL: Record<Side, string> = { noiva: "Noiva", noivo: "Noivo", anfitriao: "Anfitrião", empresa: "Empresa" };
export const AGE_LABEL: Record<AgeRange, string> = { adulto: "Adulto", crianca_0_5: "Criança 0–5", crianca_6_12: "Criança 6–12" };

export function guestStats(groups: GroupView[]) {
  const people = groups.flatMap((g) => g.people);
  return {
    groups: groups.length,
    people: people.length,
    confirmed: people.filter((p) => p.rsvp_status === "confirmado").length,
    pending: people.filter((p) => p.rsvp_status === "pendente").length,
    declined: people.filter((p) => p.rsvp_status === "recusado").length,
    children: people.filter((p) => p.age_range !== "adulto").length,
    babies: people.filter((p) => p.age_range === "crianca_0_5").length,
    sent: groups.filter((g) => g.send_status !== "nao_enviado").length,
    noPhone: groups.filter((g) => !g.contact_phone && !g.people.some((p) => p.phone)).length,
  };
}
