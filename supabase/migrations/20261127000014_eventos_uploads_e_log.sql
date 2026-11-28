-- Etapa 3: upload da capa pelo app (sem chave de serviço), log de atividade
-- escrito pelo próprio usuário e contagem de confirmações por evento.

-- 1. Storage: quem trabalha no evento envia e troca as imagens dele.
--    Caminho obrigatório: '<org_id>/<event_id>/<arquivo>'.
create or replace function private.can_write_event_path(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_name, '/', 1) = private.current_org()::text
     and private.can_work_event(private.path_event_id(p_name))
$$;
grant execute on function private.can_write_event_path(text) to authenticated;

create policy "imagens do evento: enviar"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('event-originals', 'event-public') and private.can_write_event_path(name));

create policy "imagens do evento: trocar"
  on storage.objects for update to authenticated
  using (bucket_id in ('event-originals', 'event-public') and private.can_write_event_path(name))
  with check (bucket_id in ('event-originals', 'event-public') and private.can_write_event_path(name));

create policy "imagens do evento: apagar"
  on storage.objects for delete to authenticated
  using (bucket_id in ('event-originals', 'event-public') and private.can_write_event_path(name));

-- 2. Log de atividade: admin e equipe registram as próprias ações.
--    (anfitrião, convidado e fornecedor continuam só pelo servidor.)
create policy activity_log_insert on public.activity_log for insert to authenticated
  with check (
    org_id = private.current_org()
    and actor_profile = auth.uid()
    and actor_type in ('admin', 'equipe')
    and (event_id is null or private.can_work_event(event_id))
  );

-- 3. Confirmações por evento (para as barras do Início e da lista).
--    SECURITY INVOKER: só conta convidados que o usuário pode ver.
create or replace function public.event_rsvp_counts(p_events uuid[])
returns table (event_id uuid, total int, confirmed int, pending int, declined int)
language sql stable security invoker set search_path = '' as $$
  select g.event_id,
         count(*)::int,
         count(*) filter (where g.rsvp_status = 'confirmado')::int,
         count(*) filter (where g.rsvp_status = 'pendente')::int,
         count(*) filter (where g.rsvp_status = 'recusado')::int
  from public.guests g
  where g.event_id = any (p_events)
  group by g.event_id
$$;
revoke execute on function public.event_rsvp_counts(uuid[]) from public, anon;
grant execute on function public.event_rsvp_counts(uuid[]) to authenticated;
