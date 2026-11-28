-- Etapa 5: área do anfitrião (/a/<token>).
-- O anfitrião não tem login: cada função abaixo recebe o token do link, confere o hash
-- (link ativo, não expirado, evento não cancelado) e só então lê ou grava, SEMPRE
-- limitado ao evento daquele link. O papel anônimo continua sem acesso às tabelas.

-- Evento do link (ou erro). p_for_edit: recusa se a lista estiver travada.
create or replace function private.host_event(p_token text, p_for_edit boolean default false)
returns public.events
language plpgsql stable security definer set search_path = '' as $$
declare
  hl public.host_links;
  ev public.events;
begin
  if p_token is null or length(p_token) <> 43 then
    raise exception 'link_invalido';
  end if;
  select * into hl from public.host_links
   where token_hash = extensions.digest(p_token, 'sha256') and active
     and (expires_at is null or expires_at > now());
  if not found then
    raise exception 'link_invalido';
  end if;
  select * into ev from public.events where id = hl.event_id and status <> 'cancelado';
  if not found then
    raise exception 'link_invalido';
  end if;
  if p_for_edit and hl.locked_at is not null and hl.locked_at <= now() then
    raise exception 'lista_travada';
  end if;
  return ev;
end $$;

create or replace function private.host_log(p_event public.events, p_action text, p_entity uuid, p_data jsonb default '{}')
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.activity_log (org_id, event_id, actor_type, actor_label, action, entity_id, data)
  values (p_event.org_id, p_event.id, 'anfitriao', 'Anfitrião', p_action, p_entity, coalesce(p_data, '{}'));
$$;

-- ---------- visão geral ----------
create or replace function public.host_portal(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ev public.events;
  hl public.host_links;
begin
  ev := private.host_event(p_token);
  select * into hl from public.host_links where token_hash = extensions.digest(p_token, 'sha256');
  return jsonb_build_object(
    'event', jsonb_build_object(
      'title', ev.title, 'type', ev.type, 'date', ev.event_date, 'start_time', ev.start_time,
      'venue_name', ev.venue_name, 'venue_address', ev.venue_address, 'rsvp_deadline', ev.rsvp_deadline,
      'guest_limit', ev.guest_limit, 'cover', ev.cover_public_path, 'host_can_send', ev.host_can_send),
    'hosts', coalesce((select jsonb_agg(h.name order by h.sort) from public.event_hosts h where h.event_id = ev.id), '[]'::jsonb),
    'locked_at', hl.locked_at,
    'locked', hl.locked_at is not null and hl.locked_at <= now(),
    'counts', (select jsonb_build_object(
        'people', count(*), 'groups', count(distinct g.group_id),
        'confirmed', count(*) filter (where g.rsvp_status = 'confirmado'),
        'pending', count(*) filter (where g.rsvp_status = 'pendente'),
        'declined', count(*) filter (where g.rsvp_status = 'recusado'),
        'children', count(*) filter (where g.age_range <> 'adulto'))
      from public.guests g where g.event_id = ev.id),
    'jk', (select jsonb_build_object(
             'name', o.name,
             -- WhatsApp da JK: o das configurações; se não houver, o da administradora.
             'whatsapp', coalesce(o.settings->>'whatsapp',
                                  (select p.phone from public.profiles p
                                    where p.org_id = o.id and p.role = 'admin' and p.active and p.phone is not null
                                    order by p.created_at limit 1)),
             'site', o.settings->>'site_url')
             from public.orgs o where o.id = ev.org_id)
  );
end $$;

-- ---------- convidados ----------
create or replace function public.host_guest_groups(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', g.id, 'name', g.name, 'max_seats', g.max_seats, 'contact_phone', g.contact_phone,
      'side', g.side, 'send_status', g.send_status,
      'people', coalesce((select jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'phone', p.phone, 'age_range', p.age_range,
          'notes', p.notes, 'rsvp_status', p.rsvp_status) order by p.sort, p.created_at)
        from public.guests p where p.group_id = g.id), '[]'::jsonb))
      order by g.sort, g.created_at)
    from public.guest_groups g where g.event_id = ev.id), '[]'::jsonb);
end $$;

-- Cria ou atualiza um convite com as pessoas. Para convite novo, o servidor já manda o
-- token do convite individual (hash e cifrado, em hexadecimal).
create or replace function public.host_save_group(p_token text, p_group jsonb)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
  v_id uuid := nullif(p_group->>'id', '')::uuid;
  v_people jsonb := coalesce(p_group->'people', '[]'::jsonb);
  v_count int := jsonb_array_length(coalesce(p_group->'people', '[]'::jsonb));
  p jsonb;
  i int := 0;
  keep uuid[] := '{}';
