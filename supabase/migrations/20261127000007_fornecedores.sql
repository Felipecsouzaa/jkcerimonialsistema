-- Catálogo de fornecedores e vínculo com eventos.
-- Campos só da admin (faixa de preço, observações internas, avaliações, valor
-- combinado) ficam em tabelas *_private / supplier_reviews.

create table public.supplier_categories (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null default private.current_org() references public.orgs(id),
  name        text not null,
  slug        text not null,
  icon        text not null default 'briefcase',   -- nome do ícone Lucide
  sort        int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, slug)
);

create table public.suppliers (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null default private.current_org() references public.orgs(id),
  category_id   uuid not null references public.supplier_categories(id),
  name          text not null,
  contact_name  text,
  whatsapp      text check (whatsapp ~ '^\+55\d{10,11}$'),
  email         text,
  instagram     text,
  website       text,
  cities        text[] not null default '{}',
  logo_path     text,
  preferred     boolean not null default false,   -- "Parceiro preferencial"
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index suppliers_org_cat_idx on public.suppliers (org_id, category_id);

create table public.supplier_private (
  supplier_id     uuid primary key references public.suppliers(id) on delete cascade,
  org_id          uuid not null default private.current_org() references public.orgs(id),
  price_range     text,
  internal_notes  text,
  rating          smallint check (rating between 1 and 5),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.supplier_media (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null default private.current_org() references public.orgs(id),
  supplier_id  uuid not null references public.suppliers(id) on delete cascade,
  path         text not null,
  thumb_path   text,
  caption      text,
  sort         int not null default 0 check (sort between 0 and 5),   -- até 6 fotos
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (supplier_id, sort)
);

create table public.event_suppliers (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.orgs(id),
  event_id            uuid not null references public.events(id) on delete cascade,
  supplier_id         uuid not null references public.suppliers(id),
  category_id         uuid not null references public.supplier_categories(id),
  status              public.event_supplier_status not null default 'indicado',
  note_for_host       text,    -- "Ótima com luz natural, já fez 12 eventos conosco"
  arrival_time        time,
  departure_time      time,
  day_contact_name    text,
  day_contact_phone   text check (day_contact_phone ~ '^\+55\d{10,11}$'),
  notes_for_supplier  text,
  token_hash          bytea unique check (token_hash is null or length(token_hash) = 32),
  token_enc           bytea,
  acknowledged_at     timestamptz,   -- "Estou ciente"
  chosen_at           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (event_id, supplier_id)
);
create index event_suppliers_event_idx on public.event_suppliers (event_id);

create table public.event_supplier_private (
  event_supplier_id      uuid primary key references public.event_suppliers(id) on delete cascade,
  org_id                 uuid not null default private.current_org() references public.orgs(id),
  agreed_value           numeric(12,2) check (agreed_value >= 0),
  value_visible_to_host  boolean not null default false,
  internal_notes         text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table public.supplier_reviews (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null default private.current_org() references public.orgs(id),
  event_supplier_id  uuid not null unique references public.event_suppliers(id) on delete cascade,
  punctual           boolean,
  would_recommend    boolean,
  rating             smallint check (rating between 1 and 5),
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- Fornecedor e categoria precisam ser da mesma org do evento.
create or replace function private.check_event_supplier_org() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.org_id = new.org_id)
     or not exists (select 1 from public.supplier_categories c where c.id = new.category_id and c.org_id = new.org_id) then
    raise exception 'fornecedor ou categoria de outra organização';
  end if;
  return new;
end $$;
-- Nome "zz_" para rodar depois do gatilho que define o org_id (ordem alfabética).
create trigger zz_event_suppliers_check_org before insert or update on public.event_suppliers
  for each row execute function private.check_event_supplier_org();
