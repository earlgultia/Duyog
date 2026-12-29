-- Let any organization member share a song they own from their personal library.
-- The song remains owned by its creator; sharing only attaches it to the organization.

create or replace function public.share_song_with_organization(p_song_id uuid, p_organization_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  shared_song_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before sharing a song.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.organizations organization
    where organization.id = p_organization_id
      and (
        organization.owner_id = (select auth.uid())
        or exists (
          select 1 from public.organization_members membership
          where membership.organization_id = organization.id
            and membership.user_id = (select auth.uid())
        )
      )
  ) then
    raise exception 'You must be an organization member to share a song there.' using errcode = '42501';
  end if;

  update public.songs song
  set organization_id = p_organization_id
  where song.id = p_song_id
    and song.owner_id = (select auth.uid())
    and song.organization_id is null
    and song.deleted_at is null
  returning song.id into shared_song_id;

  if shared_song_id is null then
    raise exception 'That song is unavailable, already shared, or not owned by your account.' using errcode = '42501';
  end if;
  return shared_song_id;
end;
$$;

revoke all on function public.share_song_with_organization(uuid, uuid) from public, anon;
grant execute on function public.share_song_with_organization(uuid, uuid) to authenticated;
