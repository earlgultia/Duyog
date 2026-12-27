-- Persist device-specific display choices for each musician.
alter table public.member_preferences
  add column if not exists keep_screen_awake boolean not null default false,
  add column if not exists orientation text not null default 'auto'
    check (orientation in ('auto','portrait','landscape'));
