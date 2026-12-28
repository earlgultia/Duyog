-- Make approving a stale request card safe when another update already activated the member.
create or replace function public.approve_room_membership(p_membership_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_room_id uuid;
  target_user_id uuid;
  target_role text;
  target_status text;
  target_session_id uuid;
  joined_member public.room_session_members;
begin
  if auth.uid() is null then
    raise exception 'Sign in before approving room members.' using errcode = '42501';
  end if;

  select room_id, user_id, role, status
  into target_room_id, target_user_id, target_role, target_status
  from public.room_memberships
  where id = p_membership_id
  for update;
  if not found then
    raise exception 'This room request could not be found.' using errcode = 'P0002';
  end if;
  if not public.can_room_permission(target_room_id, 'manage_members') then
    raise exception 'Your room role does not include approving members.' using errcode = '42501';
  end if;
  if target_status = 'active' then
    return;
  end if;
  if target_status <> 'pending' then
    raise exception 'This room request is no longer pending.' using errcode = '55000';
  end if;

  update public.room_memberships
  set status = 'active'
  where id = p_membership_id;

  select id into target_session_id
  from public.room_sessions
  where room_id = target_room_id and status in ('live','paused');
  if target_session_id is not null then
    insert into public.room_session_members (session_id, user_id, role)
    values (target_session_id, target_user_id,
      case when target_role = 'host' then 'host' when target_role = 'co_host' then 'co_host' else 'member' end)
    on conflict (session_id, user_id) do nothing
    returning * into joined_member;

    if found then
      perform realtime.broadcast_changes(
        'session:' || target_session_id::text,
        'session.member_joined',
        'INSERT',
        'room_session_members',
        'public',
        joined_member,
        null::public.room_session_members
      );
    end if;
  end if;
end;
$$;

revoke all on function public.approve_room_membership(uuid) from public;
grant execute on function public.approve_room_membership(uuid) to authenticated;
