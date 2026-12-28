-- Keep room playlist writes and session starts in the same per-room lock.
-- This prevents a start from capturing a partially replaced playlist and
-- prevents two hosts from creating concurrent live sessions for one room.

create or replace function public.save_room_playlist(p_room_id uuid, p_items jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item_count integer;
  locked_room_id uuid;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'manage_playlist') then
    raise exception 'You do not have permission to edit this room playlist.' using errcode = '42501';
  end if;

  select room.id into locked_room_id
  from public.rooms room
  where room.id = p_room_id
  for update;

  if locked_room_id is null then
    raise exception 'Room not found.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'Playlist items must be a JSON array.' using errcode = '22023';
  end if;
  if exists (select 1 from public.room_sessions session where session.room_id = p_room_id and session.status in ('live', 'paused')) then
    raise exception 'End the active session before replacing its room playlist.' using errcode = '55000';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where jsonb_typeof(item.value -> 'snapshot') is distinct from 'object'
  ) then
    raise exception 'Each playlist item needs a song snapshot object.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where nullif(item.value ->> 'source_song_id', '') is not null
      and not public.can_read_song((item.value ->> 'source_song_id')::uuid)
  ) then
    raise exception 'A playlist source song is not available to this user.' using errcode = '42501';
  end if;

  delete from public.room_songs where room_id = p_room_id;
  insert into public.room_songs (room_id, source_song_id, position, snapshot)
  select p_room_id, nullif(item.value ->> 'source_song_id', '')::uuid,
    (item.ordinality - 1)::integer, item.value -> 'snapshot'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as item(value, ordinality);
  get diagnostics item_count = row_count;
  return item_count;
end;
$$;
grant execute on function public.save_room_playlist(uuid, jsonb) to authenticated;

create or replace function public.start_room_session(p_room_id uuid, p_title text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_session_id uuid;
  active_session_id uuid;
  first_room_song_id uuid;
  locked_room_id uuid;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'control_session') then
    raise exception 'You do not have permission to start a room session.' using errcode = '42501';
  end if;

  select room.id into locked_room_id
  from public.rooms room
  where room.id = p_room_id
  for update;

  if locked_room_id is null then
    raise exception 'Room not found.' using errcode = 'P0002';
  end if;

  select session.id into active_session_id
  from public.room_sessions session
  where session.room_id = p_room_id and session.status in ('live', 'paused')
  order by session.started_at desc
  limit 1;
  if active_session_id is not null then
    return active_session_id;
  end if;

  select room_song.id into first_room_song_id
  from public.room_songs room_song
  where room_song.room_id = p_room_id
  order by room_song.position
  limit 1;
  if first_room_song_id is null then
    raise exception 'Add at least one song to the room playlist before starting a session.' using errcode = '22023';
  end if;

  insert into public.room_sessions (room_id, host_id, title, status)
  values (p_room_id, auth.uid(), nullif(trim(p_title), ''), 'live')
  returning id into new_session_id;

  insert into public.room_session_members (session_id, user_id, role)
  select new_session_id, membership.user_id,
    case when membership.role = 'host' then 'host' when membership.role = 'co_host' then 'co_host' else 'member' end
  from public.room_memberships membership
  where membership.room_id = p_room_id and membership.status = 'active'
  on conflict (session_id, user_id) do nothing;

  insert into public.presentation_states (session_id, current_room_song_id, current_song_position, current_section_position, status, revision, updated_by)
  values (new_session_id, first_room_song_id, 0, 0, 'live', 1, auth.uid());

  return new_session_id;
end;
$$;
grant execute on function public.start_room_session(uuid, text) to authenticated;

-- Let a room detail page receive session start/end changes immediately.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_sessions'
  ) then
    execute 'alter publication supabase_realtime add table public.room_sessions';
  end if;
end;
$$;
