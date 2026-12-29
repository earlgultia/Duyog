-- Remove a song from an organization without deleting the song itself.
-- The song owner or an organization manager may perform this action.

create or replace function public.unshare_song_from_organization(p_song_id uuid, p_organization_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  unshared_song_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before removing a shared song.' using errcode = '42501';
  end if;

  update public.songs song
  set organization_id = null
  where song.id = p_song_id
    and song.organization_id = p_organization_id
    and song.deleted_at is null
    and (
      song.owner_id = (select auth.uid())
      or public.can_manage_organization(p_organization_id)
    )
  returning song.id into unshared_song_id;

  if unshared_song_id is null then
    raise exception 'This song is no longer shared here, or you do not have permission to remove it.' using errcode = '42501';
  end if;
  return unshared_song_id;
end;
$$;

revoke all on function public.unshare_song_from_organization(uuid, uuid) from public, anon;
grant execute on function public.unshare_song_from_organization(uuid, uuid) to authenticated;
