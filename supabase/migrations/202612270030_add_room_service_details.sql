-- Optional service time and location details for room schedules.
alter table public.rooms
  add column if not exists service_time time without time zone,
  add column if not exists service_location text;

alter table public.rooms
  drop constraint if exists rooms_service_location_length_check;

alter table public.rooms
  add constraint rooms_service_location_length_check
  check (service_location is null or char_length(service_location) <= 180);

-- Keep room creation and its initial host membership atomic, then apply the
-- optional schedule details before the transaction commits.
create or replace function public.create_room_with_schedule_details(
  p_name text,
  p_description text default null,
  p_service_date date default null,
  p_service_time time without time zone default null,
  p_service_location text default null,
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
  normalized_location text := nullif(trim(coalesce(p_service_location, '')), '');
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create a room.' using errcode = '42501';
  end if;
  if normalized_location is not null and char_length(normalized_location) > 180 then
    raise exception 'Service locations must be 180 characters or fewer.' using errcode = '22023';
  end if;

  created_room_id := public.create_room_with_host(
    p_name,
    p_description,
    p_service_date,
    p_require_approval,
    p_organization_id
  );

  update public.rooms
  set service_time = p_service_time,
      service_location = normalized_location
  where id = created_room_id;

  return created_room_id;
end;
$$;

revoke all on function public.create_room_with_schedule_details(text,text,date,time without time zone,text,boolean,uuid) from public, anon;
grant execute on function public.create_room_with_schedule_details(text,text,date,time without time zone,text,boolean,uuid) to authenticated;
