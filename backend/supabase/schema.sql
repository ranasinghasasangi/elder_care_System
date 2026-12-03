-- Run this in Supabase Dashboard -> SQL Editor before starting the app.
create table if not exists public.interactions (
  id bigint generated always as identity primary key,
  medicine text not null,
  item text not null,
  risk text not null check (risk in ('High', 'Moderate', 'Low')),
  evidence text not null check (evidence in ('A', 'B', 'C')),
  explanation text not null,
  unique (medicine, item)
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id),
  action text not null check (action in ('medication-risk-check', 'dose-time-match', 'privacy-disclosure')),
  result text not null check (char_length(result) <= 500),
  created_at timestamptz not null default now()
);

alter table public.interactions enable row level security;
alter table public.audit_logs enable row level security;

create policy "Authenticated users can read interaction references"
  on public.interactions for select to authenticated using (true);

create policy "Users can create their own audit logs"
  on public.audit_logs for insert to authenticated
  with check (user_id = auth.uid());

create policy "Users can read their own audit logs"
  on public.audit_logs for select to authenticated
  using (user_id = auth.uid());

-- Insert reference interactions only from the Dashboard or a secure server.
-- Example:
-- insert into public.interactions (medicine, item, risk, evidence, explanation)
-- values ('warfarin', 'spinach', 'High', 'A', 'Sample pharmacist-reviewed explanation.');
