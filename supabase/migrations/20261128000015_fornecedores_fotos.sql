-- Etapa 3B: a admin envia as fotos do portfólio dos fornecedores pelo app.
-- Caminho obrigatório: '<org_id>/fornecedores/<supplier_id>/<arquivo>'.

create or replace function private.can_write_supplier_path(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_name, '/', 1) = private.current_org()::text
     and split_part(p_name, '/', 2) = 'fornecedores'
     and private.is_admin()
     and exists (
       select 1 from public.suppliers s
       where s.id::text = split_part(p_name, '/', 3) and s.org_id = private.current_org()
     )
$$;
grant execute on function private.can_write_supplier_path(text) to authenticated;

create policy "fornecedores: enviar fotos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'supplier-media' and private.can_write_supplier_path(name));

create policy "fornecedores: trocar fotos"
  on storage.objects for update to authenticated
  using (bucket_id = 'supplier-media' and private.can_write_supplier_path(name))
  with check (bucket_id = 'supplier-media' and private.can_write_supplier_path(name));

create policy "fornecedores: apagar fotos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'supplier-media' and private.can_write_supplier_path(name));

-- O fornecedor do evento precisa ser da categoria informada (evita grade bagunçada).
create or replace function private.check_event_supplier_category() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.category_id = new.category_id) then
    new.category_id := (select s.category_id from public.suppliers s where s.id = new.supplier_id);
  end if;
  return new;
end $$;
create trigger zy_event_suppliers_category before insert or update of supplier_id, category_id on public.event_suppliers
  for each row execute function private.check_event_supplier_category();

-- Marca quando o cliente escolheu / quando foi contratado.
create or replace function private.event_supplier_status_dates() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'escolhido_pelo_cliente' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    new.chosen_at := coalesce(new.chosen_at, now());
  end if;
  return new;
end $$;
create trigger event_suppliers_status_dates before insert or update of status on public.event_suppliers
  for each row execute function private.event_supplier_status_dates();
