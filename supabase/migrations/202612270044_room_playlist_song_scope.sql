-- Restrict organization-shared songs to rooms owned by that same organization.
-- Personal songs and public songs remain usable in any room the user can manage.

create or replace function public.can_use_song_in_room(target_song uuid, target_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.songs song
    join public.rooms room on room.id = target_room
    where song.id = target_song
      and song.deleted_at is null
      and (
        (song.owner_id = (select auth.uid()) and song.organization_id is null)
        or song.is_public
        or (
          song.organization_id is not null
          and song.organization_id = room.organization_id
          and public.is_organization_member(song.organization_id)
        )
      )
  );
$$;

revoke all on function public.can_use_song_in_room(uuid, uuid) from public, anon;
grant execute on function public.can_use_song_in_room(uuid, uuid) to authenticated;

create or replace function public.can_use_song_in_playlist_template(target_song uuid, target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.songs song
    where song.id = target_song and song.deleted_at is null
      and (
        (song.owner_id = (select auth.uid()) and song.organization_id is null)
        or song.is_public
        or (
          target_organization is not null
          and song.organization_id = target_organization
          and public.is_organization_member(target_organization)
        )
      )
  );
$$;

revoke all on function public.can_use_song_in_playlist_template(uuid, uuid) from public, anon;
grant execute on function public.can_use_song_in_playlist_template(uuid, uuid) to authenticated;

create or replace function public.save_playlist_template(
  p_name text,
  p_description text,
  p_organization_id uuid,
  p_items jsonb,
  p_template_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to save a playlist template.' using errcode = '42501';
  end if;
  if nullif(trim(p_name), '') is null or length(trim(p_name)) > 120 then
    raise exception 'Enter a playlist name up to 120 characters.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'Playlist songs must be a JSON array.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where jsonb_typeof(item.value -> 'snapshot') is distinct from 'object'
  ) then
    raise exception 'Every playlist item needs a song snapshot.' using errcode = '22023';
  end if;
  if p_organization_id is not null and not public.can_manage_organization(p_organization_id) then
    raise exception 'You cannot save a shared playlist for this organization.' using errcode = '42501';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where nullif(item.value ->> 'source_song_id', '') is not null
      and not public.can_use_song_in_playlist_template((item.value ->> 'source_song_id')::uuid, p_organization_id)
  ) then
    raise exception 'A template song must be personal, public, or shared with the selected organization.' using errcode = '42501';
  end if;

  if p_template_id is null then
    insert into public.playlist_templates (owner_id, organization_id, name, description)
    values (auth.uid(), p_organization_id, trim(p_name), nullif(trim(p_description), ''))
    returning id into saved_id;
  else
    update public.playlist_templates
    set organization_id = p_organization_id,
        name = trim(p_name),
        description = nullif(trim(p_description), '')
    where id = p_template_id and public.can_manage_playlist_template(id)
    returning id into saved_id;
    if saved_id is null then
      raise exception 'Playlist not found or you do not have permission to edit it.' using errcode = '42501';
    end if;
    delete from public.playlist_template_songs where playlist_id = saved_id;
  end if;

  insert into public.playlist_template_songs (playlist_id, source_song_id, position, snapshot)
  select saved_id,
    nullif(item.value ->> 'source_song_id', '')::uuid,
    (item.ordinality - 1)::integer,
    item.value -> 'snapshot'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality item(value, ordinality);
  return saved_id;
end;
$$;

grant execute on function public.save_playlist_template(text, text, uuid, jsonb, uuid) to authenticated;

create or replace function public.save_room_playlist(p_room_id uuid, p_items jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item_count integer;
  locked_room_id uuid;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'manage_playlist') then
    raise exception 'You do not have permission to edit this room playlist.' using errcode = '42501';
  end if;

  select room.id into locked_room_id
  from public.rooms room
  where room.id = p_room_id
  for update;

  if locked_room_id is null then
    raise exception 'Room not found.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'Playlist items must be a JSON array.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.room_sessions session
    where session.room_id = p_room_id and session.status in ('live', 'paused')
  ) then
    raise exception 'End the active session before replacing its room playlist.' using errcode = '55000';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where jsonb_typeof(item.value -> 'snapshot') is distinct from 'object'
  ) then
    raise exception 'Each playlist item needs a song snapshot object.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where nullif(item.value ->> 'source_song_id', '') is not null
      and not public.can_use_song_in_room((item.value ->> 'source_song_id')::uuid, p_room_id)
  ) then
    raise exception 'A playlist song must be personal, public, or shared with this room’s organization.' using errcode = '42501';
  end if;

  delete from public.room_songs where room_id = p_room_id;
  insert into public.room_songs (room_id, source_song_id, position, snapshot)
  select p_room_id,
    nullif(item.value ->> 'source_song_id', '')::uuid,
    (item.ordinality - 1)::integer,
    item.value -> 'snapshot'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as item(value, ordinality);
  get diagnostics item_count = row_count;
  return item_count;
end;
$$;

grant execute on function public.save_room_playlist(uuid, jsonb) to authenticated;
