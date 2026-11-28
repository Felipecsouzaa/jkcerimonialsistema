  -- Etapa 3C: anexos pelo app, tarefa automática ao cliente escolher fornecedor,
  -- link do fornecedor (funções públicas que validam o token) e modelos de planejamento.
  
  -- 1. Anexos (bucket privado): quem trabalha no evento envia e apaga.
  --    Caminho: '<org_id>/<event_id>/tarefas/<task_id>/<arquivo>'.
  create policy "anexos: enviar"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'attachments' and private.can_write_event_path(name));
  
  create policy "anexos: apagar"
    on storage.objects for delete to authenticated
    using (bucket_id = 'attachments' and private.can_write_event_path(name));
  
  -- 2. Cliente (ou a JK) marcou "escolhido pelo cliente": cria a tarefa "Fechar contrato com X".
  create or replace function private.task_on_supplier_chosen() returns trigger
  language plpgsql security definer set search_path = '' as $$
  declare
    v_name text;
    v_phase uuid;
    v_event date;
    v_title text;
  begin
    if new.status <> 'escolhido_pelo_cliente' or (tg_op = 'UPDATE' and old.status = new.status) then
      return new;
    end if;
    select s.name into v_name from public.suppliers s where s.id = new.supplier_id;
    v_title := 'Fechar contrato com ' || v_name;
    if exists (select 1 from public.event_tasks t where t.event_id = new.event_id and t.title = v_title) then
      return new;
    end if;
    select e.event_date into v_event from public.events e where e.id = new.event_id;
    select ph.id into v_phase from public.event_phases ph
     where ph.event_id = new.event_id and ph.name ilike 'fornecedores%' order by ph.sort limit 1;
    insert into public.event_tasks (event_id, org_id, phase_id, title, description, due_date, assignee_type,
                                    assignee_event_supplier_id, supplier_category_id, visible_to_host, sort)
    values (new.event_id, new.org_id, v_phase, v_title,
            'O cliente escolheu este fornecedor. Combinar valores, assinar o contrato e marcar como contratado.',
            least(current_date + 7, v_event), 'jk', new.id, new.category_id, true, 999);
    return new;
  end $$;
  
  create trigger event_suppliers_chosen_task after insert or update of status on public.event_suppliers
    for each row execute function private.task_on_supplier_chosen();
  
  -- 3. Link do fornecedor (/f/<token>): funções públicas. Recebem o token, calculam o hash
  --    e devolvem SÓ o que é dele: dados do evento, horário, contato da JK e os blocos do roteiro.
  create or replace function public.supplier_portal(p_token text)
  returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
  declare
    es public.event_suppliers;
    ev public.events;
    v jsonb;
  begin
    if p_token is null or length(p_token) <> 43 then
      return null;
    end if;
    select * into es from public.event_suppliers
     where token_hash = extensions.digest(p_token, 'sha256') and status = 'contratado';
    if not found then
      return null;
    end if;
    select * into ev from public.events where id = es.event_id and status <> 'cancelado';
    if not found then
      return null;
    end if;
  
    select jsonb_build_object(
      'supplier', (select s.name from public.suppliers s where s.id = es.supplier_id),
      'event', jsonb_build_object(
        'title', ev.title, 'date', ev.event_date, 'start_time', ev.start_time,
        'venue_name', ev.venue_name, 'venue_address', ev.venue_address, 'venue_map_url', ev.venue_map_url),
      'arrival_time', es.arrival_time,
      'departure_time', es.departure_time,
      'notes', es.notes_for_supplier,
      'acknowledged_at', es.acknowledged_at,
      -- Contato da JK no dia: primeira pessoa escalada com telefone; senão, a administradora.
      'jk_contact', coalesce(
        (select jsonb_build_object('name', p.full_name, 'phone', p.phone)
           from public.event_staff st join public.profiles p on p.id = st.profile_id
          where st.event_id = ev.id and p.phone is not null order by st.created_at limit 1),
        (select jsonb_build_object('name', p.full_name, 'phone', p.phone)
           from public.profiles p where p.org_id = ev.org_id and p.role = 'admin' and p.active
          order by p.phone is null, p.created_at limit 1)),
      'blocks', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'starts_at', d.starts_at, 'ends_at', d.ends_at, 'title', d.title,
                 'description', d.description, 'location', d.location)
               order by d.starts_at, d.sort)
          from public.day_schedule_items d
          join public.day_item_suppliers dis on dis.item_id = d.id and dis.event_supplier_id = es.id
         where d.visible_to_suppliers), '[]'::jsonb)
    ) into v;
    return v;
  end $$;
  
  create or replace function public.supplier_acknowledge(p_token text)
  returns timestamptz
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v timestamptz;
  begin
    if p_token is null or length(p_token) <> 43 then
      return null;
    end if;
    update public.event_suppliers
       set acknowledged_at = coalesce(acknowledged_at, now())
     where token_hash = extensions.digest(p_token, 'sha256') and status = 'contratado'
    returning acknowledged_at into v;
    return v;
  end $$;
  
  revoke execute on function public.supplier_portal(text) from public;
  revoke execute on function public.supplier_acknowledge(text) from public;
  grant execute on function public.supplier_portal(text) to anon, authenticated;
  grant execute on function public.supplier_acknowledge(text) to anon, authenticated;
  
  -- 4. Modelos de planejamento (primeira versão, a partir dos serviços do site).
  --    Só cria se a org JK ainda não tiver modelos. Editáveis em Configurações.
  create or replace function private.seed_plan_templates(v_org uuid) returns int
  language plpgsql security definer set search_path = '' as $$
  declare
    v_tpl uuid;
    v_count int := 0;
    r record;
    all_services public.service_type[] := '{assessoria,cerimonial,completo}';
    planning public.service_type[] := '{assessoria,completo}';
  begin
    if v_org is null or exists (select 1 from public.plan_templates where org_id = v_org) then
      return 0;
    end if;
  
    -- (tipo, nome do modelo, fase, ordem da fase, título, dias antes, responsável, categoria, serviços, visível, marco)
    for r in
      select * from (values
        -- Casamento
        ('casamento','Casamento','Planejamento',1,'Reunião inicial',300,'jk',null,'all',true,true),
        ('casamento','Casamento','Planejamento',1,'Definir orçamento',280,'cliente',null,'plan',true,false),
        ('casamento','Casamento','Planejamento',1,'Cronograma geral aprovado',270,'jk',null,'plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher o espaço',270,'cliente','espaco','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher fotógrafo',240,'cliente','fotografia','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher filmagem',230,'cliente','filmagem','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher buffet',210,'cliente','buffet','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher decoração',180,'cliente','decoracao','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher som e DJ ou banda',180,'cliente','som-e-dj','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Escolher bolo e doces',150,'cliente','bolo-e-doces','plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Contratos assinados com os fornecedores',120,'jk',null,'plan',true,false),
        ('casamento','Casamento','Fornecedores',2,'Conferência dos serviços contratados',30,'jk',null,'all',true,false),
        ('casamento','Casamento','Visitas',3,'Visita ao espaço',200,'jk',null,'plan',true,true),
        ('casamento','Casamento','Visitas',3,'Ensaio fotográfico',90,'cliente','fotografia','plan',true,true),
        ('casamento','Casamento','Visitas',3,'Prova do traje',60,'cliente','vestido-traje','plan',true,true),
        ('casamento','Casamento','Convidados',4,'Lista de convidados fechada',75,'cliente',null,'all',true,false),
        ('casamento','Casamento','Convidados',4,'Convites enviados',60,'jk',null,'all',true,false),
        ('casamento','Casamento','Convidados',4,'Confirmações encerradas',15,'jk',null,'all',true,false),
        ('casamento','Casamento','Reta final',5,'Roteiro do dia aprovado',10,'cliente',null,'all',true,false),
        ('casamento','Casamento','Reta final',5,'Reunião final com fornecedores',7,'jk',null,'all',true,false),
        ('casamento','Casamento','Reta final',5,'Ensaio do cortejo',3,'jk',null,'all',true,true),
        ('casamento','Casamento','Grande dia',6,'O grande dia',0,'jk',null,'all',true,true),
        ('casamento','Casamento','Encerramento',7,'Avaliar os fornecedores',-3,'jk',null,'all',false,false),
        ('casamento','Casamento','Encerramento',7,'Agradecimento e depoimento',-7,'jk',null,'all',true,false),
        -- 15 anos
        ('15_anos','15 anos','Planejamento',1,'Reunião inicial',240,'jk',null,'all',true,true),
        ('15_anos','15 anos','Planejamento',1,'Definir orçamento e tema',220,'cliente',null,'plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Escolher o espaço',210,'cliente','espaco','plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Escolher fotógrafo e filmagem',180,'cliente','fotografia','plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Escolher buffet',170,'cliente','buffet','plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Escolher decoração',150,'cliente','decoracao','plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Escolher DJ e iluminação',150,'cliente','som-e-dj','plan',true,false),
        ('15_anos','15 anos','Fornecedores',2,'Contratos assinados com os fornecedores',100,'jk',null,'plan',true,false),
        ('15_anos','15 anos','Visitas',3,'Visita ao espaço',160,'jk',null,'plan',true,true),
        ('15_anos','15 anos','Visitas',3,'Ensaio fotográfico',60,'cliente','fotografia','plan',true,true),
        ('15_anos','15 anos','Visitas',3,'Prova do vestido',45,'cliente','vestido-traje','plan',true,true),
        ('15_anos','15 anos','Convidados',4,'Lista de convidados fechada',60,'cliente',null,'all',true,false),
        ('15_anos','15 anos','Convidados',4,'Convites enviados',45,'jk',null,'all',true,false),
        ('15_anos','15 anos','Convidados',4,'Confirmações encerradas',15,'jk',null,'all',true,false),
        ('15_anos','15 anos','Reta final',5,'Roteiro da festa aprovado',10,'cliente',null,'all',true,false),
        ('15_anos','15 anos','Reta final',5,'Ensaio da valsa',5,'cliente',null,'all',true,true),
        ('15_anos','15 anos','Grande dia',6,'A festa',0,'jk',null,'all',true,true),
        ('15_anos','15 anos','Encerramento',7,'Avaliar os fornecedores',-3,'jk',null,'all',false,false),
        -- 1 ano
        ('1_ano','1 ano','Planejamento',1,'Reunião inicial e tema',120,'jk',null,'all',true,true),
        ('1_ano','1 ano','Fornecedores',2,'Escolher o espaço ou buffet infantil',100,'cliente','espaco','plan',true,false),
        ('1_ano','1 ano','Fornecedores',2,'Escolher decoração',90,'cliente','decoracao','plan',true,false),
        ('1_ano','1 ano','Fornecedores',2,'Escolher bolo e doces',60,'cliente','bolo-e-doces','plan',true,false),
        ('1_ano','1 ano','Fornecedores',2,'Escolher fotógrafo',60,'cliente','fotografia','plan',true,false),
        ('1_ano','1 ano','Convidados',4,'Lista de convidados fechada',40,'cliente',null,'all',true,false),
        ('1_ano','1 ano','Convidados',4,'Convites enviados',30,'jk',null,'all',true,false),
        ('1_ano','1 ano','Convidados',4,'Confirmações encerradas',7,'jk',null,'all',true,false),
        ('1_ano','1 ano','Reta final',5,'Roteiro da festa aprovado',7,'cliente',null,'all',true,false),
        ('1_ano','1 ano','Grande dia',6,'A festa',0,'jk',null,'all',true,true),
        -- Corporativo
        ('corporativo','Corporativo','Planejamento',1,'Reunião de briefing',90,'jk',null,'all',true,true),
        ('corporativo','Corporativo','Planejamento',1,'Orçamento aprovado pela empresa',80,'cliente',null,'plan',true,false),
        ('corporativo','Corporativo','Fornecedores',2,'Escolher o espaço',75,'cliente','espaco','plan',true,false),
        ('corporativo','Corporativo','Fornecedores',2,'Escolher buffet',60,'cliente','buffet','plan',true,false),
        ('corporativo','Corporativo','Fornecedores',2,'Som, iluminação e estrutura',45,'jk','som-e-dj','plan',true,false),
        ('corporativo','Corporativo','Convidados',4,'Lista de participantes',30,'cliente',null,'all',true,false),
        ('corporativo','Corporativo','Convidados',4,'Convites enviados',25,'jk',null,'all',true,false),
        ('corporativo','Corporativo','Reta final',5,'Roteiro e credenciamento aprovados',7,'cliente',null,'all',true,false),
        ('corporativo','Corporativo','Grande dia',6,'O evento',0,'jk',null,'all',true,true),
        ('corporativo','Corporativo','Encerramento',7,'Relatório final para a empresa',-5,'jk',null,'all',true,false)
      ) as t(event_type, tpl_name, phase_name, phase_order, title, days_before, assignee, cat_slug, svc, visible, milestone)
    loop
      select id into v_tpl from public.plan_templates where org_id = v_org and event_type = r.event_type::public.event_type;
      if v_tpl is null then
        insert into public.plan_templates (org_id, event_type, name) values (v_org, r.event_type::public.event_type, r.tpl_name)
        returning id into v_tpl;
      end if;
      insert into public.plan_template_items (org_id, template_id, phase_name, phase_order, title, days_before,
                                              default_assignee, supplier_category_id, services, visible_to_host,
                                              is_milestone, sort)
      values (v_org, v_tpl, r.phase_name, r.phase_order, r.title, r.days_before, r.assignee::public.assignee_type,
              (select c.id from public.supplier_categories c where c.org_id = v_org and c.slug = r.cat_slug),
              case when r.svc = 'plan' then planning else all_services end,
              r.visible, r.milestone,
              (select count(*) from public.plan_template_items i where i.template_id = v_tpl));
      v_count := v_count + 1;
    end loop;
    return v_count;
  end $$;
  
  select private.seed_plan_templates(id) from public.orgs where slug = 'jk-cerimonial';
