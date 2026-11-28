-- Etapa 6: convite digital (/c/<token>) e confirmação de presença.
-- Mesmo padrão do anfitrião: funções públicas que conferem o token do convite
-- (guest_groups.token_hash) e só tocam naquele grupo.

-- Grupo do convite (ou erro).
create or replace function private.guest_group(p_token text)
returns public.guest_groups
language plpgsql stable security definer set search_path = '' as $$
declare
  g public.guest_groups;
begin
  if p_token is null or length(p_token) <> 43 then
    raise exception 'convite_invalido';
  end if;
  select * into g from public.guest_groups where token_hash = extensions.digest(p_token, 'sha256');
  if not found then
    raise exception 'convite_invalido';
  end if;
  if not exists (select 1 from public.events e where e.id = g.event_id and e.status <> 'cancelado') then
    raise exception 'convite_invalido';
  end if;
  return g;
end $$;

-- Prazo encerrado? (vale até o fim do dia do prazo, no horário de São Luís)
create or replace function private.rsvp_closed(p_event public.events)
returns boolean language sql stable set search_path = '' as $$
  select p_event.rsvp_deadline is not null
     and (now() at time zone 'America/Fortaleza')::date > p_event.rsvp_deadline
$$;

-- Tudo o que o convite precisa mostrar. Só leitura (a prévia do WhatsApp também chama).
create or replace function public.guest_invite(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g public.guest_groups;
  ev public.events;
  t public.invite_templates;
begin
  g := private.guest_group(p_token);
  select * into ev from public.events where id = g.event_id;
  select * into t from public.invite_templates where event_id = ev.id;
  return jsonb_build_object(
    'event', jsonb_build_object(
      'title', ev.title, 'type', ev.type, 'date', ev.event_date, 'start_time', ev.start_time, 'end_time', ev.end_time,
      'venue_name', ev.venue_name, 'venue_address', ev.venue_address, 'venue_map_url', ev.venue_map_url,
      'dress_code', ev.dress_code, 'rsvp_deadline', ev.rsvp_deadline, 'cover', ev.cover_public_path),
    'template', case when t.id is null then null else jsonb_build_object(
      'display_title', t.display_title, 'invite_text', t.invite_text, 'style', t.style, 'opening', t.opening,
      'show_countdown', t.show_countdown, 'show_map', t.show_map, 'host_message', t.host_message) end,
    'hosts', coalesce((select jsonb_agg(h.name order by h.sort) from public.event_hosts h where h.event_id = ev.id), '[]'::jsonb),
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'max_seats', g.max_seats),
    'people', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'age_range', p.age_range, 'rsvp_status', p.rsvp_status, 'notes', p.notes)
        order by p.sort, p.created_at) from public.guests p where p.group_id = g.id), '[]'::jsonb),
    'answered', exists (select 1 from public.guests p where p.group_id = g.id and p.rsvp_status <> 'pendente'),
    'closed', private.rsvp_closed(ev),
    'site_url', (select o.settings->>'site_url' from public.orgs o where o.id = ev.org_id)
  );
end $$;

-- O convidado abriu o convite (chamado pelo navegador, não pela prévia do WhatsApp).
create or replace function public.guest_mark_viewed(p_token text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.guest_groups;
begin
  g := private.guest_group(p_token);
  update public.guest_groups
     set viewed_at = coalesce(viewed_at, now()),
         send_status = 'visualizado'
   where id = g.id;
end $$;

-- Resposta do convite. p_people: [{ "id": uuid, "going": bool, "notes": text }]
create or replace function public.guest_rsvp(
  p_token text, p_attending boolean, p_people jsonb, p_message text, p_origin text default 'convite')
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.guest_groups;
  ev public.events;
  p jsonb;
  v_going int := 0;
  v_changes jsonb := '[]'::jsonb;
  v_old public.rsvp_status;
  v_new public.rsvp_status;
begin
  g := private.guest_group(p_token);
  select * into ev from public.events where id = g.event_id;
  if private.rsvp_closed(ev) then
    raise exception 'prazo_encerrado';
  end if;
  if p_origin not in ('convite', 'site_evento', 'site_externo') then
    p_origin := 'convite';
  end if;

  if p_attending then
    select count(*) into v_going from jsonb_array_elements(coalesce(p_people, '[]'::jsonb)) x where (x->>'going')::boolean;
    if v_going = 0 then
      raise exception 'ninguem_marcado';
    end if;
    if v_going > g.max_seats then
      raise exception 'lugares_excedidos';
    end if;
  end if;

  for p in select * from jsonb_array_elements(coalesce(p_people, '[]'::jsonb)) loop
    select rsvp_status into v_old from public.guests where id = (p->>'id')::uuid and group_id = g.id;
    if not found then
      continue;
    end if;
    v_new := case when p_attending and (p->>'going')::boolean then 'confirmado' else 'recusado' end;
    update public.guests
       set rsvp_status = v_new,
           responded_at = now(),
           notes = case when p ? 'notes' then nullif(left(trim(p->>'notes'), 300), '') else notes end
     where id = (p->>'id')::uuid and group_id = g.id;
    v_changes := v_changes || jsonb_build_object('guest_id', p->>'id', 'de', v_old, 'para', v_new);
  end loop;

  -- Quem não veio na lista: "não vou" recusa todos; "vou" deixa os não marcados como recusados.
  update public.guests
     set rsvp_status = 'recusado', responded_at = now()
   where group_id = g.id
     and not (id::text in (select x->>'id' from jsonb_array_elements(coalesce(p_people, '[]'::jsonb)) x));

  insert into public.rsvp_responses (event_id, group_id, origin, actor_name, changes, message)
  values (g.event_id, g.id, p_origin::public.rsvp_origin, g.name, v_changes, nullif(left(trim(p_message), 1000), ''));

  update public.guest_groups set viewed_at = coalesce(viewed_at, now()), send_status = 'visualizado' where id = g.id;

  insert into public.activity_log (org_id, event_id, actor_type, actor_label, action, entity_id, data)
  values (g.org_id, g.event_id, 'convidado', g.name,
          case when p_attending then 'rsvp.confirmou' else 'rsvp.recusou' end, g.id,
          jsonb_build_object('pessoas', v_going, 'origem', p_origin));

  return jsonb_build_object('going', v_going, 'attending', p_attending);
end $$;

revoke execute on function public.guest_invite(text) from public;
revoke execute on function public.guest_mark_viewed(text) from public;
revoke execute on function public.guest_rsvp(text, boolean, jsonb, text, text) from public;
grant execute on function public.guest_invite(text) to anon, authenticated;
grant execute on function public.guest_mark_viewed(text) to anon, authenticated;
grant execute on function public.guest_rsvp(text, boolean, jsonb, text, text) to anon, authenticated;