begin
  ev := private.host_event(p_token, true);
  if v_count = 0 then
    raise exception 'convite_sem_pessoas';
  end if;

  if v_id is null then
    insert into public.guest_groups (event_id, name, max_seats, contact_phone, side, token_hash, token_enc, created_by_type, sort)
    values (ev.id, p_group->>'name', greatest(coalesce((p_group->>'max_seats')::int, v_count), v_count),
            nullif(p_group->>'contact_phone', ''), nullif(p_group->>'side', '')::public.guest_side,
            decode(p_group->>'token_hash', 'hex'), decode(p_group->>'token_enc', 'hex'), 'anfitriao',
            coalesce((select max(sort) from public.guest_groups where event_id = ev.id), 0) + 1)
    returning id into v_id;
  else
    update public.guest_groups
       set name = p_group->>'name',
           max_seats = greatest(coalesce((p_group->>'max_seats')::int, v_count), v_count),
           contact_phone = nullif(p_group->>'contact_phone', ''),
           side = nullif(p_group->>'side', '')::public.guest_side
     where id = v_id and event_id = ev.id;
    if not found then
      raise exception 'convite_nao_encontrado';
    end if;
  end if;

  for p in select * from jsonb_array_elements(v_people) loop
    if nullif(p->>'id', '') is not null then
      update public.guests
         set name = p->>'name', phone = nullif(p->>'phone', ''),
             age_range = coalesce(nullif(p->>'age_range', ''), 'adulto')::public.age_range,
             notes = nullif(p->>'notes', ''), sort = i
       where id = (p->>'id')::uuid and group_id = v_id;
      keep := keep || (p->>'id')::uuid;
    else
      insert into public.guests (event_id, group_id, name, phone, age_range, notes, side, sort)
      values (ev.id, v_id, p->>'name', nullif(p->>'phone', ''),
              coalesce(nullif(p->>'age_range', ''), 'adulto')::public.age_range,
              nullif(p->>'notes', ''), nullif(p_group->>'side', '')::public.guest_side, i)
      returning array_append(keep, id) into keep;
    end if;
    i := i + 1;
  end loop;
  delete from public.guests where group_id = v_id and not (id = any (keep));

  perform private.host_log(ev, 'anfitriao.convite', v_id, jsonb_build_object('nome', p_group->>'name', 'pessoas', v_count));
  return v_id;
end $$;

create or replace function public.host_delete_group(p_token text, p_group_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
  v_name text;
begin
  ev := private.host_event(p_token, true);
  delete from public.guest_groups where id = p_group_id and event_id = ev.id returning name into v_name;
  if v_name is not null then
    perform private.host_log(ev, 'anfitriao.convite_excluido', null, jsonb_build_object('nome', v_name));
  end if;
end $$;

-- ---------- planejamento (só o que é visível ao cliente) ----------
create or replace function public.host_plan(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  return jsonb_build_object(
    'event_date', ev.event_date,
    'phases', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'name', ph.name) order by ph.sort)
                          from public.event_phases ph where ph.event_id = ev.id), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'phase_id', t.phase_id, 'title', t.title, 'description', t.description,
        'due_date', t.due_date, 'status', t.status, 'assignee_type', t.assignee_type,
        'host_can_complete', t.host_can_complete, 'is_milestone', t.is_milestone,
        'supplier', (select s.name from public.event_suppliers es join public.suppliers s on s.id = es.supplier_id
                      where es.id = t.assignee_event_supplier_id),
        'comments', (select count(*) from public.task_comments c where c.task_id = t.id),
        'pending_request', exists (select 1 from public.task_change_requests r where r.task_id = t.id and r.status = 'pendente'))
        order by t.due_date nulls last, t.sort)
      from public.event_tasks t where t.event_id = ev.id and t.visible_to_host), '[]'::jsonb)
  );
end $$;

create or replace function public.host_task(p_token text, p_task_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  if not exists (select 1 from public.event_tasks where id = p_task_id and event_id = ev.id and visible_to_host) then
    raise exception 'tarefa_nao_encontrada';
  end if;
  return jsonb_build_object(
    'comments', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'author', coalesce(c.author_name, 'JK'), 'from_host', c.author_type = 'anfitriao',
        'body', c.body, 'suggested_due_date', c.suggested_due_date, 'created_at', c.created_at) order by c.created_at)
      from public.task_comments c where c.task_id = p_task_id), '[]'::jsonb),
    'attachments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.created_at)
      from public.attachments a where a.task_id = p_task_id and a.visible_to_host), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
        'field', r.field, 'suggested_value', r.suggested_value, 'status', r.status, 'created_at', r.created_at)
        order by r.created_at desc)
      from public.task_change_requests r where r.task_id = p_task_id), '[]'::jsonb)
  );
