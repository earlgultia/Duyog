-- Published notes are readable through the platform-admin Edge Function only.
-- Normal users never receive direct write access to platform announcements.
create table if not exists public.platform_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists platform_notes_created_at_idx
  on public.platform_notes (created_at desc);

alter table public.platform_notes enable row level security;
revoke all on table public.platform_notes from anon, authenticated;
grant all on table public.platform_notes to service_role;
