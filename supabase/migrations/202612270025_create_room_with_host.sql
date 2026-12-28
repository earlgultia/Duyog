-- Create a room and its initial host membership as one authorized operation.
create or replace function public.create_room_with_host(
  p_name text,
  p_description text default null,
  p_service_date date default null,
  p_require_approval boolean default true,
  p_organization_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_room_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create a room.' using errcode = '42501';
  end if;
  if nullif(trim(p_name), '') is null then
    raise exception 'A room name is required.' using errcode = '22023';
  end if;
  if char_length(trim(p_name)) > 120 then
    raise exception 'Room names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if p_organization_id is not null and not public.can_manage_organization(p_organization_id) then
    raise exception 'You cannot create a room for this organization.' using errcode = '42501';
  end if;

  insert into public.rooms (
    owner_id, organization_id, name, description, service_date, visibility, require_approval
  ) values (
    current_user_id, p_organization_id, trim(p_name), nullif(trim(coalesce(p_description, '')), ''),
    p_service_date, case when p_organization_id is null then 'private' else 'organization' end,
    coalesce(p_require_approval, true)
  ) returning id into created_room_id;

  insert into public.room_memberships (room_id, user_id, role, status)
  values (created_room_id, current_user_id, 'host', 'active');

  return created_room_id;
end;
$$;

revoke all on function public.create_room_with_host(text,text,date,boolean,uuid) from public, anon;
grant execute on function public.create_room_with_host(text,text,date,boolean,uuid) to authenticated;
