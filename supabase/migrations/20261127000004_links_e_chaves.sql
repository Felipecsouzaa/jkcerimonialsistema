-- Links públicos do anfitrião e chaves do site personalizado.
-- Tokens: 32 bytes aleatórios (base64url). Guardamos o SHA-256 (busca) e o token
-- cifrado com AES-256-GCM (chave fora do banco, TOKEN_ENCRYPTION_KEY), para a
-- Jaciara poder copiar o mesmo link de novo sem invalidar o que já foi enviado.

create table public.host_links (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.orgs(id),
  event_id      uuid not null references public.events(id) on delete cascade,
  token_hash    bytea not null unique check (length(token_hash) = 32),
  token_enc     bytea not null,
  active        boolean not null default true,
  expires_at    timestamptz,
  locked_at     timestamptz,   -- a partir daqui a lista de convidados fica travada
  last_used_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- No máximo um link ativo por evento.
create unique index host_links_one_active on public.host_links (event_id) where active;

create table public.embed_keys (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.orgs(id),
  event_id         uuid not null references public.events(id) on delete cascade,
  public_key       text not null unique,   -- pública por natureza: vai no HTML do site
  allowed_origins  text[] not null default '{}',
  active           boolean not null default true,
  last_used_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index embed_keys_event_idx on public.embed_keys (event_id);
