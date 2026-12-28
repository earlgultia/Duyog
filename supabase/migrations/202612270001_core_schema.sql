-- PRAISELY initial schema. Run this file first in Supabase SQL Editor.
create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '', display_name text not null default '',
  instrument_role text, avatar_url text, phone text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, display_name, instrument_role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',''),
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name',''),
    nullif(new.raw_user_meta_data ->> 'instrument_role',''))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create table public.organizations (
  id uuid primary key default gen_random_uuid(), name text not null, description text,
  location text, logo_url text, owner_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','music_director','member')),
  created_at timestamptz not null default now(), unique (organization_id,user_id)
);
create table public.songs (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id),
  organization_id uuid references public.organizations(id) on delete set null,
  title text not null, artist text, composer text, original_key text,
  bpm integer check (bpm is null or bpm between 1 and 400), time_signature text,
  genre text, description text, copyright_info text, is_public boolean not null default false,
  deleted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.song_sections (
  id uuid primary key default gen_random_uuid(), song_id uuid not null references public.songs(id) on delete cascade,
  name text not null, position integer not null check (position >= 0), chordpro text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (song_id,position)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id),
  organization_id uuid references public.organizations(id) on delete set null,
  name text not null, description text,
  visibility text not null default 'private' check (visibility in ('private','organization')),
  require_approval boolean not null default true, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.room_memberships (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('host','co_host','member')),
  status text not null default 'active' check (status in ('pending','active','revoked')),
  created_at timestamptz not null default now(), unique (room_id,user_id)
);
create table public.room_songs (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.rooms(id) on delete cascade,
  source_song_id uuid references public.songs(id) on delete set null,
  position integer not null check (position >= 0), snapshot jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (room_id,position)
);
create table public.room_sessions (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.rooms(id) on delete cascade,
  host_id uuid not null references public.profiles(id), title text,
  status text not null default 'live' check (status in ('live','paused','ended')),
  started_at timestamptz not null default now(), ended_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index room_sessions_one_live_per_room on public.room_sessions(room_id) where status in ('live','paused');
create table public.room_session_members (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.room_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('host','co_host','member')),
  joined_at timestamptz not null default now(), left_at timestamptz, unique (session_id,user_id)
);
create table public.presentation_states (
  session_id uuid primary key references public.room_sessions(id) on delete cascade,
  current_room_song_id uuid references public.room_songs(id) on delete set null,
  current_section_id uuid, current_song_position integer not null default 0 check (current_song_position >= 0),
  current_section_position integer not null default 0 check (current_section_position >= 0),
  status text not null default 'live' check (status in ('live','paused','ended')),
  revision bigint not null default 0 check (revision >= 0), updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create table public.room_invitations (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.rooms(id) on delete cascade,
  token_hash text not null unique, created_by uuid not null references public.profiles(id),
  expires_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now()
);
create table public.member_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  font_size integer not null default 28 check (font_size between 12 and 96),
  show_chords boolean not null default true, transpose_semitones integer not null default 0 check (transpose_semitones between -11 and 11),
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  auto_scroll boolean not null default false, instrument_role text, updated_at timestamptz not null default now()
);
create table public.private_song_notes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid references public.songs(id) on delete cascade,
  room_song_id uuid references public.room_songs(id) on delete cascade, note text not null default '',
  updated_at timestamptz not null default now(), check (num_nonnulls(song_id,room_song_id) = 1)
);
create unique index private_song_notes_user_song on public.private_song_notes(user_id,song_id) where song_id is not null;
create unique index private_song_notes_user_room_song on public.private_song_notes(user_id,room_song_id) where room_song_id is not null;
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete cascade,
  session_id uuid references public.room_sessions(id) on delete cascade,
  action text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create index organization_members_user_idx on public.organization_members(user_id);
create index songs_owner_idx on public.songs(owner_id) where deleted_at is null;
create index songs_organization_idx on public.songs(organization_id) where organization_id is not null;
create index songs_title_idx on public.songs(lower(title));
create index song_sections_song_position_idx on public.song_sections(song_id,position);
create index room_memberships_user_idx on public.room_memberships(user_id,status);
create index room_songs_room_position_idx on public.room_songs(room_id,position);
create index room_sessions_room_started_idx on public.room_sessions(room_id,started_at desc);
create index room_session_members_user_idx on public.room_session_members(user_id,session_id);
create index room_invitations_room_idx on public.room_invitations(room_id);
create index activity_logs_room_created_idx on public.activity_logs(room_id,created_at desc);

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger organizations_updated_at before update on public.organizations for each row execute function public.set_updated_at();
create trigger songs_updated_at before update on public.songs for each row execute function public.set_updated_at();
create trigger song_sections_updated_at before update on public.song_sections for each row execute function public.set_updated_at();
create trigger rooms_updated_at before update on public.rooms for each row execute function public.set_updated_at();
create trigger room_songs_updated_at before update on public.room_songs for each row execute function public.set_updated_at();
create trigger room_sessions_updated_at before update on public.room_sessions for each row execute function public.set_updated_at();
