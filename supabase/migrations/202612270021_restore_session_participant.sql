-- Let an authorized room manager restore a previously removed live participant.
create or replace function public.restore_room_session_member(p_session_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_room_id uuid;
  previous_member public.room_session_members;
  updated_member public.room_session_members;
begin
  if auth.uid() is null then
    raise exception 'Sign in before managing session participants.' using errcode = '42501';
  end if;

  select room_id into target_room_id
  from public.room_sessions
  where id = p_session_id and status in ('live','paused');
  if target_room_id is null or not public.can_room_permission(target_room_id, 'manage_members') then
    raise exception 'Your room role does not include managing session participants.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.room_memberships
    where room_id = target_room_id and user_id = p_user_id and status = 'active'
  ) then
    raise exception 'The participant must have active membership in this room.' using errcode = '42501';
  end if;

  select * into previous_member
  from public.room_session_members
  where session_id = p_session_id and user_id = p_user_id
  for update;
  if not found or previous_member.left_at is null or previous_member.departure_reason is distinct from 'removed' then
    raise exception 'That participant is not removed from this session.' using errcode = '22023';
  end if;

  update public.room_session_members
  set left_at = null, departure_reason = null
  where session_id = p_session_id and user_id = p_user_id
  returning * into updated_member;

  perform realtime.broadcast_changes(
    'session:' || p_session_id::text,
    'session.member_joined',
    'UPDATE',
    'room_session_members',
    'public',
    updated_member,
    previous_member
  );
end;
$$;

revoke all on function public.restore_room_session_member(uuid,uuid) from public;
grant execute on function public.restore_room_session_member(uuid,uuid) to authenticated;
