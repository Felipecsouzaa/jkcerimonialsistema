-- Roteiro do dia e log de atividade.

create table public.day_schedule_items (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references public.orgs(id),
  event_id              uuid not null references public.events(id) on delete cascade,
  starts_at             time not null,
  ends_at               time,
  title                 text not null,
  description           text,
  location              text,     -- cerimônia, recepção, camarim...
  track                 public.schedule_track not null default 'cerimonial',
  staff_profile_id      uuid references public.profiles(id) on delete set null,
  visible_to_host       boolean not null default true,
  visible_to_suppliers  boolean not null default true,
  done_at               timestamptz,   -- "modo dia D"
  sort                  int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index day_schedule_items_event_idx on public.day_schedule_items (event_id, starts_at, sort);

create table public.day_item_suppliers (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.orgs(id),
  event_id           uuid not null references public.events(id) on delete cascade,
  item_id            uuid not null references public.day_schedule_items(id) on delete cascade,
  event_supplier_id  uuid not null references public.event_suppliers(id) on delete cascade,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (item_id, event_supplier_id)
);

create table public.activity_log (
  id             bigint generated always as identity primary key,
  org_id         uuid not null references public.orgs(id),
  event_id       uuid references public.events(id) on delete cascade,
  actor_type     public.actor_type not null,
  actor_profile  uuid references public.profiles(id) on delete set null,
  actor_label    text,     -- "Família Souza", "Anfitrião", "Foto Lume"
  action         text not null,   -- 'rsvp.confirmou', 'grupo.criado', 'tarefa.concluida'...
  entity         text,
  entity_id      uuid,
  data           jsonb not null default '{}',
  created_at     timestamptz not null default now()
);
create index activity_log_event_idx on public.activity_log (event_id, created_at desc);
create index activity_log_org_idx on public.activity_log (org_id, created_at desc);
