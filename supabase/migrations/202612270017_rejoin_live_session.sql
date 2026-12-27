-- Distinguish voluntary departure from manager removal and allow authorized re-entry.
alter table public.room_session_members
  add column departure_reason text check (departure_reason in ('left','removed','session_ended'));

create or replace function public.leave_room_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare participant_role text;
begin
  if auth.uid() is null then raise exception 'Sign in before leaving a session.' using errcode = '42501'; end if;
  select role into participant_role from public.room_session_members
  where session_id = p_session_id and user_id = auth.uid() and left_at is null for update;
  if participant_role is null then raise exception 'You are not an active participant in this session.' using errcode = '42501'; end if;
  if participant_role = 'host' then raise exception 'The host must end the session instead of leaving it.' using errcode = '42501'; end if;
  update public.room_session_members set left_at = now(), departure_reason = 'left'
  where session_id = p_session_id and user_id = auth.uid() and left_at is null;
end;
$$;

create or replace function public.remove_room_session_member(p_session_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; target_role text;
begin
  if auth.uid() is null then raise exception 'Sign in before managing session participants.' using errcode = '42501'; end if;
  select session.room_id into target_room_id from public.room_sessions session
  where session.id = p_session_id and session.status in ('live','paused');
  if target_room_id is null or not public.can_room_permission(target_room_id, 'manage_members') then
    raise exception 'Your room role does not include managing session participants.' using errcode = '42501';
  end if;
  select role into target_role from public.room_session_members
  where session_id = p_session_id and user_id = p_user_id and left_at is null for update;
  if target_role is null then raise exception 'That person is not an active participant in this session.' using errcode = '22023'; end if;
  if target_role = 'host' or p_user_id = auth.uid() then
    raise exception 'The room host cannot be removed, and you cannot remove yourself here.' using errcode = '42501';
  end if;
  update public.room_session_members set left_at = now(), departure_reason = 'removed'
  where session_id = p_session_id and user_id = p_user_id and left_at is null;
end;
$$;

create or replace function public.end_room_session(p_session_id uuid, p_expected_revision bigint)
returns public.presentation_states language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; ended_state public.presentation_states;
begin
  if auth.uid() is null then raise exception 'Authentication is required.' using errcode = '42501'; end if;
  select room_id into target_room_id from public.room_sessions where id = p_session_id and status <> 'ended';
  if target_room_id is null or not public.can_room_permission(target_room_id, 'end_session') then
    raise exception 'You do not have permission to end this session.' using errcode = '42501';
  end if;
  update public.presentation_states set status = 'ended', revision = revision + 1, updated_by = auth.uid(), updated_at = now()
  where session_id = p_session_id and revision = p_expected_revision returning * into ended_state;
  if ended_state.session_id is null then raise exception 'Presentation changed on another device. Refresh and try again.' using errcode = '40001'; end if;
  update public.room_sessions set status = 'ended', ended_at = now() where id = p_session_id;
  update public.room_session_members set left_at = now(), departure_reason = 'session_ended'
  where session_id = p_session_id and left_at is null;
  return ended_state;
end;
$$;

create or replace function public.rejoin_room_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; session_status text; room_role text; existing_reason text; existing_left_at timestamptz; existing_found boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in before joining a session.' using errcode = '42501'; end if;
  select room_id, status into target_room_id, session_status from public.room_sessions
  where id = p_session_id and status in ('live','paused');
  if target_room_id is null then raise exception 'This session is no longer active.' using errcode = '55000'; end if;
  select role into room_role from public.room_memberships
  where room_id = target_room_id and user_id = auth.uid() and status = 'active';
  if room_role is null then raise exception 'An active room membership is required to join this session.' using errcode = '42501'; end if;
  select true, departure_reason, left_at into existing_found, existing_reason, existing_left_at from public.room_session_members
  where session_id = p_session_id and user_id = auth.uid() for update;
  if existing_reason = 'removed' then
    raise exception 'A room manager removed you from this session. Ask the host to add you back.' using errcode = '42501';
  end if;
  if existing_found and existing_left_at is null then return; end if;
  insert into public.room_session_members (session_id,user_id,role,left_at,departure_reason)
  values (p_session_id,auth.uid(),case when room_role = 'host' then 'host' when room_role = 'co_host' then 'co_host' else 'member' end,null,null)
  on conflict (session_id,user_id) do update set role = excluded.role,left_at = null,departure_reason = null;
end;
$$;

revoke all on function public.rejoin_room_session(uuid) from public;
grant execute on function public.rejoin_room_session(uuid) to authenticated;
