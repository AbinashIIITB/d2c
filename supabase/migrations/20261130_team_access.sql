create table if not exists public.d2c_team_members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  role text not null check (role in ('SUPER_ADMIN', 'EDITOR', 'LEADS')),
  leads_scope text not null default 'assigned' check (leads_scope in ('assigned', 'all')),
  active boolean not null default true,
  session_version uuid not null default gen_random_uuid(),
  password_hash text,
  invite_hash text unique,
  invite_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.d2c_lead_assignments (
  lead_id text primary key,
  member_id uuid not null references public.d2c_team_members(id) on delete cascade
);

create index if not exists d2c_lead_assignments_member_idx on public.d2c_lead_assignments(member_id);
alter table public.d2c_team_members enable row level security;
alter table public.d2c_lead_assignments enable row level security;
revoke all on public.d2c_team_members, public.d2c_lead_assignments from anon, authenticated;
grant select, insert, update, delete on public.d2c_team_members, public.d2c_lead_assignments to service_role;
