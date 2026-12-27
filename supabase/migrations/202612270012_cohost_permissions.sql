-- Configurable room co-host permissions. Run after 202612270011_room_service_dates.sql.
alter table public.room_memberships
  add column co_host_permissions jsonb not null default '{"manage_playlist":true,"manage_invitations":true,"manage_members":false,"control_session":true,"end_session":false}'::jsonb;
alter table public.room_memberships add constraint room_memberships_cohost_permissions_valid check (
  jsonb_typeof(co_host_permissions) = 'object'
  and jsonb_typeof(co_host_permissions -> 'manage_playlist') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'manage_invitations') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'manage_members') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'control_session') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'end_session') = 'boolean'
);

create or replace function public.can_room_permission(target_room uuid, permission_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms room
    where room.id = target_room and room.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.room_memberships membership
    where membership.room_id = target_room and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and (membership.role = 'host' or (membership.role = 'co_host'
        and membership.co_host_permissions ->> permission_key = 'true'))
  );
$$;

create or replace function public.guard_cohost_permission_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.co_host_permissions is distinct from old.co_host_permissions)
     and not public.can_promote_room_member(old.room_id) then
    raise exception 'Only the room host can change co-host permissions.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists room_memberships_guard_cohost_permissions on public.room_memberships;
create trigger room_memberships_guard_cohost_permissions
before update on public.room_memberships
for each row execute function public.guard_cohost_permission_changes();

-- Members with a single enabled capability remain room members for reads, but do not
-- gain unrelated write permissions from the older broad manager policies.
drop policy if exists "rooms_update_manager" on public.rooms;
create policy "rooms_update_authorized_manager" on public.rooms for update to authenticated
using (public.can_room_permission(id, 'manage_members'))
with check (public.can_room_permission(id, 'manage_members'));

drop policy if exists "room_memberships_insert_limited_roles" on public.room_memberships;
drop policy if exists "room_memberships_insert_manager_or_self_request" on public.room_memberships;
drop policy if exists "room_memberships_update_limited_roles" on public.room_memberships;
drop policy if exists "room_memberships_update_manager" on public.room_memberships;
drop policy if exists "room_memberships_delete_manager_or_self_limited" on public.room_memberships;
drop policy if exists "room_memberships_delete_manager_or_self" on public.room_memberships;
create policy "room_memberships_insert_permission_checked" on public.room_memberships for insert to authenticated
with check (
  (public.can_room_permission(room_id, 'manage_members') and role = 'member')
  or (public.can_promote_room_member(room_id) and role = 'co_host')
  or (user_id = (select auth.uid()) and role = 'member' and status = 'pending')
  or (user_id = (select auth.uid()) and role = 'host' and status = 'active' and exists (
    select 1 from public.rooms room where room.id = room_id and room.owner_id = (select auth.uid())
  ))
);
create policy "room_memberships_update_permission_checked" on public.room_memberships for update to authenticated
using (public.can_room_permission(room_id, 'manage_members'))
with check (public.can_room_permission(room_id, 'manage_members') and role in ('member','co_host'));
create policy "room_memberships_delete_permission_checked" on public.room_memberships for delete to authenticated
using (user_id = (select auth.uid()) or (public.can_room_permission(room_id, 'manage_members') and role <> 'host'));

drop policy if exists "room_songs_insert_manager" on public.room_songs;
drop policy if exists "room_songs_update_manager" on public.room_songs;
drop policy if exists "room_songs_delete_manager" on public.room_songs;
create policy "room_songs_insert_playlist_manager" on public.room_songs for insert to authenticated
with check (public.can_room_permission(room_id, 'manage_playlist'));
create policy "room_songs_update_playlist_manager" on public.room_songs for update to authenticated
using (public.can_room_permission(room_id, 'manage_playlist')) with check (public.can_room_permission(room_id, 'manage_playlist'));
create policy "room_songs_delete_playlist_manager" on public.room_songs for delete to authenticated
using (public.can_room_permission(room_id, 'manage_playlist'));

drop policy if exists "room_invitations_read_managers" on public.room_invitations;
drop policy if exists "room_invitations_insert_managers" on public.room_invitations;
drop policy if exists "room_invitations_update_managers" on public.room_invitations;
drop policy if exists "room_invitations_delete_managers" on public.room_invitations;
create policy "room_invitations_read_authorized" on public.room_invitations for select to authenticated
using (public.can_room_permission(room_id, 'manage_invitations'));
create policy "room_invitations_insert_authorized" on public.room_invitations for insert to authenticated
with check (created_by = (select auth.uid()) and public.can_room_permission(room_id, 'manage_invitations'));
create policy "room_invitations_update_authorized" on public.room_invitations for update to authenticated
using (public.can_room_permission(room_id, 'manage_invitations')) with check (public.can_room_permission(room_id, 'manage_invitations'));
create policy "room_invitations_delete_authorized" on public.room_invitations for delete to authenticated
using (public.can_room_permission(room_id, 'manage_invitations'));

drop policy if exists "room_sessions_insert_manager" on public.room_sessions;
drop policy if exists "room_sessions_update_manager" on public.room_sessions;
-- Session lifecycle and state changes are only available through the guarded RPCs below.

