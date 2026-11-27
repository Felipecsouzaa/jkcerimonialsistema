-- Organizações (multi-empresa desde o início) e perfis de usuário.

create table public.orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  logo_path   text,
  colors      jsonb not null default '{}',
  -- retention_days, rsvp_default_days_before, site_url, whatsapp...
  settings    jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  org_id      uuid not null references public.orgs(id),
  full_name   text not null,
  email       text,
  phone       text check (phone ~ '^\+55\d{10,11}$'),
  role        public.user_role not null,
  avatar_path text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index profiles_org_idx on public.profiles (org_id);

-- Funções de contexto do usuário logado. SECURITY DEFINER para ler profiles
-- sem cair em recursão de RLS.
create or replace function private.current_org() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = auth.uid() and active
$$;

create or replace function private.current_user_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin')
$$;

-- Só a admin muda papel, organização ou ativo de um perfil.
-- (auth.uid() nulo = chave de serviço / seed: permitido.)
create or replace function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_admin()
     and (new.role is distinct from old.role
          or new.org_id is distinct from old.org_id
          or new.active is distinct from old.active) then
    raise exception 'apenas a administradora pode alterar papel, organização ou status';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_update();
create trigger orgs_touch before update on public.orgs
  for each row execute function private.touch_updated_at();
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
