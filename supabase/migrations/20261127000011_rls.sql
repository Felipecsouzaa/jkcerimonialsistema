-- Row Level Security.
-- Regras:
--   admin    : tudo da própria org
--   equipe   : eventos em que está escalada; nunca as tabelas de valores (*_private, financials, reviews)
--   parceiro : nenhuma tabela direto; só as funções partner_* (migração 12)
--   anon     : nada. Anfitrião, convidado, fornecedor e site externo passam por rotas
--              do servidor que usam a chave de serviço depois de validar o token.

-- 1. Liga RLS em todas as tabelas e remove qualquer acesso do anon.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
alter default privileges in schema public revoke all on tables from anon;

-- 2. Organização e perfis
create policy orgs_select on public.orgs for select to authenticated
  using (id = private.current_org());
create policy orgs_update on public.orgs for update to authenticated
  using (id = private.current_org() and private.is_admin())
  with check (id = private.current_org());

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid()
         or (org_id = private.current_org() and private.current_user_role() in ('admin','equipe')));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin on public.profiles for all to authenticated
  using (org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org());

-- 3. Eventos: equipe escalada lê; só admin cria, edita e apaga (ver DECISOES.md, pergunta 13).
create policy events_select on public.events for select to authenticated
  using (private.can_work_event(id));
create policy events_admin on public.events for all to authenticated
  using (org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org() and private.is_admin());

-- 4. Tabelas só da admin
do $$
declare t text;
begin
  foreach t in array array[
    'event_financials','supplier_private','event_supplier_private','supplier_reviews',
    'host_links','embed_keys','event_partners'
  ] loop
    execute format($p$
      create policy %1$s_admin on public.%1$I for all to authenticated
        using (org_id = private.current_org() and private.is_admin())
        with check (org_id = private.current_org() and private.is_admin())
    $p$, t);
  end loop;
end $$;

-- 5. Escala da equipe: quem trabalha no evento lê; só admin altera.
create policy event_staff_select on public.event_staff for select to authenticated
  using (private.can_work_event(event_id));
create policy event_staff_admin on public.event_staff for all to authenticated
  using (org_id = private.current_org() and private.is_admin())
  with check (org_id = private.current_org() and private.is_admin());

-- 6. Tabelas do evento: admin e equipe escalada leem e escrevem.
do $$
declare t text;
begin
  foreach t in array array[
    'event_hosts','invite_templates','guest_groups','guests','rsvp_responses',
    'event_sites','event_site_media','event_suppliers','event_phases','event_tasks',
    'task_checklist_items','task_comments','task_change_requests',
    'day_schedule_items','day_item_suppliers'
  ] loop
    execute format($p$
      create policy %1$s_work on public.%1$I for all to authenticated
        using (private.can_work_event(event_id))
        with check (private.can_work_event(event_id))
    $p$, t);
  end loop;
end $$;

-- 7. Anexos: do evento (quem trabalha nele) ou do fornecedor (admin).
create policy attachments_event on public.attachments for all to authenticated
  using (event_id is not null and private.can_work_event(event_id))
  with check (event_id is not null and private.can_work_event(event_id));
create policy attachments_supplier on public.attachments for all to authenticated
  using (event_id is null and org_id = private.current_org() and private.is_admin())
  with check (event_id is null and org_id = private.current_org() and private.is_admin());

-- 8. Catálogo e modelos: admin e equipe leem; só admin escreve.
do $$
declare t text;
begin
  foreach t in array array[
    'supplier_categories','suppliers','supplier_media','plan_templates','plan_template_items'
  ] loop
    execute format($p$
      create policy %1$s_read on public.%1$I for select to authenticated
        using (org_id = private.current_org() and private.current_user_role() in ('admin','equipe'))
    $p$, t);
    execute format($p$
      create policy %1$s_admin on public.%1$I for all to authenticated
        using (org_id = private.current_org() and private.is_admin())
        with check (org_id = private.current_org() and private.is_admin())
    $p$, t);
  end loop;
end $$;

-- 9. Log de atividade: leitura; a escrita é só do servidor (chave de serviço).
create policy activity_log_select on public.activity_log for select to authenticated
  using (org_id = private.current_org()
         and (private.is_admin() or (event_id is not null and private.can_work_event(event_id))));

-- 10. rsvp_lookup_attempts e rate_limit_hits: sem policies → só a chave de serviço.