create or replace function public.save_room_playlist(p_room_id uuid, p_items jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare item_count integer;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'manage_playlist') then
    raise exception 'You do not have permission to edit this room playlist.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'Playlist items must be a JSON array.' using errcode = '22023';
  end if;
  if exists (select 1 from public.room_sessions s where s.room_id = p_room_id and s.status in ('live','paused')) then
    raise exception 'End the active session before replacing its room playlist.' using errcode = '55000';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where jsonb_typeof(item.value -> 'snapshot') is distinct from 'object') then
    raise exception 'Each playlist item needs a song snapshot object.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
    where nullif(item.value ->> 'source_song_id', '') is not null
      and not public.can_read_song((item.value ->> 'source_song_id')::uuid)) then
    raise exception 'A playlist source song is not available to this user.' using errcode = '42501';
  end if;
  delete from public.room_songs where room_id = p_room_id;
  insert into public.room_songs (room_id, source_song_id, position, snapshot)
  select p_room_id, nullif(item.value ->> 'source_song_id', '')::uuid,
    (item.ordinality - 1)::integer, item.value -> 'snapshot'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as item(value, ordinality);
  get diagnostics item_count = row_count;
  return item_count;
end;
$$;
grant execute on function public.save_room_playlist(uuid,jsonb) to authenticated;

create or replace function public.start_room_session(p_room_id uuid, p_title text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_session_id uuid; first_room_song_id uuid;
begin
  if auth.uid() is null or not public.can_room_permission(p_room_id, 'control_session') then
    raise exception 'You do not have permission to start a room session.' using errcode = '42501';
  end if;
  select id into first_room_song_id from public.room_songs where room_id = p_room_id order by position limit 1;
  if first_room_song_id is null then raise exception 'Add at least one song to the room playlist before starting a session.' using errcode = '22023'; end if;
  insert into public.room_sessions (room_id, host_id, title, status)
  values (p_room_id, auth.uid(), nullif(trim(p_title), ''), 'live') returning id into new_session_id;
  insert into public.room_session_members (session_id, user_id, role)
  select new_session_id, membership.user_id,
    case when membership.role = 'host' then 'host' when membership.role = 'co_host' then 'co_host' else 'member' end
  from public.room_memberships membership where membership.room_id = p_room_id and membership.status = 'active'
  on conflict (session_id, user_id) do nothing;
  insert into public.presentation_states (session_id, current_room_song_id, current_song_position, current_section_position, status, revision, updated_by)
  values (new_session_id, first_room_song_id, 0, 0, 'live', 1, auth.uid());
  return new_session_id;
end;
$$;

create or replace function public.change_presentation(
  p_session_id uuid, p_room_song_id uuid, p_section_position integer, p_status text, p_expected_revision bigint
)
returns public.presentation_states language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; song_position integer; section_count integer; next_state public.presentation_states;
begin
  if auth.uid() is null then raise exception 'Authentication is required.' using errcode = '42501'; end if;
  select room_id into target_room_id from public.room_sessions where id = p_session_id and status <> 'ended';
  if target_room_id is null or not public.can_room_permission(target_room_id, 'control_session') then
    raise exception 'You do not have permission to control this session.' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('live','paused') or p_section_position is null or p_section_position < 0 then
    raise exception 'The requested presentation state is invalid.' using errcode = '22023';
  end if;
  select position, greatest(jsonb_array_length(coalesce(snapshot -> 'sections', '[]'::jsonb)), 1)
  into song_position, section_count from public.room_songs where id = p_room_song_id and room_id = target_room_id;
  if song_position is null then raise exception 'That song is not in this room playlist.' using errcode = '22023'; end if;
  if p_section_position >= section_count then raise exception 'That section is not in the song snapshot.' using errcode = '22023'; end if;
  update public.presentation_states set current_room_song_id = p_room_song_id, current_song_position = song_position,
    current_section_position = p_section_position, status = p_status, revision = revision + 1,
    updated_by = auth.uid(), updated_at = now()
  where session_id = p_session_id and revision = p_expected_revision returning * into next_state;
  if next_state.session_id is null then raise exception 'Presentation changed on another device. Refresh and try again.' using errcode = '40001'; end if;
  update public.room_sessions set status = p_status where id = p_session_id;
  return next_state;
end;
$$;

create or replace function public.end_room_session(p_session_id uuid, p_expected_revision bigint)
returns public.presentation_states language plpgsql security definer set search_path = '' as $$
declare target_room_id uuid; ended_state public.presentation_states;
begin
  if auth.uid() is null then raise exception 'Authentication is required.' using errcode = '42501'; end if;
  select room_id into target_room_id from public.room_sessions where id = p_session_id and status <> 'ended';
  if target_room_id is null or not public.can_room_permission(target_room_id, 'end_session') then
    raise exception 'You do not have permission to end this session.' using errcode = '42501';
  end if;
  update public.presentation_states set status = 'ended', revision = revision + 1, updated_by = auth.uid(), updated_at = now()
  where session_id = p_session_id and revision = p_expected_revision returning * into ended_state;
  if ended_state.session_id is null then raise exception 'Presentation changed on another device. Refresh and try again.' using errcode = '40001'; end if;
  update public.room_sessions set status = 'ended', ended_at = now() where id = p_session_id;
  update public.room_session_members set left_at = now() where session_id = p_session_id and left_at is null;
  return ended_state;
end;
$$;

grant execute on function public.can_room_permission(uuid,text) to authenticated;
