-- Gatilhos padrão em todas as tabelas de negócio:
--   <tabela>_touch : atualiza updated_at
--   <tabela>_org   : herda org_id do evento (tabelas com event_id)
-- Tabelas que já têm o gatilho (criado na própria migração) são puladas.

do $$
declare
  t record;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    if not exists (select 1 from pg_trigger
                   where tgrelid = format('public.%I', t.table_name)::regclass
                     and tgname = t.table_name || '_touch') then
      execute format(
        'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
        t.table_name || '_touch', t.table_name);
    end if;
  end loop;

  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'event_id'
      and c.table_name not in ('events')
  loop
    if not exists (select 1 from pg_trigger
                   where tgrelid = format('public.%I', t.table_name)::regclass
                     and tgname = t.table_name || '_org') then
      execute format(
        'create trigger %I before insert or update of event_id on public.%I for each row execute function private.set_org_from_event()',
        t.table_name || '_org', t.table_name);
    end if;
  end loop;
end $$;
