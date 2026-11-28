-- =====================================================================
-- Exemplo de DEMONSTRAÇÃO (Etapa 3C): casamento Mariana & Pedro completo.
--   * planejamento gerado pelo modelo de casamento (algumas tarefas já concluídas)
--   * 4 fornecedores contratados com horário de chegada e contato no dia
--   * roteiro do dia com os fornecedores em cada bloco
--   * um comentário e um pedido de mudança de data do cliente
-- Pode rodar mais de uma vez: o que já existe não é duplicado.
-- Rodar no SQL Editor do Supabase DEPOIS da migração 16.
-- =====================================================================
do $$
declare
  v_org uuid := '00000000-0000-4000-8000-00000000a001';
  v_event uuid := '00000000-0000-4000-8000-00000000e001';
  v_tpl uuid;
  v_foto uuid; v_buffet uuid; v_deco uuid; v_dj uuid;
  es_foto uuid; es_buffet uuid; es_deco uuid; es_dj uuid;
  v_item uuid;
  v_task uuid;
  r record;
begin
  if not exists (select 1 from public.events where id = v_event) then
    raise notice 'Evento de exemplo não encontrado.';
    return;
  end if;

  -- Fornecedores do catálogo (cria os que faltarem)
  select id into v_foto from public.suppliers where org_id = v_org and name ilike 'Foto Lume%' limit 1;
  if v_foto is null then
    insert into public.suppliers (org_id, category_id, name, contact_name, whatsapp, instagram, cities, preferred)
    values (v_org, (select id from public.supplier_categories where org_id = v_org and slug = 'fotografia'),
            'Foto Lume (teste)', 'Lucas', '+5598991110001', 'fotolume', '{São Luís}', true)
    returning id into v_foto;
  end if;

  select id into v_buffet from public.suppliers where org_id = v_org and name = 'Buffet Sabor & Arte (teste)';
  if v_buffet is null then
    insert into public.suppliers (org_id, category_id, name, contact_name, whatsapp, instagram, cities)
    values (v_org, (select id from public.supplier_categories where org_id = v_org and slug = 'buffet'),
            'Buffet Sabor & Arte (teste)', 'Dona Rita', '+5598991110002', 'saborearte', '{São Luís,São José de Ribamar}')
    returning id into v_buffet;
    insert into public.supplier_private (supplier_id, org_id, price_range, rating) values (v_buffet, v_org, 'R$ 120 a 160 por pessoa', 5);
  end if;

  select id into v_deco from public.suppliers where org_id = v_org and name = 'Decoração Flor de Lis (teste)';
  if v_deco is null then
    insert into public.suppliers (org_id, category_id, name, contact_name, whatsapp, instagram, cities, preferred)
    values (v_org, (select id from public.supplier_categories where org_id = v_org and slug = 'decoracao'),
            'Decoração Flor de Lis (teste)', 'Carla', '+5598991110003', 'flordelis.decor', '{São Luís}', true)
    returning id into v_deco;
    insert into public.supplier_private (supplier_id, org_id, price_range, rating) values (v_deco, v_org, 'R$ 15 a 25 mil', 4);
  end if;

  select id into v_dj from public.suppliers where org_id = v_org and name = 'DJ Batida Certa (teste)';
  if v_dj is null then
    insert into public.suppliers (org_id, category_id, name, contact_name, whatsapp, instagram, cities)
    values (v_org, (select id from public.supplier_categories where org_id = v_org and slug = 'som-e-dj'),
            'DJ Batida Certa (teste)', 'DJ Thiago', '+5598991110004', 'batidacerta', '{São Luís,Raposa}')
    returning id into v_dj;
  end if;

  -- Planejamento pelo modelo (se ainda não existir)
  if not exists (select 1 from public.event_tasks where event_id = v_event and template_item_id is not null) then
    select id into v_tpl from public.plan_templates where org_id = v_org and event_type = 'casamento' and active limit 1;
    perform public.create_plan_from_template(v_event, v_tpl);
    -- O que já passou está feito, menos duas tarefas (para mostrar "atrasada").
    update public.event_tasks set status = 'concluida'
     where event_id = v_event and days_before >= 180 and title <> 'Escolher bolo e doces';
    update public.event_tasks set status = 'em_andamento' where event_id = v_event and title = 'Ensaio fotográfico';
    update public.event_tasks set status = 'aguardando_cliente' where event_id = v_event and title = 'Lista de convidados fechada';
  end if;

  -- Fornecedores no evento: os 4 contratados
  for r in
    select * from (values
      (v_foto,   '15:30'::time, '02:30'::time, 'Lucas (fotógrafo)', '+5598991110001', 'Making of no camarim às 17h30. Fotos protocolares logo após a cerimônia.'),
      (v_buffet, '14:00'::time, '03:00'::time, 'Dona Rita',         '+5598991110002', 'Serviço de mesa a partir das 20h. Bolo às 21h30.'),
      (v_deco,   '09:00'::time, '17:00'::time, 'Carla',             '+5598991110003', 'Desmontagem no dia seguinte, às 10h.'),
      (v_dj,     '16:00'::time, '02:30'::time, 'DJ Thiago',         '+5598991110004', 'Som da cerimônia ao ar livre + pista. Lista de músicas do cortejo enviada por e-mail.')
    ) as t(supplier_id, arrival, departure, contact, phone, notes)
  loop
    insert into public.event_suppliers (event_id, supplier_id, category_id, status, arrival_time, departure_time,
                                        day_contact_name, day_contact_phone, notes_for_supplier, note_for_host)
    values (v_event, r.supplier_id, (select category_id from public.suppliers where id = r.supplier_id), 'contratado',
            r.arrival, r.departure, r.contact, r.phone, r.notes, 'Parceiro de confiança da JK.')
    on conflict (event_id, supplier_id) do update
      set status = 'contratado', arrival_time = excluded.arrival_time, departure_time = excluded.departure_time,
          day_contact_name = excluded.day_contact_name, day_contact_phone = excluded.day_contact_phone,
          notes_for_supplier = excluded.notes_for_supplier;
  end loop;
  select id into es_foto from public.event_suppliers where event_id = v_event and supplier_id = v_foto;
  select id into es_buffet from public.event_suppliers where event_id = v_event and supplier_id = v_buffet;
  select id into es_deco from public.event_suppliers where event_id = v_event and supplier_id = v_deco;
  select id into es_dj from public.event_suppliers where event_id = v_event and supplier_id = v_dj;

  insert into public.event_supplier_private (event_supplier_id, org_id, agreed_value, value_visible_to_host)
  values (es_foto, v_org, 6500, false), (es_buffet, v_org, 28800, true), (es_deco, v_org, 19500, false), (es_dj, v_org, 3800, false)
  on conflict (event_supplier_id) do nothing;

  -- Roteiro do dia (se ainda não existir)
  if not exists (select 1 from public.day_schedule_items where event_id = v_event) then
    for r in
      select * from (values
        (10, '15:00'::time, '17:00'::time, 'Montagem', 'Decoração finaliza o altar e as mesas; buffet monta a cozinha.', 'Salão e área externa', 'fornecedores', array[es_deco, es_buffet]),
        (20, '17:30'::time, '18:15'::time, 'Noiva no camarim', 'Making of e últimos retoques.', 'Camarim', 'cerimonial', array[es_foto]),
        (30, '18:30'::time, '19:15'::time, 'Cerimônia', 'Entrada dos padrinhos, do noivo e da noiva.', 'Jardim', 'cerimonial', array[es_foto, es_dj]),
        (40, '18:55'::time, '19:05'::time, 'Cortejo', 'Daminhas e pajens antes da noiva. Música: Canon in D.', 'Jardim', 'cerimonial', array[es_dj, es_foto]),
        (50, '19:20'::time, '19:50'::time, 'Fotos protocolares', 'Família da noiva, família do noivo, padrinhos.', 'Jardim', 'cerimonial', array[es_foto]),
        (60, '20:00'::time, '20:10'::time, 'Entrada dos noivos na recepção', null, 'Salão', 'convidados', array[es_dj, es_foto]),
        (70, '21:30'::time, '21:45'::time, 'Bolo', 'Corte do bolo e brinde.', 'Mesa do bolo', 'convidados', array[es_buffet, es_foto]),
        (80, '22:00'::time, '22:10'::time, 'Valsa', null, 'Pista', 'convidados', array[es_dj, es_foto]),
        (90, '02:00'::time, null, 'Encerramento', 'Últimas músicas e saída dos noivos.', 'Salão', 'cerimonial', array[es_dj, es_buffet])
      ) as t(sort, starts, ends, title, description, location, track, suppliers)
    loop
      insert into public.day_schedule_items (event_id, starts_at, ends_at, title, description, location, track, sort)
      values (v_event, r.starts, r.ends, r.title, r.description, r.location, r.track::public.schedule_track, r.sort)
      returning id into v_item;
      insert into public.day_item_suppliers (event_id, item_id, event_supplier_id)
      select v_event, v_item, unnest(r.suppliers);
    end loop;
  end if;

  -- Comentário e pedido de mudança de data feitos pelo cliente
  select id into v_task from public.event_tasks where event_id = v_event and title = 'Prova do traje' limit 1;
  if v_task is not null and not exists (select 1 from public.task_change_requests where task_id = v_task) then
    insert into public.task_comments (event_id, task_id, author_type, author_name, body)
    values (v_event, v_task, 'anfitriao', 'Mariana', 'A costureira só consegue na semana seguinte. Dá para mudar?');
    insert into public.task_change_requests (event_id, task_id, field, current_value, suggested_value, reason, requested_by_name)
    select v_event, v_task, 'due_date', t.due_date::text, (t.due_date + 7)::text, 'Agenda da costureira', 'Mariana'
      from public.event_tasks t where t.id = v_task;
  end if;

  raise notice 'Casamento de exemplo pronto.';
end $$;
