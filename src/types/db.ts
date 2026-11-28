/**
 * Tipos das linhas do banco usadas pelo app (escritos à mão a partir das migrações).
 * Quando houver acesso ao projeto pela CLI, trocar por `supabase gen types`.
 */
export type EventType = "casamento" | "15_anos" | "1_ano" | "aniversario" | "corporativo" | "outro";
export type EventStatus = "orcamento" | "contratado" | "em_planejamento" | "realizado" | "cancelado";
export type ServiceType = "assessoria" | "cerimonial" | "completo";
export type HostRole = "noiva" | "noivo" | "debutante" | "responsavel" | "empresa" | "outro";
export type UserRole = "admin" | "equipe" | "parceiro";

export type EventRow = {
  id: string;
  org_id: string;
  type: EventType;
  title: string;
  status: EventStatus;
  service: ServiceType | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  venue_name: string | null;
  venue_address: string | null;
  venue_map_url: string | null;
  dress_code: string | null;
  internal_notes: string | null;
  rsvp_deadline: string | null;
  guest_limit: number | null;
  cover_image_path: string | null;
  cover_public_path: string | null;
  cover_thumb_path: string | null;
  created_at: string;
  updated_at: string;
};

export type EventHostRow = {
  id: string;
  event_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: HostRole;
  sort: number;
};

export type ProfileRow = {
  id: string;
  org_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  active: boolean;
};

export type EventStaffRow = {
  id: string;
  event_id: string;
  profile_id: string;
  day_role: string | null;
  profiles?: Pick<ProfileRow, "full_name" | "phone"> | null;
};

/** Linha devolvida por public.agenda_events(). */
export type AgendaEvent = {
  id: string;
  type: EventType;
  title: string;
  status: EventStatus;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  venue_name: string | null;
  is_mine: boolean;
};

export type RsvpCounts = { event_id: string; total: number; confirmed: number; pending: number; declined: number };

export type SupplierStatus = "indicado" | "escolhido_pelo_cliente" | "contratado" | "descartado";

export type SupplierCategoryRow = { id: string; name: string; slug: string; icon: string; sort: number; active: boolean };

export type SupplierRow = {
  id: string;
  org_id: string;
  category_id: string;
  name: string;
  contact_name: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  website: string | null;
  cities: string[];
  logo_path: string | null;
  preferred: boolean;
  active: boolean;
};

export type SupplierPrivateRow = {
  supplier_id: string;
  price_range: string | null;
  internal_notes: string | null;
  rating: number | null;
};

export type SupplierMediaRow = { id: string; supplier_id: string; path: string; thumb_path: string | null; caption: string | null; sort: number };

export type EventSupplierRow = {
  id: string;
  event_id: string;
  supplier_id: string;
  category_id: string;
  status: SupplierStatus;
  note_for_host: string | null;
  arrival_time: string | null;
  departure_time: string | null;
  day_contact_name: string | null;
  day_contact_phone: string | null;
  notes_for_supplier: string | null;
  acknowledged_at: string | null;
  chosen_at: string | null;
};

export type EventSupplierPrivateRow = {
  event_supplier_id: string;
  agreed_value: number | null;
  value_visible_to_host: boolean;
  internal_notes: string | null;
};

export type SupplierReviewRow = {
  id: string;
  event_supplier_id: string;
  punctual: boolean | null;
  would_recommend: boolean | null;
  rating: number | null;
  notes: string | null;
};

export type TaskStatus = "a_fazer" | "em_andamento" | "aguardando_cliente" | "concluida";
export type AssigneeType = "jk" | "equipe" | "cliente" | "fornecedor";

export type PhaseRow = { id: string; event_id: string; name: string; sort: number; color: string | null };

export type TaskRow = {
  id: string;
  event_id: string;
  phase_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  days_before: number | null;
  done_at: string | null;
  status: TaskStatus;
  assignee_type: AssigneeType;
  assignee_profile_id: string | null;
  assignee_event_supplier_id: string | null;
  supplier_category_id: string | null;
  visible_to_host: boolean;
  host_can_complete: boolean;
  is_milestone: boolean;
  sort: number;
};

export type ChecklistItemRow = { id: string; task_id: string; title: string; done_at: string | null; sort: number };

export type CommentRow = {
  id: string;
  task_id: string;
  author_type: "admin" | "equipe" | "anfitriao" | "convidado" | "fornecedor" | "parceiro" | "sistema";
  author_profile_id: string | null;
  author_name: string | null;
  body: string;
  suggested_due_date: string | null;
  created_at: string;
};

export type AttachmentRow = {
  id: string;
  event_id: string | null;
  task_id: string | null;
  path: string;
  name: string;
  mime_type: string | null;
  size_bytes: number | null;
  visible_to_host: boolean;
  created_at: string;
};

export type ChangeRequestRow = {
  id: string;
  task_id: string;
  field: "due_date" | "description";
  current_value: string | null;
  suggested_value: string;
  reason: string | null;
  status: "pendente" | "aceito" | "recusado";
  requested_by_name: string | null;
  created_at: string;
};

export type PlanTemplateRow = { id: string; event_type: EventType; name: string; active: boolean };

export type PlanTemplateItemRow = {
  id: string;
  template_id: string;
  phase_name: string;
  phase_order: number;
  title: string;
  description: string | null;
  days_before: number | null;
  default_assignee: AssigneeType;
  supplier_category_id: string | null;
  services: ServiceType[];
  visible_to_host: boolean;
  is_milestone: boolean;
  sort: number;
};

export type ScheduleTrack = "cerimonial" | "fornecedores" | "convidados";

export type DayItemRow = {
  id: string;
  event_id: string;
  starts_at: string;
  ends_at: string | null;
  title: string;
  description: string | null;
  location: string | null;
  track: ScheduleTrack;
  staff_profile_id: string | null;
  visible_to_host: boolean;
  visible_to_suppliers: boolean;
  done_at: string | null;
  sort: number;
};
