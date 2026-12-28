-- Create an organization and its owner membership as one authorized operation.
create or replace function public.create_organization_with_owner(
  p_name text,
  p_description text default null,
  p_location text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_organization_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create an organization.' using errcode = '42501';
  end if;
  if nullif(trim(p_name), '') is null then
    raise exception 'An organization name is required.' using errcode = '22023';
  end if;
  if char_length(trim(p_name)) > 120 then
    raise exception 'Organization names must be 120 characters or fewer.' using errcode = '22023';
  end if;

  insert into public.organizations (owner_id, name, description, location)
  values (
    current_user_id,
    trim(p_name),
    nullif(trim(coalesce(p_description, '')), ''),
    nullif(trim(coalesce(p_location, '')), '')
  )
  returning id into created_organization_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (created_organization_id, current_user_id, 'owner');

  return created_organization_id;
end;
$$;

revoke all on function public.create_organization_with_owner(text,text,text) from public, anon;
grant execute on function public.create_organization_with_owner(text,text,text) to authenticated;
