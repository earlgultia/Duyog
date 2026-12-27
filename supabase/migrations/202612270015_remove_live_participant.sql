-- Remove one participant from the current session without revoking room membership.
create or replace function public.can_read_session_topic(channel_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when channel_topic !~ '^session:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then false
    else exists (
      select 1 from public.room_sessions session
      join public.room_memberships room_member on room_member.room_id = session.room_id
        and room_member.user_id = (select auth.uid()) and room_member.status = 'active'
      join public.room_session_members session_member on session_member.session_id = session.id
        and session_member.user_id = (select auth.uid()) and session_member.left_at is null
      where session.id = split_part(channel_topic, ':', 2)::uuid
    )
  end;
$$;

create or replace function public.remove_room_session_member(p_session_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; target_role text;
begin
  if auth.uid() is null then raise exception 'Sign in before managing session participants.' using errcode = '42501'; end if;
  select session.room_id into target_room_id
  from public.room_sessions session
  where session.id = p_session_id and session.status in ('live','paused');
  if target_room_id is null or not public.can_room_permission(target_room_id, 'manage_members') then
    raise exception 'Your room role does not include managing session participants.' using errcode = '42501';
  end if;
  select role into target_role from public.room_session_members
  where session_id = p_session_id and user_id = p_user_id and left_at is null
  for update;
  if target_role is null then raise exception 'That person is not an active participant in this session.' using errcode = '22023'; end if;
  if target_role = 'host' or p_user_id = auth.uid() then
    raise exception 'The room host cannot be removed, and you cannot remove yourself here.' using errcode = '42501';
  end if;
  update public.room_session_members set left_at = now()
  where session_id = p_session_id and user_id = p_user_id and left_at is null;
end;
$$;
revoke all on function public.remove_room_session_member(uuid,uuid) from public;
grant execute on function public.remove_room_session_member(uuid,uuid) to authenticated;
