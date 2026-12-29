-- Keep a service-role-only record of privileged platform administration actions.
create table if not exists public.platform_admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text not null,
  event_type text not null check (event_type in ('user_suspended', 'user_restored', 'note_published', 'note_deleted')),
  target_user_id uuid references auth.users(id) on delete set null,
  target_email text,
  target_note_id uuid,
  target_label text,
  created_at timestamptz not null default now()
);

create index if not exists platform_admin_audit_events_created_at_idx
  on public.platform_admin_audit_events (created_at desc);

alter table public.platform_admin_audit_events enable row level security;
revoke all on table public.platform_admin_audit_events from anon, authenticated;
grant all on table public.platform_admin_audit_events to service_role;
