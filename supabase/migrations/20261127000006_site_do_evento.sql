-- Site do evento, galeria e proteção contra abuso da busca por nome.

create table public.event_sites (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references public.orgs(id),
  event_id              uuid not null unique references public.events(id) on delete cascade,
  mode                  text not null default 'sistema' check (mode in ('sistema','personalizado')),
  slug                  text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  published             boolean not null default false,
  style                 public.invite_style not null default 'classico',
  blocks                jsonb not null default '[]',   -- [{tipo, ativo, ordem, conteudo}]
  password_hash         text,                          -- bcrypt
  rsvp_by_name          boolean not null default true,
  require_phone_digits  boolean not null default true,
  custom_site_url       text check (custom_site_url is null or custom_site_url ~ '^https?://'),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.event_site_media (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  site_id     uuid not null references public.event_sites(id) on delete cascade,
  block       text not null default 'galeria' check (block in ('galeria','historia')),
  path        text not null,
  thumb_path  text,
  caption     text,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index event_site_media_site_idx on public.event_site_media (site_id, sort);

-- Só a chave de serviço lê e grava (sem policies para usuários).
create table public.rsvp_lookup_attempts (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  ip_hash     bytea not null,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index rsvp_lookup_attempts_idx on public.rsvp_lookup_attempts (event_id, ip_hash, created_at);

-- Limite genérico das rotas públicas (chave = rota + hash do IP).
create table public.rate_limit_hits (
  key           text not null,
  window_start  timestamptz not null,
  hits          int not null default 1,
  primary key (key, window_start)
);

-- Soma uma requisição na janela atual e devolve o total (atômico).
create or replace function private.hit_rate_limit(p_key text, p_window_seconds int)
returns int language sql volatile security definer set search_path = '' as $$
  insert into public.rate_limit_hits as r (key, window_start, hits)
  values (p_key, to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds), 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits
$$;
