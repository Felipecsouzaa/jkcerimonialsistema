-- Buckets de arquivos.
-- Caminho padrão: '<org_id>/<event_id>/<arquivo>' (fornecedores: '<org_id>/fornecedores/<supplier_id>/...').
-- Uploads passam pelo servidor (que gera WebP 1600 px e miniatura 400 px) com a chave de serviço;
-- as policies abaixo cobrem leitura direta pelo app logado.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('event-originals', 'event-originals', false, 20971520, array['image/jpeg','image/png','image/webp','image/heic']),
  ('event-public',    'event-public',    true,  5242880,  array['image/webp']),
  ('attachments',     'attachments',     false, 26214400, null),
  ('supplier-media',  'supplier-media',  true,  5242880,  array['image/webp'])
on conflict (id) do nothing;

-- UUID do 2º segmento do caminho, ou null se não for UUID.
create or replace function private.path_event_id(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 2)::uuid end
$$;
grant execute on function private.path_event_id(text) to authenticated;

create policy "originais: quem trabalha no evento le"
  on storage.objects for select to authenticated
  using (bucket_id = 'event-originals' and private.can_work_event(private.path_event_id(name)));

create policy "anexos: quem trabalha no evento le"
  on storage.objects for select to authenticated
  using (bucket_id = 'attachments'
         and (private.can_work_event(private.path_event_id(name))
              or (split_part(name, '/', 1) = private.current_org()::text and private.is_admin())));
