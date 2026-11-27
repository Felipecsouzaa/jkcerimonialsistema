-- Extensões, schema privado e tipos (enums) do JK Gestão.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm  with schema extensions;

-- Funções auxiliares ficam em "private": não são expostas pela API REST.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.user_role             as enum ('admin','equipe','parceiro');
create type public.event_type            as enum ('casamento','15_anos','1_ano','aniversario','corporativo','outro');
create type public.event_status          as enum ('orcamento','contratado','em_planejamento','realizado','cancelado');
create type public.service_type          as enum ('assessoria','cerimonial','completo');
create type public.host_role             as enum ('noiva','noivo','debutante','responsavel','empresa','outro');
create type public.invite_style          as enum ('classico','romantico','festa','infantil','corporativo');
create type public.send_status           as enum ('nao_enviado','enviado','visualizado');
create type public.age_range             as enum ('adulto','crianca_0_5','crianca_6_12');
create type public.guest_side            as enum ('noiva','noivo','anfitriao','empresa');
create type public.rsvp_status           as enum ('pendente','confirmado','recusado');
create type public.rsvp_origin           as enum ('convite','site_evento','site_externo','anfitriao','admin');
create type public.task_status           as enum ('a_fazer','em_andamento','aguardando_cliente','concluida');
create type public.assignee_type         as enum ('jk','equipe','cliente','fornecedor');
create type public.request_status        as enum ('pendente','aceito','recusado');
create type public.event_supplier_status as enum ('indicado','escolhido_pelo_cliente','contratado','descartado');
create type public.actor_type            as enum ('admin','equipe','parceiro','anfitriao','convidado','fornecedor','sistema');
create type public.schedule_track        as enum ('cerimonial','fornecedores','convidados');

-- unaccent IMMUTABLE: exigido por coluna gerada e índice da busca por nome.
create or replace function private.immutable_unaccent(text) returns text
language sql immutable parallel safe strict set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, $1)
$$;

-- Texto normalizado para busca: sem acento, minúsculo, espaços simples.
create or replace function private.search_text(text) returns text
language sql immutable parallel safe strict set search_path = '' as $$
  select regexp_replace(lower(private.immutable_unaccent($1)), '\s+', ' ', 'g')
$$;

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