end $$;

create or replace function public.host_set_task_done(p_token text, p_task_id uuid, p_done boolean)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  update public.event_tasks
     set status = case when p_done then 'concluida' else 'a_fazer' end::public.task_status
   where id = p_task_id and event_id = ev.id and visible_to_host and host_can_complete;
  if not found then
    raise exception 'tarefa_nao_permitida';
  end if;
  perform private.host_log(ev, case when p_done then 'tarefa.concluida' else 'tarefa.reaberta' end, p_task_id);
end $$;

create or replace function public.host_comment(p_token text, p_task_id uuid, p_name text, p_body text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  if length(trim(coalesce(p_body, ''))) = 0 or length(p_body) > 2000 then
    raise exception 'comentario_invalido';
  end if;
  if not exists (select 1 from public.event_tasks where id = p_task_id and event_id = ev.id and visible_to_host) then
    raise exception 'tarefa_nao_encontrada';
  end if;
  insert into public.task_comments (event_id, task_id, author_type, author_name, body)
  values (ev.id, p_task_id, 'anfitriao', left(nullif(trim(p_name), ''), 80), trim(p_body));
  perform private.host_log(ev, 'tarefa.comentario', p_task_id);
end $$;

create or replace function public.host_request_change(
  p_token text, p_task_id uuid, p_field text, p_value text, p_reason text, p_name text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
  t public.event_tasks;
begin
  ev := private.host_event(p_token);
  select * into t from public.event_tasks where id = p_task_id and event_id = ev.id and visible_to_host;
  if not found then
    raise exception 'tarefa_nao_encontrada';
  end if;
  if p_field not in ('due_date', 'description') or length(trim(coalesce(p_value, ''))) = 0 then
    raise exception 'pedido_invalido';
  end if;
  if p_field = 'due_date' and p_value !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'pedido_invalido';
  end if;
  if exists (select 1 from public.task_change_requests where task_id = p_task_id and status = 'pendente') then
    raise exception 'pedido_ja_existe';
  end if;
  insert into public.task_change_requests (event_id, task_id, field, current_value, suggested_value, reason, requested_by_name)
  values (ev.id, p_task_id, p_field,
          case when p_field = 'due_date' then t.due_date::text else t.description end,
          left(trim(p_value), 2000), left(nullif(trim(p_reason), ''), 500), left(nullif(trim(p_name), ''), 80));
  perform private.host_log(ev, 'tarefa.pedido', p_task_id, jsonb_build_object('campo', p_field));
end $$;

-- ---------- fornecedores (vitrine) ----------
-- Nunca devolve observações internas, faixa de preço ou avaliações.
create or replace function public.host_suppliers(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', es.id, 'status', es.status, 'note', es.note_for_host,
      'category', c.name, 'icon', c.icon, 'category_sort', c.sort,
      'name', s.name, 'instagram', s.instagram, 'whatsapp', s.whatsapp, 'website', s.website,
      'photos', coalesce((select jsonb_agg(coalesce(m.thumb_path, m.path) order by m.sort)
                            from public.supplier_media m where m.supplier_id = s.id), '[]'::jsonb),
      'value', case when ep.value_visible_to_host then ep.agreed_value end)
      order by c.sort, es.created_at)
    from public.event_suppliers es
    join public.suppliers s on s.id = es.supplier_id
    join public.supplier_categories c on c.id = es.category_id
    left join public.event_supplier_private ep on ep.event_supplier_id = es.id
    where es.event_id = ev.id and es.status in ('indicado', 'escolhido_pelo_cliente', 'contratado')), '[]'::jsonb);
end $$;

create or replace function public.host_choose_supplier(p_token text, p_event_supplier_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  ev public.events;
begin
  ev := private.host_event(p_token);
  update public.event_suppliers set status = 'escolhido_pelo_cliente'
   where id = p_event_supplier_id and event_id = ev.id and status = 'indicado';
  if not found then
    raise exception 'fornecedor_indisponivel';
  end if;
  -- O gatilho cria a tarefa "Fechar contrato com <fornecedor>"; o Início da JK mostra o pedido.
  perform private.host_log(ev, 'fornecedor.escolhido', p_event_supplier_id);
end $$;

-- Permissões: só estas funções ficam abertas para quem tem o link.
do $$
declare f text;
begin
  foreach f in array array[
    'host_portal(text)', 'host_guest_groups(text)', 'host_save_group(text, jsonb)', 'host_delete_group(text, uuid)',
    'host_plan(text)', 'host_task(text, uuid)', 'host_set_task_done(text, uuid, boolean)',
    'host_comment(text, uuid, text, text)', 'host_request_change(text, uuid, text, text, text, text)',
    'host_suppliers(text)', 'host_choose_supplier(text, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
