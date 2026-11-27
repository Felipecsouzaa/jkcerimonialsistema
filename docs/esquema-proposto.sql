-- =====================================================================
-- JK Gestão — esquema proposto (Etapa 0)
-- Na Etapa 1, este arquivo vira migrações separadas em supabase/migrations.
-- Convenções:
--   * toda tabela de negócio tem id uuid, org_id, created_at, updated_at
--   * RLS ligado em TODAS as tabelas; anon não tem acesso a nada
--   * anfitrião, convidado, fornecedor e site externo NUNCA acessam as tabelas:
--     passam por rotas do servidor (chave de serviço) que resolvem o token
--   * tokens: 32 bytes aleatórios base64url; guardamos token_hash (sha256)
--     e token_enc (AES-GCM, chave fora do banco) — ver decisão 4.1 do plano
--   * datas do evento em date/time locais (America/Fortaleza); instantes em timestamptz
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm  with schema extensions;
create extension if not exists pg_cron;   -- retenção / anonimização (Etapa 10)

create schema if not exists private;      -- funções auxiliares, fora da API REST
revoke all on schema private from anon, authenticated;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type user_role             as enum ('admin','equipe','parceiro');
create type event_type            as enum ('casamento','15_anos','1_ano','aniversario','corporativo','outro');
create type event_status          as enum ('orcamento','contratado','em_planejamento','realizado','cancelado');
create type service_type          as enum ('assessoria','cerimonial','completo');
create type host_role             as enum ('noiva','noivo','debutante','responsavel','empresa','outro');
create type invite_style          as enum ('classico','romantico','festa','infantil','corporativo');
create type send_status           as enum ('nao_enviado','enviado','visualizado');
create type age_range             as enum ('adulto','crianca_0_5','crianca_6_12');
create type guest_side            as enum ('noiva','noivo','anfitriao','empresa');
create type rsvp_status           as enum ('pendente','confirmado','recusado');
create type rsvp_origin           as enum ('convite','site_evento','site_externo','anfitriao','admin');
create type task_status           as enum ('a_fazer','em_andamento','aguardando_cliente','concluida');
create type assignee_type         as enum ('jk','equipe','cliente','fornecedor');
create type request_status        as enum ('pendente','aceito','recusado');
create type event_supplier_status as enum ('indicado','escolhido_pelo_cliente','contratado','descartado');
create type actor_type            as enum ('admin','equipe','parceiro','anfitriao','convidado','fornecedor','sistema');
create type schedule_track        as enum ('cerimonial','fornecedores','convidados');

-- unaccent IMMUTABLE (exigido por coluna gerada e índice da busca por nome)
create or replace function private.immutable_unaccent(text) returns text
language sql immutable parallel safe strict set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, $1)
$$;

-- updated_at automático
create or replace function private.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------
-- Organização e usuários
-- ---------------------------------------------------------------------
create table orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  logo_path   text,
  colors      jsonb not null default '{}',
  -- retention_days (90), rsvp_default_days_before (15), site_url, whatsapp_admin...
  settings    jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  org_id      uuid not null references orgs(id),
  full_name   text not null,
  phone       text check (phone ~ '^\+55\d{10,11}$'),
  role        user_role not null,
  avatar_path text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Funções auxiliares (security definer: leem profiles sem recursão de RLS)
create or replace function private.current_org() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = auth.uid() and active
$$;

create or replace function private.current_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and active and role = 'admin')
$$;

