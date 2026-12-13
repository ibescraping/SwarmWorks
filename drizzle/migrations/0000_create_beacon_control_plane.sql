-- ---------- helpers ----------
create function public.beacon_contains_secret(value text) returns boolean
language sql immutable set search_path = '' as $fn$
  select value is not null and value ~* $re$(eyJ[a-z0-9_-]{8,}\.[a-z0-9_-]{8,}\.[a-z0-9_-]{4,}|sb_secret_[a-z0-9_-]{8,}|(^|[^a-z0-9])sk-[a-z0-9_-]{20,}|(sk|rk|pk)_(live|test)_[a-z0-9]{10,}|gh[pousr]_[a-z0-9]{30,}|github_pat_[a-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abeprs]-[a-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|bearer\s+[a-z0-9._~+/-]{20,}|(password|passwd|secret|token|api[_-]?key|cookie|session[_-]?id)["']?\s*[:=]\s*["']?(?=[^\s"']*[0-9])[^\s"']{12,}|https?://[^/\s:@]+:[^/\s:@]+@|(^|[^a-f0-9])[a-f0-9]{64}($|[^a-f0-9]))$re$
$fn$;

create function public.beacon_transition_allowed(from_status text, to_status text) returns boolean
language sql immutable set search_path = '' as $fn$
  select (from_status, to_status) in (
    ('queued','in_progress'), ('queued','cancelled'),
    ('in_progress','blocked'), ('in_progress','review'), ('in_progress','cancelled'),
    ('blocked','in_progress'), ('blocked','cancelled'),
    ('review','completed'), ('review','in_progress'), ('review','cancelled'))
$fn$;

create function public.beacon_is_service() returns boolean
language sql stable set search_path = '' as $fn$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role'
$fn$;

-- ---------- tables ----------
create table public.beacon_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  lovable_project_id text not null check (lovable_project_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  parent_lovable_project_id text check (parent_lovable_project_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  base_commit text check (base_commit ~ '^[0-9a-f]{7,40}$'),
  latest_commit text check (latest_commit ~ '^[0-9a-f]{7,40}$'),
  editor_url text check (editor_url ~ '^https://[^[:space:]]+$' and char_length(editor_url) <= 500),
  preview_url text check (preview_url ~ '^https://[^[:space:]]+$' and char_length(preview_url) <= 500),
  status text not null default 'active' check (status in ('active','paused','archived')),
  sync_status text not null default 'manual' check (sync_status in ('manual','adapter')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beacon_projects_owner_lovable_key unique (owner_id, lovable_project_id),
  constraint beacon_projects_id_owner_key unique (id, owner_id),
  constraint beacon_projects_parent_differs check (parent_lovable_project_id is distinct from lovable_project_id)
);

create table public.beacon_workers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  role text not null check (role in ('architect','builder','debugger','security_reviewer','integrator_qa')),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  status text not null default 'idle' check (status in ('idle','assigned')),
  connection_state text not null default 'unlinked' check (connection_state in ('unlinked','linked_manual','connected_via_adapter','unavailable')),
  chat_url text check (chat_url ~ '^https://[^[:space:]]+$' and char_length(chat_url) <= 500),
  project_id uuid,
  current_mission_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beacon_workers_owner_role_key unique (owner_id, role),
  constraint beacon_workers_id_owner_key unique (id, owner_id),
  constraint beacon_workers_project_fk foreign key (project_id, owner_id) references public.beacon_projects (id, owner_id),
  constraint beacon_workers_manual_needs_link check (connection_state <> 'linked_manual' or chat_url is not null),
  constraint beacon_workers_unlinked_has_no_link check (connection_state <> 'unlinked' or chat_url is null)
);

create table public.beacon_missions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  project_id uuid not null,
  worker_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  objective text not null check (char_length(btrim(objective)) between 1 and 6000),
  acceptance_criteria text not null default '' check (char_length(acceptance_criteria) <= 6000),
  priority smallint not null default 3 check (priority between 1 and 4),
  status text not null default 'queued' check (status in ('queued','in_progress','blocked','review','completed','cancelled')),
  base_commit text check (base_commit ~ '^[0-9a-f]{7,40}$'),
  status_note text check (char_length(status_note) <= 2000),
  result_summary text check (char_length(result_summary) <= 6000),
  result_commit text check (result_commit ~ '^[0-9a-f]{7,40}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  constraint beacon_missions_id_owner_key unique (id, owner_id),
  constraint beacon_missions_project_fk foreign key (project_id, owner_id) references public.beacon_projects (id, owner_id),
  constraint beacon_missions_worker_fk foreign key (worker_id, owner_id) references public.beacon_workers (id, owner_id)
);

alter table public.beacon_workers
  add constraint beacon_workers_mission_fk foreign key (current_mission_id, owner_id) references public.beacon_missions (id, owner_id);

create table public.beacon_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  mission_id uuid not null,
  project_id uuid not null,
  sender_worker_id uuid not null,
  recipient_worker_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 6000 and not public.beacon_contains_secret(body)),
  handoff jsonb not null default '{}'::jsonb check (jsonb_typeof(handoff) = 'object' and char_length(handoff::text) <= 12000 and not public.beacon_contains_secret(handoff::text)),
  delivery_state text not null default 'recorded' check (delivery_state in ('recorded','delivered_via_adapter','acknowledged')),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  constraint beacon_messages_owner_idem_key unique (owner_id, idempotency_key),
  constraint beacon_messages_id_owner_key unique (id, owner_id),
  constraint beacon_messages_distinct_workers check (sender_worker_id <> recipient_worker_id),
  constraint beacon_messages_ack_consistent check ((delivery_state = 'acknowledged') = (acknowledged_at is not null)),
  constraint beacon_messages_mission_fk foreign key (mission_id, owner_id) references public.beacon_missions (id, owner_id),
  constraint beacon_messages_project_fk foreign key (project_id, owner_id) references public.beacon_projects (id, owner_id),
  constraint beacon_messages_sender_fk foreign key (sender_worker_id, owner_id) references public.beacon_workers (id, owner_id),
  constraint beacon_messages_recipient_fk foreign key (recipient_worker_id, owner_id) references public.beacon_workers (id, owner_id)
);

create table public.beacon_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid(),
  mission_id uuid,
  project_id uuid,
  worker_id uuid,
  message_id uuid,
  mission_seq integer,
  event_type text not null check (event_type ~ '^[a-z_]+\.[a-z_]+$'),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and char_length(payload::text) <= 8000 and not public.beacon_contains_secret(payload::text)),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  created_at timestamptz not null default now(),
  constraint beacon_events_owner_idem_key unique (owner_id, idempotency_key),
  constraint beacon_events_mission_seq_key unique (mission_id, mission_seq),
  constraint beacon_events_seq_with_mission check ((mission_id is null) = (mission_seq is null)),
  constraint beacon_events_mission_fk foreign key (mission_id, owner_id) references public.beacon_missions (id, owner_id),
  constraint beacon_events_project_fk foreign key (project_id, owner_id) references public.beacon_projects (id, owner_id),
  constraint beacon_events_worker_fk foreign key (worker_id, owner_id) references public.beacon_workers (id, owner_id),
  constraint beacon_events_message_fk foreign key (message_id, owner_id) references public.beacon_messages (id, owner_id)
);

