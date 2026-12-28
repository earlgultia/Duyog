-- Notify active session participants when a room member joins or rejoins.
create or replace function public.rejoin_room_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_room_id uuid;
  session_status text;
  room_role text;
  existing_reason text;
  existing_left_at timestamptz;
  existing_found boolean := false;
  previous_member public.room_session_members;
  updated_member public.room_session_members;
begin
  if auth.uid() is null then raise exception 'Sign in before joining a session.' using errcode = '42501'; end if;

  select room_id, status into target_room_id, session_status
  from public.room_sessions
  where id = p_session_id and status in ('live','paused');
  if target_room_id is null then raise exception 'This session is no longer active.' using errcode = '55000'; end if;

  select role into room_role
  from public.room_memberships
  where room_id = target_room_id and user_id = auth.uid() and status = 'active';
  if room_role is null then raise exception 'An active room membership is required to join this session.' using errcode = '42501'; end if;

  select * into previous_member
  from public.room_session_members
  where session_id = p_session_id and user_id = auth.uid()
  for update;
  existing_found := found;
  existing_reason := previous_member.departure_reason;
  existing_left_at := previous_member.left_at;

  if existing_reason = 'removed' then
    raise exception 'A room manager removed you from this session. Ask the host to add you back.' using errcode = '42501';
  end if;
  if existing_found and existing_left_at is null then return; end if;

  insert into public.room_session_members (session_id,user_id,role,left_at,departure_reason)
  values (p_session_id,auth.uid(),case when room_role = 'host' then 'host' when room_role = 'co_host' then 'co_host' else 'member' end,null,null)
  on conflict (session_id,user_id) do update set role = excluded.role,left_at = null,departure_reason = null
  returning * into updated_member;

  perform realtime.broadcast_changes(
    'session:' || p_session_id::text,
    'session.member_joined',
    case when existing_found then 'UPDATE' else 'INSERT' end,
    'room_session_members',
    'public',
    updated_member,
    case when existing_found then previous_member else null::public.room_session_members end
  );
end;
$$;

revoke all on function public.rejoin_room_session(uuid) from public;
grant execute on function public.rejoin_room_session(uuid) to authenticated;
