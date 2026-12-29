-- Organization members can request or join rooms according to the room's approval setting.
-- Organization membership alone still does not grant room access.

create or replace function public.request_organization_room_access(p_room_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  target_room public.rooms%rowtype;
  existing_status text;
  next_status text;
begin
  if current_user_id is null then
    raise exception 'Sign in before requesting room access.' using errcode = '42501';
  end if;

  select room.* into target_room
  from public.rooms room
  where room.id = p_room_id and room.archived_at is null
  for update;

  if not found then
    raise exception 'This room is unavailable or archived.' using errcode = 'P0002';
  end if;
  if target_room.visibility <> 'organization' or target_room.organization_id is null then
    raise exception 'This room does not allow organization-member access requests.' using errcode = '42501';
  end if;
  if not public.is_organization_member(target_room.organization_id) then
    raise exception 'Join the organization before requesting access to its room.' using errcode = '42501';
  end if;
  if target_room.owner_id = current_user_id then
    return 'active';
  end if;

  select membership.status into existing_status
  from public.room_memberships membership
  where membership.room_id = p_room_id and membership.user_id = current_user_id
  for update;

  if existing_status = 'active' then return 'active'; end if;
  if existing_status = 'pending' then return 'pending'; end if;

  -- A declined/revoked request always returns to the manager review queue.
  next_status := case when existing_status = 'revoked' or target_room.require_approval then 'pending' else 'active' end;
  if existing_status = 'revoked' then
    update public.room_memberships
    set status = 'pending', role = 'member'
    where room_id = p_room_id and user_id = current_user_id;
  else
    insert into public.room_memberships (room_id, user_id, role, status)
    values (p_room_id, current_user_id, 'member', next_status);
  end if;
  return next_status;
end;
$$;

revoke all on function public.request_organization_room_access(uuid) from public, anon;
grant execute on function public.request_organization_room_access(uuid) to authenticated;