-- ---------- indexes ----------
create index beacon_projects_owner_created_idx on public.beacon_projects (owner_id, created_at desc);
create index beacon_workers_project_idx on public.beacon_workers (project_id);
create index beacon_workers_mission_idx on public.beacon_workers (current_mission_id);
create index beacon_missions_queue_idx on public.beacon_missions (owner_id, priority, created_at);
create index beacon_missions_project_idx on public.beacon_missions (project_id);
create unique index beacon_missions_one_active_per_worker on public.beacon_missions (worker_id) where status = 'in_progress';
create index beacon_messages_owner_created_idx on public.beacon_messages (owner_id, created_at desc);
create index beacon_messages_mission_idx on public.beacon_messages (mission_id);
create index beacon_messages_project_idx on public.beacon_messages (project_id);
create index beacon_messages_sender_idx on public.beacon_messages (sender_worker_id);
create index beacon_messages_recipient_idx on public.beacon_messages (recipient_worker_id);
create index beacon_events_owner_cursor_idx on public.beacon_events (owner_id, id desc);
create index beacon_events_project_idx on public.beacon_events (project_id);
create index beacon_events_worker_idx on public.beacon_events (worker_id);
create index beacon_events_message_idx on public.beacon_events (message_id);

-- ---------- grants ----------
grant select, insert on public.beacon_projects to authenticated;
grant update (display_name, parent_lovable_project_id, base_commit, latest_commit, editor_url, preview_url, status) on public.beacon_projects to authenticated;
grant select, insert, update on public.beacon_projects to service_role;

