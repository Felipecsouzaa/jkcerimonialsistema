-- Funções expostas à API (visões limitadas e operações de planejamento).

-- Agenda: todos os eventos da org, só com campos neutros (admin e equipe).
-- A equipe vê nome, data e local de todos; os detalhes só dos eventos em que está escalada.
create or replace function public.agenda_events(p_from date, p_to date)
returns table (
  id uuid, type public.event_type, title text, status public.event_status,
  event_date date, start_time time, end_time time, venue_name text, is_mine boolean
)
language sql stable security definer set search_path = '' as $$
  select e.id, e.type, e.title, e.status, e.event_date, e.start_time, e.end_time,
         e.venue_name, private.can_work_event(e.id)
  from public.events e
  where e.org_id = private.current_org()
    and private.current_user_role() in ('admin','equipe')
    and e.event_date between p_from and p_to
  order by e.event_date, e.start_time nulls last
$$;

-- Parceiro de sites: só eventos vinculados a ele; nome, data, anfitriões, site e totais.
-- Nunca devolve convidados, telefones ou valores.
create or replace function public.partner_events()
returns table (
  id uuid, title text, event_date date, hosts text,
  site_mode text, custom_site_url text, embed_key text,
  confirmed int, declined int, pending int
)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.event_date,
         (select string_agg(h.name, ' & ' order by h.sort) from public.event_hosts h where h.event_id = e.id),
         s.mode, s.custom_site_url,
         (select k.public_key from public.embed_keys k where k.event_id = e.id and k.active
          order by k.created_at desc limit 1),
         (select count(*) from public.guests g where g.event_id = e.id and g.rsvp_status = 'confirmado')::int,
         (select count(*) from public.guests g where g.event_id = e.id and g.rsvp_status = 'recusado')::int,
         (select count(*) from public.guests g where g.event_id = e.id and g.rsvp_status = 'pendente')::int
  from public.events e
  join public.event_partners ep on ep.event_id = e.id and ep.profile_id = auth.uid()
  left join public.event_sites s on s.event_id = e.id
  where private.current_user_role() = 'parceiro'
  order by e.event_date
$$;

-- Gera fases e tarefas do evento a partir de um modelo, com prazos relativos à data do evento.
-- SECURITY INVOKER: as policies garantem que só quem trabalha no evento consegue.
create or replace function public.create_plan_from_template(p_event uuid, p_template uuid)
returns int
language plpgsql security invoker set search_path = '' as $$
declare
  v_event public.events;
  v_count int;
begin
  select * into v_event from public.events where id = p_event;
  if not found then
    raise exception 'sem acesso ao evento';
  end if;

  insert into public.event_phases (event_id, org_id, name, sort)
  select p_event, v_event.org_id, i.phase_name, min(i.phase_order)
  from public.plan_template_items i
  where i.template_id = p_template
    and not exists (select 1 from public.event_phases ph where ph.event_id = p_event and ph.name = i.phase_name)
  group by i.phase_name;

  insert into public.event_tasks (
    event_id, org_id, phase_id, title, description, days_before, due_date,
    assignee_type, supplier_category_id, visible_to_host, is_milestone, template_item_id, sort)
  select p_event, v_event.org_id, ph.id, i.title, i.description, i.days_before,
         case when i.days_before is not null then v_event.event_date - i.days_before end,
         i.default_assignee, i.supplier_category_id, i.visible_to_host, i.is_milestone, i.id, i.sort
  from public.plan_template_items i
  join public.event_phases ph on ph.event_id = p_event and ph.name = i.phase_name
  where i.template_id = p_template
    and (v_event.service is null or v_event.service = any (i.services));

  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Recalcula os prazos das tarefas não concluídas quando a data do evento muda.
create or replace function public.recalc_task_due_dates(p_event uuid)
returns int
language plpgsql security invoker set search_path = '' as $$
declare
  v_count int;
begin
  update public.event_tasks t
     set due_date = e.event_date - t.days_before
    from public.events e
   where e.id = p_event and t.event_id = p_event
     and t.days_before is not null and t.status <> 'concluida';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Funções: ninguém anônimo executa; usuário logado só as públicas acima.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.agenda_events(date, date) to authenticated;
grant execute on function public.partner_events() to authenticated;
grant execute on function public.create_plan_from_template(uuid, uuid) to authenticated;
grant execute on function public.recalc_task_due_dates(uuid) to authenticated;
grant execute on all functions in schema private to authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon;
