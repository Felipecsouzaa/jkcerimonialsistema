import type { InviteStyle } from "./styles";

/** O que o convite mostra (vem de public.guest_invite, ou montado na prévia do editor). */
export type InviteData = {
  event: {
    title: string;
    type: string;
    date: string;
    start_time: string | null;
    end_time: string | null;
    venue_name: string | null;
    venue_address: string | null;
    venue_map_url: string | null;
    dress_code: string | null;
    rsvp_deadline: string | null;
    cover: string | null;
  };
  template: {
    display_title: string | null;
    invite_text: string | null;
    style: InviteStyle;
    opening: "envelope" | "iris";
    show_countdown: boolean;
    show_map: boolean;
    host_message: string | null;
  } | null;
  hosts: string[];
  group: { id: string; name: string; max_seats: number };
  people: Array<{ id: string; name: string; age_range: string; rsvp_status: "pendente" | "confirmado" | "recusado"; notes: string | null }>;
  answered: boolean;
  closed: boolean;
  site_url: string | null;
};