grant select, insert on public.beacon_workers to authenticated;
grant update (display_name, chat_url, connection_state) on public.beacon_workers to authenticated;
grant select, insert, update on public.beacon_workers to service_role;

grant select, insert, update on public.beacon_missions to authenticated;
grant select, insert, update on public.beacon_missions to service_role;

grant select, insert on public.beacon_messages to authenticated;
grant update (delivery_state) on public.beacon_messages to authenticated;
grant select, insert, update on public.beacon_messages to service_role;

grant select, insert on public.beacon_events to authenticated;
grant select, insert on public.beacon_events to service_role;

-- ---------- row level security ----------
alter table public.beacon_projects enable row level security;
alter table public.beacon_workers enable row level security;
alter table public.beacon_missions enable row level security;
alter table public.beacon_messages enable row level security;
alter table public.beacon_events enable row level security;

create policy beacon_projects_owner_select on public.beacon_projects for select to authenticated using (owner_id = (select auth.uid()));
create policy beacon_projects_owner_insert on public.beacon_projects for insert to authenticated with check (owner_id = (select auth.uid()));
create policy beacon_projects_owner_update on public.beacon_projects for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy beacon_workers_owner_select on public.beacon_workers for select to authenticated using (owner_id = (select auth.uid()));
create policy beacon_workers_owner_insert on public.beacon_workers for insert to authenticated with check (owner_id = (select auth.uid()));
create policy beacon_workers_owner_update on public.beacon_workers for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy beacon_missions_owner_select on public.beacon_missions for select to authenticated using (owner_id = (select auth.uid()));
create policy beacon_missions_owner_insert on public.beacon_missions for insert to authenticated with check (owner_id = (select auth.uid()));
create policy beacon_missions_owner_update on public.beacon_missions for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy beacon_messages_owner_select on public.beacon_messages for select to authenticated using (owner_id = (select auth.uid()));
create policy beacon_messages_owner_insert on public.beacon_messages for insert to authenticated with check (owner_id = (select auth.uid()));
create policy beacon_messages_owner_update on public.beacon_messages for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy beacon_events_owner_select on public.beacon_events for select to authenticated using (owner_id = (select auth.uid()));
create policy beacon_events_operator_insert on public.beacon_events for insert to authenticated
  with check (owner_id = (select auth.uid()) and event_type in ('note.added','evidence.recorded'));

-- ---------- event writer ----------
create function public.beacon_log_event(p_owner uuid, p_mission uuid, p_project uuid, p_worker uuid, p_message uuid, p_type text, p_payload jsonb)
returns void language sql security definer set search_path = '' as $fn$
  insert into public.beacon_events (owner_id, mission_id, project_id, worker_id, message_id, event_type, payload, idempotency_key)
  values (p_owner, p_mission, p_project, p_worker, p_message, p_type, coalesce(p_payload, '{}'::jsonb), 'sys:' || gen_random_uuid()::text);
$fn$;

create function public.beacon_events_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare m record;
begin
  new.created_at := now();
  if new.mission_id is not null then
    select project_id, owner_id into m from public.beacon_missions where id = new.mission_id for update;
    if not found or m.owner_id <> new.owner_id then
      raise exception 'BEACON: Mission not found.';
    end if;
    new.project_id := m.project_id;
    select coalesce(max(mission_seq), 0) + 1 into new.mission_seq from public.beacon_events where mission_id = new.mission_id;
  else
    new.mission_seq := null;
  end if;
  return new;
end $fn$;
create trigger beacon_events_before_insert before insert on public.beacon_events
  for each row execute function public.beacon_events_before_insert();

