-- Reversible room archiving with active-session protection.
create or replace function public.guard_room_archiving()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.archived_at is distinct from new.archived_at
     and new.archived_at is not null
     and exists (select 1 from public.room_sessions s where s.room_id = new.id and s.status in ('live','paused')) then
    raise exception 'End the active session before archiving this room.' using errcode = '55000';
  end if;
  return new;
end;
$$;
drop trigger if exists rooms_guard_archiving on public.rooms;
create trigger rooms_guard_archiving before update of archived_at on public.rooms
for each row execute function public.guard_room_archiving();

-- Serialize session start and archive updates on the room row. This prevents a
-- session from being started concurrently with an archive operation.
create or replace function public.start_room_session(p_room_id uuid, p_title text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_session_id uuid; first_room_song_id uuid; target_archived_at timestamptz;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'control_session') then
    raise exception 'You do not have permission to start a room session.' using errcode = '42501';
  end if;
  select archived_at into target_archived_at from public.rooms where id = p_room_id for update;
  if not found then raise exception 'Room could not be found.' using errcode = '22023'; end if;
  if target_archived_at is not null then raise exception 'Restore this room before starting a session.' using errcode = '55000'; end if;
  select id into first_room_song_id from public.room_songs where room_id = p_room_id order by position limit 1;
  if first_room_song_id is null then raise exception 'Add at least one song to the room playlist before starting a session.' using errcode = '22023'; end if;
  insert into public.room_sessions (room_id, host_id, title, status)
  values (p_room_id, auth.uid(), nullif(trim(p_title), ''), 'live') returning id into new_session_id;
  insert into public.room_session_members (session_id, user_id, role)
  select new_session_id, membership.user_id,
    case when membership.role = 'host' then 'host' when membership.role = 'co_host' then 'co_host' else 'member' end
  from public.room_memberships membership where membership.room_id = p_room_id and membership.status = 'active'
  on conflict (session_id, user_id) do nothing;
  insert into public.presentation_states (session_id, current_room_song_id, current_song_position, current_section_position, status, revision, updated_by)
  values (new_session_id, first_room_song_id, 0, 0, 'live', 1, auth.uid());
  return new_session_id;
end;
$$;
