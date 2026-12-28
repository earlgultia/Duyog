-- Let organization members see each other's profiles and shared room playlists.
drop policy if exists "profiles_select_self_or_shared_room" on public.profiles;
create policy "profiles_select_self_or_shared_room_or_organization" on public.profiles for select to authenticated
using (id = (select auth.uid()) or exists (
  select 1 from public.room_memberships mine
  join public.room_memberships theirs on theirs.room_id = mine.room_id
  where mine.user_id = (select auth.uid()) and mine.status = 'active'
    and theirs.user_id = profiles.id and theirs.status = 'active'
) or exists (
  select 1 from public.organization_members mine
  join public.organization_members theirs on theirs.organization_id = mine.organization_id
  where mine.user_id = (select auth.uid()) and theirs.user_id = profiles.id
));

drop policy if exists "room_songs_read_room" on public.room_songs;
create policy "room_songs_read_room_or_shared_organization" on public.room_songs for select to authenticated
using (public.is_room_member(room_id) or exists (
  select 1 from public.rooms room
  where room.id = public.room_songs.room_id and room.visibility = 'organization'
    and room.organization_id is not null and public.is_organization_member(room.organization_id)
));

-- Keep role changes from granting host/admin powers to another user.
create or replace function public.can_admin_organization(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organizations o where o.id = target_org and o.owner_id = (select auth.uid()))
    or exists (select 1 from public.organization_members m where m.organization_id = target_org
      and m.user_id = (select auth.uid()) and m.role in ('owner','admin'));
$$;
drop policy if exists "organization_members_insert_managers" on public.organization_members;
create policy "organization_members_insert_limited_roles" on public.organization_members for insert to authenticated
with check (
  (public.can_admin_organization(organization_id) and role in ('member','music_director'))
  or (user_id = (select auth.uid()) and role = 'owner' and exists (
    select 1 from public.organizations o where o.id = organization_id and o.owner_id = (select auth.uid())
  ))
);
drop policy if exists "organization_members_update_managers" on public.organization_members;
create policy "organization_members_update_limited_roles" on public.organization_members for update to authenticated
using (public.can_admin_organization(organization_id))
with check (public.can_admin_organization(organization_id) and role in ('admin','music_director','member'));
drop policy if exists "organization_members_delete_managers_or_self" on public.organization_members;
create policy "organization_members_delete_admin_or_self" on public.organization_members for delete to authenticated
using (user_id = (select auth.uid()) or (public.can_admin_organization(organization_id) and role <> 'owner'));
grant execute on function public.can_admin_organization(uuid) to authenticated;

drop policy if exists "room_memberships_insert_manager_or_self_request" on public.room_memberships;
create or replace function public.can_promote_room_member(target_room uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rooms room where room.id = target_room and room.owner_id = (select auth.uid()))
    or exists (select 1 from public.room_memberships membership where membership.room_id = target_room
      and membership.user_id = (select auth.uid()) and membership.role = 'host' and membership.status = 'active');
$$;
create policy "room_memberships_insert_limited_roles" on public.room_memberships for insert to authenticated
with check (
  (public.can_manage_room(room_id) and role = 'member')
  or (public.can_manage_room(room_id) and role = 'co_host' and public.can_promote_room_member(room_id))
  or (user_id = (select auth.uid()) and role = 'member' and status = 'pending')
  or (user_id = (select auth.uid()) and role = 'host' and status = 'active' and exists (
    select 1 from public.rooms room where room.id = room_id and room.owner_id = (select auth.uid())
  ))
);
drop policy if exists "room_memberships_update_manager" on public.room_memberships;
create policy "room_memberships_update_limited_roles" on public.room_memberships for update to authenticated
using (public.can_manage_room(room_id) and (role <> 'host' or public.can_promote_room_member(room_id)))
with check (public.can_manage_room(room_id) and (role = 'member' or (role = 'co_host' and public.can_promote_room_member(room_id))));
drop policy if exists "room_memberships_delete_manager_or_self" on public.room_memberships;
create policy "room_memberships_delete_manager_or_self_limited" on public.room_memberships for delete to authenticated
using (user_id = (select auth.uid()) or (public.can_manage_room(room_id) and role <> 'host'));
grant execute on function public.can_promote_room_member(uuid) to authenticated;
drop policy if exists "room_sessions_update_manager" on public.room_sessions;
drop policy if exists "room_session_members_update_manager" on public.room_session_members;
drop policy if exists "room_session_members_insert_self_or_manager" on public.room_session_members;
create policy "room_session_members_insert_authorized_member" on public.room_session_members for insert to authenticated
with check (
  user_id = (select auth.uid()) and role = 'member' and exists (
    select 1 from public.room_sessions session
    join public.room_memberships membership on membership.room_id = session.room_id
    where session.id = session_id and membership.user_id = (select auth.uid()) and membership.status = 'active'
  )
);

