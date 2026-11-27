-- Convite, grupos, convidados e histórico de RSVP.

create table public.invite_templates (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.orgs(id),
  event_id          uuid not null unique references public.events(id) on delete cascade,
  display_title     text,          -- "Mariana & Pedro"
  invite_text       text,
  style             public.invite_style not null default 'classico',
  opening           text not null default 'envelope' check (opening in ('envelope','iris')),
  show_countdown    boolean not null default true,
  show_map          boolean not null default true,
  host_message      text,
  whatsapp_message  text,          -- variáveis: {nome_grupo} {nome_evento} {data} {link}
  reminder_message  text,
  link_target       text not null default 'convite'
                    check (link_target in ('convite','site_evento','site_externo')),
  email_subject     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.guest_groups (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.orgs(id),
  event_id         uuid not null references public.events(id) on delete cascade,
  name             text not null,   -- "Família Souza"
  max_seats        int not null default 1 check (max_seats > 0),
  contact_phone    text check (contact_phone ~ '^\+55\d{10,11}$'),
  contact_email    text,
  side             public.guest_side,
  token_hash       bytea not null unique check (length(token_hash) = 32),
  token_enc        bytea not null,
  send_status      public.send_status not null default 'nao_enviado',
  sent_at          timestamptz,
  sent_channel     text check (sent_channel in ('whatsapp_manual','email','copia','whatsapp_api')),
  viewed_at        timestamptz,
  reminded_at      timestamptz,
  created_by_type  public.actor_type not null default 'admin',
  sort             int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index guest_groups_event_idx on public.guest_groups (event_id);

create table public.guests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.orgs(id),
  event_id       uuid not null references public.events(id) on delete cascade,
  group_id       uuid not null references public.guest_groups(id) on delete cascade,
  name           text not null,
  name_search    text generated always as (private.search_text(name)) stored,
  phone          text check (phone ~ '^\+55\d{10,11}$'),
  email          text,
  age_range      public.age_range not null default 'adulto',
  side           public.guest_side,
  notes          text,          -- restrição alimentar, mobilidade
  rsvp_status    public.rsvp_status not null default 'pendente',
  responded_at   timestamptz,
  checked_in_at  timestamptz,
  checked_in_by  uuid references public.profiles(id) on delete set null,
  anonymized_at  timestamptz,
  sort           int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index guests_event_idx on public.guests (event_id);
create index guests_group_idx on public.guests (group_id);
create index guests_name_trgm on public.guests using gin (name_search extensions.gin_trgm_ops);

-- O convidado precisa estar num grupo do mesmo evento.
create or replace function private.check_guest_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.guest_groups g where g.id = new.group_id and g.event_id = new.event_id) then
    raise exception 'grupo de outro evento';
  end if;
  return new;
end $$;
create trigger guests_check_group before insert or update of group_id, event_id on public.guests
  for each row execute function private.check_guest_group();

create table public.rsvp_responses (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  group_id    uuid not null references public.guest_groups(id) on delete cascade,
  origin      public.rsvp_origin not null,
  actor_name  text,
  changes     jsonb not null,   -- [{guest_id, de, para}], observações
  message     text,             -- recado para os anfitriões
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index rsvp_responses_event_idx on public.rsvp_responses (event_id, created_at desc);