-- ---------------------------------------------------------------------
-- Eventos
-- ---------------------------------------------------------------------
create table events (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references orgs(id),
  type             event_type not null,
  title            text not null,
  status           event_status not null default 'orcamento',
  service          service_type,
  event_date       date not null,
  start_time       time,
  end_time         time,
  venue_name       text,
  venue_address    text,
  venue_map_url    text,
  dress_code       text,
  internal_notes   text,
  rsvp_deadline    date,
  guest_limit      int check (guest_limit > 0),
  cover_image_path text,          -- original no bucket privado
  cover_public_path text,         -- WebP 1600 px no bucket público
  cover_thumb_path text,          -- 400 px
  host_can_send    boolean not null default false,   -- anfitrião usa a fila de WhatsApp
  host_whatsapp_visible boolean not null default false, -- "Não encontrou? fale com os anfitriões"
  created_by       uuid references profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on events (org_id, event_date);

-- Valor: só admin (RLS é por linha, então o valor mora em outra tabela)
create table event_financials (
  event_id        uuid primary key references events(id) on delete cascade,
  org_id          uuid not null references orgs(id),
  contract_value  numeric(12,2),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table event_hosts (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  name        text not null,
  phone       text check (phone ~ '^\+55\d{10,11}$'),
  email       text,
  role        host_role not null default 'responsavel',
  photo_path  text,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table event_staff (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  day_role    text,                       -- "recepção", "cortejo"...
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (event_id, profile_id)
);

create table event_partners (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (event_id, profile_id)
);

-- Equipe escalada (ou admin) pode trabalhar no evento
create or replace function private.can_work_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    join public.profiles p on p.id = auth.uid() and p.active and p.org_id = e.org_id
    where e.id = p_event
      and (p.role = 'admin'
           or (p.role = 'equipe' and exists (
                 select 1 from public.event_staff s
                 where s.event_id = e.id and s.profile_id = p.id)))
  )
$$;

-- Garante que org_id de tabelas filhas é o mesmo do evento (evita mistura entre orgs)
create or replace function private.set_org_from_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select org_id into new.org_id from public.events where id = new.event_id;
  if new.org_id is null then raise exception 'evento inexistente'; end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Links e chaves públicas
-- ---------------------------------------------------------------------
create table host_links (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  token_hash  bytea not null unique,
  token_enc   bytea not null,
  active      boolean not null default true,
  expires_at  timestamptz,
  locked_at   timestamptz,          -- a partir daqui a lista fica travada
  last_used_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- no máximo 1 link ativo por evento
create unique index host_links_one_active on host_links (event_id) where active;

create table embed_keys (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references orgs(id),
  event_id        uuid not null references events(id) on delete cascade,
  public_key      text not null unique,      -- pública por natureza (vai no HTML do site)
  allowed_origins text[] not null default '{}',
  active          boolean not null default true,
  last_used_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Convite e convidados
-- ---------------------------------------------------------------------
create table invite_templates (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references orgs(id),
  event_id         uuid not null unique references events(id) on delete cascade,
  display_title    text,                 -- "Mariana & Pedro"
  invite_text      text,
  style            invite_style not null default 'classico',
  opening          text not null default 'envelope' check (opening in ('envelope','iris')),
  show_countdown   boolean not null default true,
  show_map         boolean not null default true,
  host_message     text,
  whatsapp_message text,                 -- variáveis {nome_grupo} {nome_evento} {data} {link}
  reminder_message text,
  link_target      text not null default 'convite' check (link_target in ('convite','site_evento','site_externo')),
  email_subject    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table guest_groups (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references orgs(id),
  event_id      uuid not null references events(id) on delete cascade,
  name          text not null,                     -- "Família Souza"
  max_seats     int not null default 1 check (max_seats > 0),
  contact_phone text check (contact_phone ~ '^\+55\d{10,11}$'),
  contact_email text,
  side          guest_side,
  token_hash    bytea not null unique,
  token_enc     bytea not null,
  send_status   send_status not null default 'nao_enviado',
  sent_at       timestamptz,
  sent_channel  text,                               -- whatsapp_manual | email | copia
  viewed_at     timestamptz,
  reminded_at   timestamptz,
  created_by_type actor_type not null default 'admin',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on guest_groups (event_id);

create table guests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references orgs(id),
  event_id       uuid not null references events(id) on delete cascade,
  group_id       uuid not null references guest_groups(id) on delete cascade,
  name           text not null,
  name_search    text generated always as (lower(private.immutable_unaccent(name))) stored,
  phone          text check (phone ~ '^\+55\d{10,11}$'),
  email          text,
  age_range      age_range not null default 'adulto',
  side           guest_side,
  notes          text,                               -- restrição alimentar, mobilidade
  rsvp_status    rsvp_status not null default 'pendente',
  responded_at   timestamptz,
  checked_in_at  timestamptz,
  checked_in_by  uuid references profiles(id),
  anonymized_at  timestamptz,
  sort           int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on guests (event_id);
create index guests_name_trgm on guests using gin (name_search gin_trgm_ops);

create table rsvp_responses (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  group_id    uuid not null references guest_groups(id) on delete cascade,
  origin      rsvp_origin not null,
  actor_name  text,                          -- quem respondeu (nome informado)
  changes     jsonb not null,                -- [{guest_id, de, para}] + notas
  message     text,                          -- recado para os anfitriões
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Site do evento
-- ---------------------------------------------------------------------
create table event_sites (
  id                     uuid primary key default gen_random_uuid(),
  org_id                 uuid not null references orgs(id),
  event_id               uuid not null unique references events(id) on delete cascade,
  mode                   text not null default 'sistema' check (mode in ('sistema','personalizado')),
  slug                   text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  published              boolean not null default false,
  style                  invite_style not null default 'classico',
  blocks                 jsonb not null default '[]',  -- [{tipo, ativo, ordem, conteudo}]
  password_hash          text,                          -- bcrypt (crypt/gen_salt)
  rsvp_by_name           boolean not null default true,
  require_phone_digits   boolean not null default true,
  custom_site_url        text,                          -- site personalizado do casal
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table event_site_media (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  site_id     uuid not null references event_sites(id) on delete cascade,
  block       text not null default 'galeria',     -- galeria | historia
  path        text not null,
  thumb_path  text,
  caption     text,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Só a chave de serviço escreve/lê (sem policies para usuários)
create table rsvp_lookup_attempts (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  ip_hash     bytea not null,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index on rsvp_lookup_attempts (event_id, ip_hash, created_at);

create table rate_limit_hits (               -- limite genérico das rotas públicas
  key         text not null,                 -- rota + ip_hash
  window_start timestamptz not null,
  hits        int not null default 1,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------------
-- Fornecedores
-- ---------------------------------------------------------------------
create table supplier_categories (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  name        text not null,
  slug        text not null,
  icon        text not null default 'briefcase',   -- nome do ícone Lucide
  sort        int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, slug)
);

create table suppliers (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references orgs(id),
  category_id   uuid not null references supplier_categories(id),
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

create table supplier_private (                    -- só admin
  supplier_id     uuid primary key references suppliers(id) on delete cascade,
  org_id          uuid not null references orgs(id),
  price_range     text,
  internal_notes  text,
  rating          smallint check (rating between 1 and 5),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table supplier_media (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  supplier_id uuid not null references suppliers(id) on delete cascade,
  path        text not null,
  thumb_path  text,
  caption     text,
  sort        int not null default 0 check (sort between 0 and 5),   -- até 6 fotos
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (supplier_id, sort)
);

create table event_suppliers (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_id           uuid not null references events(id) on delete cascade,
  supplier_id        uuid not null references suppliers(id),
  category_id        uuid not null references supplier_categories(id),
  status             event_supplier_status not null default 'indicado',
  note_for_host      text,                 -- "Ótima com luz natural..."
  arrival_time       time,
  departure_time     time,
  day_contact_name   text,
  day_contact_phone  text check (day_contact_phone ~ '^\+55\d{10,11}$'),
  notes_for_supplier text,
  token_hash         bytea unique,         -- link do fornecedor (gerado ao contratar)
  token_enc          bytea,
  acknowledged_at    timestamptz,          -- "Estou ciente"
  chosen_at          timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (event_id, supplier_id)
);

create table event_supplier_private (             -- só admin
  event_supplier_id   uuid primary key references event_suppliers(id) on delete cascade,
  org_id              uuid not null references orgs(id),
  agreed_value        numeric(12,2),
  value_visible_to_host boolean not null default false,
  internal_notes      text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table supplier_reviews (                   -- avaliação pós-evento, só admin
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_supplier_id  uuid not null unique references event_suppliers(id) on delete cascade,
  punctual           boolean,
  would_recommend    boolean,
  rating             smallint check (rating between 1 and 5),
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Planejamento
-- ---------------------------------------------------------------------
create table plan_templates (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_type  event_type not null,
  name        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table plan_template_items (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references orgs(id),
  template_id           uuid not null references plan_templates(id) on delete cascade,
  phase_name            text not null,          -- Planejamento, Fornecedores, Visitas...
  phase_order           int not null,
  title                 text not null,
  description           text,
  days_before           int,                    -- 180 = 180 dias antes; null = sem prazo
  default_assignee      assignee_type not null default 'jk',
  supplier_category_id  uuid references supplier_categories(id),
  services              service_type[] not null default '{assessoria,cerimonial,completo}',
  visible_to_host       boolean not null default true,
  is_milestone          boolean not null default false,
  sort                  int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table event_phases (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  name        text not null,
  sort        int not null default 0,
  color       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table event_tasks (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_id           uuid not null references events(id) on delete cascade,
  phase_id           uuid references event_phases(id) on delete set null,
  title              text not null,
  description        text,
  due_date           date,
  days_before        int,                  -- para recalcular quando a data do evento muda
  done_at            timestamptz,
  status             task_status not null default 'a_fazer',
  assignee_type      assignee_type not null default 'jk',
  assignee_profile_id uuid references profiles(id),
  assignee_event_supplier_id uuid references event_suppliers(id) on delete set null,
  supplier_category_id uuid references supplier_categories(id),
  visible_to_host    boolean not null default true,
  host_can_complete  boolean not null default false,  -- trigger: true por padrão se assignee_type = 'cliente'
  is_milestone       boolean not null default false,
  template_item_id   uuid references plan_template_items(id) on delete set null,
  sort               int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index on event_tasks (event_id, due_date);

create table task_checklist_items (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  event_id    uuid not null references events(id) on delete cascade,
  task_id     uuid not null references event_tasks(id) on delete cascade,
  title       text not null,
  done_at     timestamptz,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table task_comments (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_id           uuid not null references events(id) on delete cascade,
  task_id            uuid not null references event_tasks(id) on delete cascade,
  author_type        actor_type not null,
  author_profile_id  uuid references profiles(id),
  author_name        text,                    -- nome do anfitrião
  body               text not null,
  suggested_due_date date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table task_change_requests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references orgs(id),
  event_id       uuid not null references events(id) on delete cascade,
  task_id        uuid not null references event_tasks(id) on delete cascade,
  field          text not null check (field in ('due_date','description')),
  current_value  text,
  suggested_value text not null,
  reason         text,
  status         request_status not null default 'pendente',
  requested_by_name text,
  decided_by     uuid references profiles(id),
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table attachments (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_id           uuid references events(id) on delete cascade,
  task_id            uuid references event_tasks(id) on delete cascade,
  supplier_id        uuid references suppliers(id) on delete cascade,
  path               text not null,          -- bucket privado; servido por URL assinada
  name               text not null,
  mime_type          text,
  size_bytes         bigint,
  visible_to_host    boolean not null default false,
  uploaded_by_type   actor_type not null,
  uploaded_by_profile uuid references profiles(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (event_id is not null or supplier_id is not null)
);

-- ---------------------------------------------------------------------
-- Roteiro do dia
-- ---------------------------------------------------------------------
create table day_schedule_items (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references orgs(id),
  event_id              uuid not null references events(id) on delete cascade,
  starts_at             time not null,
  ends_at               time,
  title                 text not null,
  description           text,
  location              text,              -- cerimônia, recepção, camarim...
  track                 schedule_track not null default 'cerimonial',
  staff_profile_id      uuid references profiles(id),
  visible_to_host       boolean not null default true,
  visible_to_suppliers  boolean not null default true,
  done_at               timestamptz,       -- modo dia D
  sort                  int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table day_item_suppliers (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references orgs(id),
  event_id           uuid not null references events(id) on delete cascade,
  item_id            uuid not null references day_schedule_items(id) on delete cascade,
  event_supplier_id  uuid not null references event_suppliers(id) on delete cascade,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (item_id, event_supplier_id)
);

-- ---------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------
create table activity_log (
  id            bigint generated always as identity primary key,
  org_id        uuid not null references orgs(id),
  event_id      uuid references events(id) on delete cascade,
  actor_type    actor_type not null,
  actor_profile uuid references profiles(id),
  actor_label   text,                    -- "Família Souza", "Anfitrião", "Foto Lume"
  action        text not null,           -- 'rsvp.confirmou', 'grupo.criado', 'tarefa.concluida'...
  entity        text,
  entity_id     uuid,
  data          jsonb not null default '{}',
  created_at    timestamptz not null default now()
);
create index on activity_log (event_id, created_at desc);

-- =====================================================================
-- RLS
-- =====================================================================
-- Liga RLS em tudo e tira qualquer acesso do anon
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- orgs / profiles ------------------------------------------------------
create policy org_select on orgs for select to authenticated using (id = private.current_org());
create policy org_update on orgs for update to authenticated using (id = private.current_org() and private.is_admin());

create policy prof_select on profiles for select to authenticated
  using ((org_id = private.current_org() and private.current_role() in ('admin','equipe')) or id = auth.uid());
create policy prof_update_self on profiles for update to authenticated using (id = auth.uid());
create policy prof_admin_all on profiles for all to authenticated
  using (org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org());
-- trigger (não mostrado): só admin altera role, org_id e active

-- events ---------------------------------------------------------------
create policy ev_select on events for select to authenticated using (private.can_work_event(id));
create policy ev_admin_write on events for all to authenticated
  using (org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org() and private.is_admin());
create policy ev_staff_update on events for update to authenticated using (private.can_work_event(id));
-- equipe escalada edita dados do dia (status, horário, local); valor nem existe nesta tabela

-- Tabelas só da admin
create policy fin_admin on event_financials       for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy sp_admin  on supplier_private       for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy esp_admin on event_supplier_private for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy sr_admin  on supplier_reviews       for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy hl_admin  on host_links             for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy ek_admin  on embed_keys             for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());
create policy ep_admin  on event_partners         for all to authenticated using (org_id = private.current_org() and private.is_admin()) with check (org_id = private.current_org());

-- Tabelas do evento: admin + equipe escalada (leitura e escrita)
do $$
declare t text;
begin
  foreach t in array array[
    'event_hosts','event_staff','invite_templates','guest_groups','guests','rsvp_responses',
    'event_sites','event_site_media','event_suppliers','event_phases','event_tasks',
    'task_checklist_items','task_comments','task_change_requests',
    'day_schedule_items','day_item_suppliers'
  ] loop
    execute format($p$create policy %1$s_work on public.%1$I for all to authenticated
                     using (private.can_work_event(event_id))
                     with check (private.can_work_event(event_id))$p$, t);
    execute format($p$create trigger %1$s_org before insert or update of event_id on public.%1$I
                     for each row execute function private.set_org_from_event()$p$, t);
  end loop;
end $$;
-- Ajuste: event_staff só a admin altera (equipe só lê a escala)
-- (na migração real: policies separadas select/insert/update/delete para event_staff)

-- attachments: pelo evento, ou de fornecedor (admin)
create policy att_event on attachments for all to authenticated
  using (event_id is not null and private.can_work_event(event_id))
  with check (event_id is not null and private.can_work_event(event_id));
create policy att_supplier on attachments for all to authenticated
  using (event_id is null and org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org());

-- Catálogo: admin e equipe leem; só admin escreve
do $$
declare t text;
begin
  foreach t in array array['supplier_categories','suppliers','supplier_media','plan_templates','plan_template_items'] loop
    execute format($p$create policy %1$s_read on public.%1$I for select to authenticated
                     using (org_id = private.current_org() and private.current_role() in ('admin','equipe'))$p$, t);
    execute format($p$create policy %1$s_admin on public.%1$I for all to authenticated
                     using (org_id = private.current_org() and private.is_admin())
                     with check (org_id = private.current_org())$p$, t);
  end loop;
end $$;

-- activity_log: lê quem trabalha no evento (admin lê tudo); escrita só pelo servidor/trigger
create policy log_read on activity_log for select to authenticated
  using (org_id = private.current_org() and (private.is_admin() or (event_id is not null and private.can_work_event(event_id))));

-- rsvp_lookup_attempts, rate_limit_hits: sem policies → só a chave de serviço

-- =====================================================================
-- Funções expostas (visões limitadas)
-- =====================================================================

-- Agenda: todos os eventos da org, só campos neutros (admin e equipe)
create or replace function public.agenda_events(p_from date, p_to date)
returns table (id uuid, type event_type, title text, status event_status, event_date date,
               start_time time, end_time time, venue_name text, is_mine boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.type, e.title, e.status, e.event_date, e.start_time, e.end_time, e.venue_name,
         private.can_work_event(e.id)
  from public.events e
  where e.org_id = private.current_org()
    and private.current_role() in ('admin','equipe')
    and e.event_date between p_from and p_to
  order by e.event_date, e.start_time
$$;

-- Parceiro: só eventos vinculados; nome, data, anfitriões, site e totais
create or replace function public.partner_events()
returns table (id uuid, title text, event_date date, hosts text, site_mode text,
               custom_site_url text, embed_key text, confirmed int, declined int, pending int)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.event_date,
         (select string_agg(h.name, ' & ' order by h.sort) from public.event_hosts h where h.event_id = e.id),
         s.mode, s.custom_site_url,
         (select k.public_key from public.embed_keys k where k.event_id = e.id and k.active limit 1),
         count(g.id) filter (where g.rsvp_status = 'confirmado')::int,
         count(g.id) filter (where g.rsvp_status = 'recusado')::int,
         count(g.id) filter (where g.rsvp_status = 'pendente')::int
  from public.events e
  join public.event_partners ep on ep.event_id = e.id and ep.profile_id = auth.uid()
  left join public.event_sites s on s.event_id = e.id
  left join public.guests g on g.event_id = e.id
  where private.current_role() = 'parceiro'
  group by e.id, s.mode, s.custom_site_url
$$;

-- Parceiro cola o endereço do site: grava, autoriza o domínio e garante a chave
-- (implementação na Etapa 8: valida URL https, extrai origin, cria embed_keys se não houver,
--  muda invite_templates.link_target para 'site_externo', registra activity_log)
-- create function public.partner_set_custom_site(p_event uuid, p_url text) returns text ...

-- Planejamento: gerar a partir do modelo e recalcular prazos
create or replace function public.create_plan_from_template(p_event uuid, p_template uuid)
returns int language plpgsql security invoker set search_path = '' as $$
declare v_event public.events; v_count int;
begin
  select * into v_event from public.events where id = p_event;   -- RLS garante acesso
  if not found then raise exception 'sem acesso ao evento'; end if;

  insert into public.event_phases (event_id, org_id, name, sort)
  select distinct on (i.phase_name) p_event, v_event.org_id, i.phase_name, i.phase_order
  from public.plan_template_items i where i.template_id = p_template
  order by i.phase_name, i.phase_order;

  insert into public.event_tasks (event_id, org_id, phase_id, title, description, days_before, due_date,
         assignee_type, supplier_category_id, visible_to_host, host_can_complete, is_milestone,
         template_item_id, sort)
  select p_event, v_event.org_id, ph.id, i.title, i.description, i.days_before,
         case when i.days_before is not null then v_event.event_date - i.days_before end,
         i.default_assignee, i.supplier_category_id, i.visible_to_host,
         i.default_assignee = 'cliente', i.is_milestone, i.id, i.sort
  from public.plan_template_items i
  join public.event_phases ph on ph.event_id = p_event and ph.name = i.phase_name
  where i.template_id = p_template
    and (v_event.service is null or v_event.service = any(i.services));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function public.recalc_task_due_dates(p_event uuid)
returns int language sql security invoker set search_path = '' as $$
  with e as (select event_date from public.events where id = p_event)
  update public.event_tasks t set due_date = e.event_date - t.days_before
  from e
  where t.event_id = p_event and t.days_before is not null and t.status <> 'concluida'
  returning 1
$$;  -- (na migração real: retorna count(*) via CTE)

-- =====================================================================
-- Storage (buckets)
-- =====================================================================
-- event-originals  (privado)  : originais de capa e galeria     → admin/equipe do evento
-- event-public     (público)  : WebP 1600 px + miniatura 400 px  → leitura pública, escrita só servidor
-- attachments      (privado)  : contratos, orçamentos, referências → URL assinada curta
-- supplier-media   (público)  : portfólio otimizado dos fornecedores
-- Policies de storage.objects por prefixo: '<org_id>/<event_id>/...'

-- =====================================================================
-- Rotinas (pg_cron) — Etapa 10
-- =====================================================================
-- diária 03:00 America/Fortaleza: anonimizar phone/email de guests e guest_groups
--   de eventos com event_date < hoje - orgs.settings.retention_days (padrão 90)
-- de hora em hora: limpar rsvp_lookup_attempts e rate_limit_hits com mais de 1 dia