-- Playlist writes go through the atomic RPC, which refuses changes during a live session.
alter function public.save_room_playlist(uuid,jsonb) security definer;
drop policy if exists "room_songs_insert_manager" on public.room_songs;
drop policy if exists "room_songs_update_manager" on public.room_songs;
drop policy if exists "room_songs_delete_manager" on public.room_songs;

drop function if exists public.save_song_with_sections(uuid,text,text,text,text,integer,text,text,text,text,jsonb);
create function public.save_song_with_sections(
  p_song_id uuid,
  p_title text,
  p_artist text,
  p_composer text,
  p_original_key text,
  p_bpm integer,
  p_time_signature text,
  p_genre text,
  p_description text,
  p_copyright_info text,
  p_sections jsonb,
  p_organization_id uuid default null
)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare saved_song_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication is required to save a song.' using errcode = '42501'; end if;
  if nullif(trim(p_title), '') is null then raise exception 'A song title is required.' using errcode = '22023'; end if;
  if p_bpm is not null and (p_bpm < 1 or p_bpm > 400) then raise exception 'BPM must be between 1 and 400.' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p_sections, '[]'::jsonb)) <> 'array' then raise exception 'Sections must be a JSON array.' using errcode = '22023'; end if;
  if p_organization_id is not null and not public.can_manage_organization(p_organization_id) then
    raise exception 'You cannot save songs to this organization.' using errcode = '42501';
  end if;

  if p_song_id is null then
    insert into public.songs (owner_id, organization_id, title, artist, composer, original_key, bpm, time_signature, genre, description, copyright_info)
    values (auth.uid(), p_organization_id, trim(p_title), nullif(trim(p_artist), ''), nullif(trim(p_composer), ''),
      nullif(trim(p_original_key), ''), p_bpm, nullif(trim(p_time_signature), ''), nullif(trim(p_genre), ''),
      nullif(trim(p_description), ''), nullif(trim(p_copyright_info), ''))
    returning id into saved_song_id;
  else
    update public.songs
    set title = trim(p_title), artist = nullif(trim(p_artist), ''), composer = nullif(trim(p_composer), ''),
        original_key = nullif(trim(p_original_key), ''), bpm = p_bpm,
        time_signature = nullif(trim(p_time_signature), ''), genre = nullif(trim(p_genre), ''),
        description = nullif(trim(p_description), ''), copyright_info = nullif(trim(p_copyright_info), ''),
        organization_id = p_organization_id
    where id = p_song_id and deleted_at is null
    returning id into saved_song_id;
    if saved_song_id is null then raise exception 'Song not found or you do not have permission to edit it.' using errcode = '42501'; end if;
    delete from public.song_sections where song_id = saved_song_id;
  end if;

  insert into public.song_sections (song_id, name, position, chordpro)
  select saved_song_id,
         coalesce(nullif(trim(section.value ->> 'name'), ''), 'Section ' || section.ordinality::text),
         (section.ordinality - 1)::integer,
         coalesce(section.value ->> 'chordpro', '')
  from jsonb_array_elements(coalesce(p_sections, '[]'::jsonb)) with ordinality as section(value, ordinality);
  return saved_song_id;
end;
$$;
grant execute on function public.save_song_with_sections(uuid,text,text,text,text,integer,text,text,text,text,jsonb,uuid) to authenticated;

create or replace function public.add_organization_member_by_email(p_organization_id uuid, p_email text, p_role text default 'member')
returns uuid language plpgsql security definer set search_path = '' as $$
declare invited_user_id uuid;
begin
  if auth.uid() is null or not public.can_manage_organization(p_organization_id) then
    raise exception 'Only an organization manager can add members.' using errcode = '42501';
  end if;
  if p_role not in ('member','music_director') then
    raise exception 'Choose Member or Music Director for the new member.' using errcode = '22023';
  end if;
  select id into invited_user_id from auth.users
  where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null
  limit 1;
  if invited_user_id is null then
    raise exception 'No confirmed PRAISELY account was found for that email.' using errcode = '22023';
  end if;
  insert into public.organization_members (organization_id,user_id,role)
  values (p_organization_id,invited_user_id,p_role)
  on conflict (organization_id,user_id) do update set role = excluded.role;
  return invited_user_id;
end;
$$;
revoke all on function public.add_organization_member_by_email(uuid,text,text) from public;
grant execute on function public.add_organization_member_by_email(uuid,text,text) to authenticated;