-- ---------- projects ----------
create function public.beacon_projects_before_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
begin
  if tg_op = 'INSERT' then
    if not public.beacon_is_service() then new.sync_status := 'manual'; end if;
  else
    if new.owner_id <> old.owner_id or new.lovable_project_id <> old.lovable_project_id or new.created_at <> old.created_at then
      raise exception 'BEACON: A project''s owner and Lovable project ID cannot be changed.';
    end if;
    new.updated_at := now();
  end if;
  return new;
end $fn$;
create trigger beacon_projects_before_write before insert or update on public.beacon_projects
  for each row execute function public.beacon_projects_before_write();

create function public.beacon_projects_after_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare fields text[];
begin
  if tg_op = 'INSERT' then
    perform public.beacon_log_event(new.owner_id, null, new.id, null, null, 'project.registered',
      jsonb_build_object('display_name', new.display_name, 'lovable_project_id', new.lovable_project_id));
    return null;
  end if;
  if new.status <> old.status then
    perform public.beacon_log_event(new.owner_id, null, new.id, null, null, 'project.status_changed',
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  fields := array_remove(array[
    case when new.display_name is distinct from old.display_name then 'display_name' end,
    case when new.parent_lovable_project_id is distinct from old.parent_lovable_project_id then 'parent_lovable_project_id' end,
    case when new.base_commit is distinct from old.base_commit then 'base_commit' end,
    case when new.latest_commit is distinct from old.latest_commit then 'latest_commit' end,
    case when new.editor_url is distinct from old.editor_url then 'editor_url' end,
    case when new.preview_url is distinct from old.preview_url then 'preview_url' end], null);
  if cardinality(fields) > 0 then
    perform public.beacon_log_event(new.owner_id, null, new.id, null, null, 'project.updated', jsonb_build_object('fields', to_jsonb(fields)));
  end if;
  return null;
end $fn$;
create trigger beacon_projects_after_write after insert or update on public.beacon_projects
  for each row execute function public.beacon_projects_after_write();

-- ---------- workers ----------
create function public.beacon_workers_before_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
begin
  if tg_op = 'INSERT' then
    new.status := 'idle';
    new.current_mission_id := null;
    new.project_id := null;
  else
    if new.owner_id <> old.owner_id or new.role <> old.role then
      raise exception 'BEACON: A worker''s owner and role cannot be changed.';
    end if;
    new.updated_at := now();
  end if;
  if new.connection_state = 'connected_via_adapter' then
    if not public.beacon_is_service() then
      raise exception 'BEACON: Only a verified execution adapter can mark a worker as connected.';
    end if;
  elsif new.connection_state <> 'unavailable' then
    new.connection_state := case when new.chat_url is null then 'unlinked' else 'linked_manual' end;
  end if;
  return new;
end $fn$;
create trigger beacon_workers_before_write before insert or update on public.beacon_workers
  for each row execute function public.beacon_workers_before_write();

create function public.beacon_workers_after_update() returns trigger
language plpgsql security definer set search_path = '' as $fn$
begin
  if new.connection_state <> old.connection_state or new.chat_url is distinct from old.chat_url then
    perform public.beacon_log_event(new.owner_id, null, null, new.id, null, 'worker.link_changed',
      jsonb_build_object('role', new.role, 'from', old.connection_state, 'to', new.connection_state));
  end if;
  return null;
end $fn$;
create trigger beacon_workers_after_update after update on public.beacon_workers
  for each row execute function public.beacon_workers_after_update();

create function public.beacon_ensure_workers() returns void
language sql security invoker set search_path = '' as $fn$
  insert into public.beacon_workers (owner_id, role, display_name)
  select (select auth.uid()), r.role, r.display_name
  from (values ('architect','Architect'), ('builder','Builder'), ('debugger','Debugger'),
               ('security_reviewer','Security Reviewer'), ('integrator_qa','Integrator / QA')) as r(role, display_name)
  where (select auth.uid()) is not null
  on conflict (owner_id, role) do nothing;
$fn$;

-- ---------- missions ----------
create function public.beacon_missions_before_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
begin
  if tg_op = 'INSERT' then
    if (select status from public.beacon_projects where id = new.project_id) = 'archived' then
      raise exception 'BEACON: Archived projects cannot take new missions.';
    end if;
    new.status := 'queued';
    new.status_note := null;
    new.result_summary := null;
    new.result_commit := null;
    new.started_at := null;
    new.completed_at := null;
    return new;
  end if;
  if new.owner_id <> old.owner_id or new.project_id <> old.project_id or new.created_at <> old.created_at then
    raise exception 'BEACON: A mission''s owner and project cannot be changed.';
  end if;
  if old.status in ('completed','cancelled') then
    raise exception 'BEACON: This mission is closed and can no longer be changed.';
  end if;
  new.started_at := old.started_at;
  new.completed_at := old.completed_at;
  if new.status <> old.status then
    if not public.beacon_transition_allowed(old.status, new.status) then
      raise exception 'BEACON: A mission cannot move from % to %.', old.status, new.status;
    end if;
    if new.status = 'in_progress' and new.worker_id is null then
      raise exception 'BEACON: Assign a worker before starting this mission.';
    end if;
    if new.status = 'blocked' and coalesce(btrim(new.status_note), '') = '' then
      raise exception 'BEACON: Describe what is blocking this mission.';
    end if;
    if new.status = 'completed' and coalesce(btrim(new.result_summary), '') = '' then
      raise exception 'BEACON: A result summary is required to complete a mission.';
    end if;
    if new.status = 'in_progress' and old.started_at is null then new.started_at := now(); end if;
    if new.status in ('completed','cancelled') then new.completed_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end $fn$;
create trigger beacon_missions_before_write before insert or update on public.beacon_missions
  for each row execute function public.beacon_missions_before_write();

create function public.beacon_missions_after_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare fields text[]; old_role text; new_role text;
begin
  if tg_op = 'INSERT' then
    perform public.beacon_log_event(new.owner_id, new.id, new.project_id, new.worker_id, null, 'mission.created',
      jsonb_build_object('title', new.title, 'priority', new.priority, 'status', new.status));
    return null;
  end if;
  if new.worker_id is distinct from old.worker_id then
    select role into old_role from public.beacon_workers where id = old.worker_id;
    select role into new_role from public.beacon_workers where id = new.worker_id;
    perform public.beacon_log_event(new.owner_id, new.id, new.project_id, new.worker_id, null, 'mission.assigned',
      jsonb_strip_nulls(jsonb_build_object('from_role', old_role, 'to_role', new_role)));
  end if;
  if new.priority <> old.priority then
    perform public.beacon_log_event(new.owner_id, new.id, new.project_id, new.worker_id, null, 'mission.priority_changed',
      jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  fields := array_remove(array[
    case when new.title is distinct from old.title then 'title' end,
    case when new.objective is distinct from old.objective then 'objective' end,
    case when new.acceptance_criteria is distinct from old.acceptance_criteria then 'acceptance_criteria' end,
    case when new.base_commit is distinct from old.base_commit then 'base_commit' end], null);
  if cardinality(fields) > 0 then
    perform public.beacon_log_event(new.owner_id, new.id, new.project_id, new.worker_id, null, 'mission.edited', jsonb_build_object('fields', to_jsonb(fields)));
  end if;
  if new.status <> old.status then
    perform public.beacon_log_event(new.owner_id, new.id, new.project_id, new.worker_id, null, 'mission.status_changed',
      jsonb_strip_nulls(jsonb_build_object('from', old.status, 'to', new.status, 'note', nullif(btrim(new.status_note), ''),
        'result_commit', case when new.status = 'completed' then new.result_commit end)));
  end if;
  update public.beacon_workers set current_mission_id = null, project_id = null, status = 'idle'
    where current_mission_id = new.id and (id is distinct from new.worker_id or new.status <> 'in_progress');
  if new.status = 'in_progress' and new.worker_id is not null then
    update public.beacon_workers set current_mission_id = new.id, project_id = new.project_id, status = 'assigned'
      where id = new.worker_id and current_mission_id is distinct from new.id;
  end if;
  return null;
end $fn$;
create trigger beacon_missions_after_write after insert or update on public.beacon_missions
  for each row execute function public.beacon_missions_after_write();

-- ---------- handoff messages ----------
create function public.beacon_messages_before_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare m record;
begin
  if tg_op = 'INSERT' then
    select project_id, owner_id into m from public.beacon_missions where id = new.mission_id;
    if not found or m.owner_id <> new.owner_id then
      raise exception 'BEACON: Mission not found.';
    end if;
    new.project_id := m.project_id;
    new.delivery_state := 'recorded';
    new.acknowledged_at := null;
    new.created_at := now();
    return new;
  end if;
  if (new.id, new.owner_id, new.mission_id, new.project_id, new.sender_worker_id, new.recipient_worker_id, new.body, new.handoff, new.idempotency_key, new.created_at)
     is distinct from
     (old.id, old.owner_id, old.mission_id, old.project_id, old.sender_worker_id, old.recipient_worker_id, old.body, old.handoff, old.idempotency_key, old.created_at) then
    raise exception 'BEACON: Handoff messages cannot be rewritten.';
  end if;
  if new.delivery_state <> old.delivery_state then
    if old.delivery_state = 'acknowledged' or new.delivery_state = 'recorded' then
      raise exception 'BEACON: This handoff cannot move from % to %.', old.delivery_state, new.delivery_state;
    end if;
    if new.delivery_state = 'delivered_via_adapter' and not public.beacon_is_service() then
      raise exception 'BEACON: Only a verified execution adapter can mark a handoff as delivered.';
    end if;
  end if;
  new.acknowledged_at := case when new.delivery_state = 'acknowledged' then coalesce(old.acknowledged_at, now()) end;
  return new;
end $fn$;
create trigger beacon_messages_before_write before insert or update on public.beacon_messages
  for each row execute function public.beacon_messages_before_write();

create function public.beacon_messages_after_write() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare from_role text; to_role text;
begin
  select role into from_role from public.beacon_workers where id = new.sender_worker_id;
  select role into to_role from public.beacon_workers where id = new.recipient_worker_id;
  if tg_op = 'INSERT' then
    perform public.beacon_log_event(new.owner_id, new.mission_id, new.project_id, new.sender_worker_id, new.id, 'handoff.sent',
      jsonb_build_object('from_role', from_role, 'to_role', to_role));
  elsif new.delivery_state <> old.delivery_state then
    perform public.beacon_log_event(new.owner_id, new.mission_id, new.project_id, new.recipient_worker_id, new.id,
      case when new.delivery_state = 'acknowledged' then 'handoff.acknowledged' else 'handoff.delivered' end,
      jsonb_build_object('from_role', from_role, 'to_role', to_role));
  end if;
  return null;
end $fn$;
create trigger beacon_messages_after_write after insert or update on public.beacon_messages
  for each row execute function public.beacon_messages_after_write();

-- ---------- function privileges ----------
revoke execute on function public.beacon_contains_secret(text) from public, anon;
revoke execute on function public.beacon_transition_allowed(text, text) from public, anon;
revoke execute on function public.beacon_is_service() from public, anon;
revoke execute on function public.beacon_ensure_workers() from public, anon;
revoke execute on function public.beacon_log_event(uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.beacon_events_before_insert() from public, anon, authenticated;
revoke execute on function public.beacon_projects_before_write() from public, anon, authenticated;
revoke execute on function public.beacon_projects_after_write() from public, anon, authenticated;
revoke execute on function public.beacon_workers_before_write() from public, anon, authenticated;
revoke execute on function public.beacon_workers_after_update() from public, anon, authenticated;
revoke execute on function public.beacon_missions_before_write() from public, anon, authenticated;
revoke execute on function public.beacon_missions_after_write() from public, anon, authenticated;
revoke execute on function public.beacon_messages_before_write() from public, anon, authenticated;
revoke execute on function public.beacon_messages_after_write() from public, anon, authenticated;
grant execute on function public.beacon_contains_secret(text) to authenticated, service_role;
grant execute on function public.beacon_transition_allowed(text, text) to authenticated, service_role;
grant execute on function public.beacon_is_service() to authenticated, service_role;
grant execute on function public.beacon_ensure_workers() to authenticated;

-- ---------- live updates (supplemental; rows remain the source of truth) ----------
alter publication supabase_realtime add table public.beacon_events;