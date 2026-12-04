-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)

create table tasks (
  id text primary key,
  title text not null,
  owner text not null default 'Unassigned',
  status text not null default 'Backlog',
  priority text not null default 'Normal',
  phase text not null default 'Unphased',
  start_date date,
  due_date date,
  notes text default '',
  deps text default '',
  created_at date not null default current_date,
  updated_at timestamptz default now()
);

-- Enable RLS but allow all authenticated users full access
alter table tasks enable row level security;

create policy "Authenticated users can do everything"
  on tasks
  for all
  using (auth.role() = 'authenticated');
