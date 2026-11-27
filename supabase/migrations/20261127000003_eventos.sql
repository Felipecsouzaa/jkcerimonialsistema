-- Eventos, valor (só admin), anfitriões, equipe escalada e parceiros.

create table public.events (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null default private.current_org() references public.orgs(id),
  type                  public.event_type not null,
  title                 text not null check (length(trim(title)) > 0),
  status                public.event_status not null default 'orcamento',
  service               public.service_type,
  event_date            date not null,
  start_time            time,
  end_time              time,
  venue_name            text,
  venue_address         text,
  venue_map_url         text,
  dress_code            text,
  internal_notes        text,
  rsvp_deadline         date,
  guest_limit           int check (guest_limit > 0),
  cover_image_path      text,   -- original, bucket privado
  cover_public_path     text,   -- WebP 1600 px, bucket público
  cover_thumb_path      text,   -- WebP 400 px
  host_can_send         boolean not null default false,  -- anfitrião usa a fila de WhatsApp
  host_whatsapp_visible boolean not null default false,  -- "Não encontrou? Fale com os anfitriões"
  created_by            uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index events_org_date_idx on public.events (org_id, event_date);

-- RLS filtra linhas, não colunas: o valor do contrato mora aqui, só para a admin.
create table public.event_financials (
  event_id        uuid primary key references public.events(id) on delete cascade,
  org_id          uuid not null references public.orgs(id),
  contract_value  numeric(12,2) check (contract_value >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.event_hosts (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  name        text not null,
  phone       text check (phone ~ '^\+55\d{10,11}$'),
  email       text,
  role        public.host_role not null default 'responsavel',
  photo_path  text,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index event_hosts_event_idx on public.event_hosts (event_id);

create table public.event_staff (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  day_role    text,   -- "recepção", "cortejo"...
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (event_id, profile_id)
);
create index event_staff_profile_idx on public.event_staff (profile_id);

create table public.event_partners (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (event_id, profile_id)
);
create index event_partners_profile_idx on public.event_partners (profile_id);

-- Admin da org, ou equipe escalada no evento.
create or replace function private.can_work_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.events e
    join public.profiles p on p.id = auth.uid() and p.active and p.org_id = e.org_id
    where e.id = p_event
      and (p.role = 'admin'
           or (p.role = 'equipe' and exists (
                 select 1 from public.event_staff s
                 where s.event_id = e.id and s.profile_id = p.id)))
  )
$$;

-- Tabelas filhas herdam o org_id do evento: impede misturar dados entre orgs.
create or replace function private.set_org_from_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.event_id is null then
    return new;
  end if;
  select org_id into new.org_id from public.events where id = new.event_id;
  if new.org_id is null then
    raise exception 'evento inexistente';
  end if;
  return new;
end $$;

-- Pessoa escalada ou parceira precisa ser da mesma org do evento.
create or replace function private.check_profile_same_org() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = new.profile_id and org_id = new.org_id) then
    raise exception 'perfil de outra organização';
  end if;
  return new;
end $$;

create trigger events_touch before update on public.events
  for each row execute function private.touch_updated_at();

create trigger event_financials_org before insert or update of event_id on public.event_financials
  for each row execute function private.set_org_from_event();
create trigger event_hosts_org before insert or update of event_id on public.event_hosts
  for each row execute function private.set_org_from_event();
create trigger event_staff_org before insert or update of event_id on public.event_staff
  for each row execute function private.set_org_from_event();
create trigger event_partners_org before insert or update of event_id on public.event_partners
  for each row execute function private.set_org_from_event();

create trigger event_staff_same_org after insert or update on public.event_staff
  for each row execute function private.check_profile_same_org();
create trigger event_partners_same_org after insert or update on public.event_partners
  for each row execute function private.check_profile_same_org();

create trigger event_financials_touch before update on public.event_financials
  for each row execute function private.touch_updated_at();
create trigger event_hosts_touch before update on public.event_hosts
  for each row execute function private.touch_updated_at();
create trigger event_staff_touch before update on public.event_staff
  for each row execute function private.touch_updated_at();
create trigger event_partners_touch before update on public.event_partners
  for each row execute function private.touch_updated_at();
