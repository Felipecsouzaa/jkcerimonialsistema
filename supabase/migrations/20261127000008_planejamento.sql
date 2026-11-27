-- Planejamento: modelos, fases, tarefas, checklist, comentários, pedidos e anexos.

create table public.plan_templates (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null default private.current_org() references public.orgs(id),
  event_type  public.event_type not null,
  name        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.plan_template_items (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null default private.current_org() references public.orgs(id),
  template_id           uuid not null references public.plan_templates(id) on delete cascade,
  phase_name            text not null,    -- Planejamento, Fornecedores, Visitas...
  phase_order           int not null,
  title                 text not null,
  description           text,
  days_before           int,              -- 180 = 180 dias antes do evento; null = sem prazo
  default_assignee      public.assignee_type not null default 'jk',
  supplier_category_id  uuid references public.supplier_categories(id) on delete set null,
  services              public.service_type[] not null default '{assessoria,cerimonial,completo}',
  visible_to_host       boolean not null default true,
  is_milestone          boolean not null default false,
  sort                  int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index plan_template_items_tpl_idx on public.plan_template_items (template_id, phase_order, sort);

create table public.event_phases (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  name        text not null,
  sort        int not null default 0,
  color       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index event_phases_event_idx on public.event_phases (event_id, sort);

create table public.event_tasks (
  id                          uuid primary key default gen_random_uuid(),
  org_id                      uuid not null references public.orgs(id),
  event_id                    uuid not null references public.events(id) on delete cascade,
  phase_id                    uuid references public.event_phases(id) on delete set null,
  title                       text not null,
  description                 text,
  due_date                    date,
  days_before                 int,    -- guarda o prazo relativo para recalcular
  done_at                     timestamptz,
  status                      public.task_status not null default 'a_fazer',
  assignee_type               public.assignee_type not null default 'jk',
  assignee_profile_id         uuid references public.profiles(id) on delete set null,
  assignee_event_supplier_id  uuid references public.event_suppliers(id) on delete set null,
  supplier_category_id        uuid references public.supplier_categories(id) on delete set null,
  visible_to_host             boolean not null default true,
  host_can_complete           boolean not null default false,
  is_milestone                boolean not null default false,
  template_item_id            uuid references public.plan_template_items(id) on delete set null,
  sort                        int not null default 0,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);
create index event_tasks_event_due_idx on public.event_tasks (event_id, due_date);
create index event_tasks_assignee_idx on public.event_tasks (assignee_profile_id, due_date);

-- Regras da tarefa: tarefa do cliente pode ser concluída por ele; status e done_at andam juntos.
create or replace function private.normalize_task() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.assignee_type = 'cliente' then
    new.host_can_complete := true;
  end if;
  if new.status = 'concluida' and new.done_at is null then
    new.done_at := now();
  elsif new.status <> 'concluida' then
    new.done_at := null;
  end if;
  return new;
end $$;
create trigger event_tasks_normalize before insert or update on public.event_tasks
  for each row execute function private.normalize_task();

create table public.task_checklist_items (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id),
  event_id    uuid not null references public.events(id) on delete cascade,
  task_id     uuid not null references public.event_tasks(id) on delete cascade,
  title       text not null,
  done_at     timestamptz,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index task_checklist_task_idx on public.task_checklist_items (task_id, sort);

create table public.task_comments (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.orgs(id),
  event_id            uuid not null references public.events(id) on delete cascade,
  task_id             uuid not null references public.event_tasks(id) on delete cascade,
  author_type         public.actor_type not null,
  author_profile_id   uuid references public.profiles(id) on delete set null,
  author_name         text,    -- nome do anfitrião
  body                text not null,
  suggested_due_date  date,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

create table public.task_change_requests (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.orgs(id),
  event_id           uuid not null references public.events(id) on delete cascade,
  task_id            uuid not null references public.event_tasks(id) on delete cascade,
  field              text not null check (field in ('due_date','description')),
  current_value      text,
  suggested_value    text not null,
  reason             text,
  status             public.request_status not null default 'pendente',
  requested_by_name  text,
  decided_by         uuid references public.profiles(id) on delete set null,
  decided_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index task_change_requests_pending_idx on public.task_change_requests (event_id) where status = 'pendente';

create table public.attachments (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null default private.current_org() references public.orgs(id),
  event_id             uuid references public.events(id) on delete cascade,
  task_id              uuid references public.event_tasks(id) on delete cascade,
  supplier_id          uuid references public.suppliers(id) on delete cascade,
  path                 text not null,   -- bucket privado; servido por URL assinada curta
  name                 text not null,
  mime_type            text,
  size_bytes           bigint,
  visible_to_host      boolean not null default false,
  uploaded_by_type     public.actor_type not null,
  uploaded_by_profile  uuid references public.profiles(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (event_id is not null or supplier_id is not null)
);
create index attachments_event_idx on public.attachments (event_id);
create index attachments_task_idx on public.attachments (task_id);
