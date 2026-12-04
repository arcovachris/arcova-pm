-- PROJECT HQ: new status set, deliverable links, HubSpot ticket tie-in, shared workflow bank.
-- Safe to re-run.

-- 1) Status values: Not Started / In Progress / Blocked / Complete / Canceled
update public.tasks set status = 'Not Started' where status in ('Backlog', 'To Do');
update public.tasks set status = 'In Progress' where status = 'In Review';
update public.tasks set status = 'Complete'    where status = 'Done';
alter table public.tasks alter column status set default 'Not Started';

-- 2) Task deliverable links + HubSpot ticket; project-level ticket + originating workflow
alter table public.tasks    add column if not exists links jsonb not null default '[]'::jsonb;
alter table public.tasks    add column if not exists hubspot_ticket_id text;
alter table public.projects add column if not exists hubspot_ticket_id text;
alter table public.projects add column if not exists workflow_id text;

-- 3) Shared bank of workflow templates
create table if not exists public.workflow_templates (
  id          text primary key,
  name        text not null,
  description text not null default '',
  ticket_type text not null default '',
  steps       jsonb not null default '[]'::jsonb,   -- [{ title, description, days }] in order
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.workflow_templates enable row level security;

drop policy if exists "Authenticated users read workflows"   on public.workflow_templates;
drop policy if exists "Authenticated users manage workflows" on public.workflow_templates;

create policy "Authenticated users read workflows"
  on public.workflow_templates for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users manage workflows"
  on public.workflow_templates for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create index if not exists workflow_templates_ticket_type_idx on public.workflow_templates (ticket_type);

-- Project overview: why the project exists and what it delivers.
alter table public.projects add column if not exists purpose text;
alter table public.projects add column if not exists deliverable text;
