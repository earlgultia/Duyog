-- Atomic session creation, navigation, termination, and private change broadcasts.
create or replace function public.start_room_session(p_room_id uuid, p_title text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_session_id uuid;
  first_room_song_id uuid;
begin
  if auth.uid() is null or not public.can_manage_room(p_room_id) then
    raise exception 'Only an authorized room host can start a session.' using errcode = '42501';
  end if;
  select id into first_room_song_id from public.room_songs where room_id = p_room_id order by position limit 1;
  if first_room_song_id is null then
    raise exception 'Add at least one song to the room playlist before starting a session.' using errcode = '22023';
  end if;

  insert into public.room_sessions (room_id, host_id, title, status)
  values (p_room_id, auth.uid(), nullif(trim(p_title), ''), 'live')
  returning id into new_session_id;

  insert into public.room_session_members (session_id, user_id, role)
  select new_session_id, membership.user_id,
    case when membership.role = 'host' then 'host' when membership.role = 'co_host' then 'co_host' else 'member' end
  from public.room_memberships membership
  where membership.room_id = p_room_id and membership.status = 'active'
  on conflict (session_id, user_id) do nothing;

  insert into public.presentation_states (
    session_id, current_room_song_id, current_song_position, current_section_position, status, revision, updated_by
  ) values (new_session_id, first_room_song_id, 0, 0, 'live', 1, auth.uid());

  return new_session_id;
end;
$$;

create or replace function public.change_presentation(
  p_session_id uuid,
  p_room_song_id uuid,
  p_section_position integer,
  p_status text,
  p_expected_revision bigint
)
returns public.presentation_states
language plpgsql security definer set search_path = '' as $$
declare
  target_room_id uuid;
  song_position integer;
  section_count integer;
  next_state public.presentation_states;
begin
  if auth.uid() is null then raise exception 'Authentication is required.' using errcode = '42501'; end if;
  select room_id into target_room_id from public.room_sessions where id = p_session_id and status <> 'ended';
  if target_room_id is null or not public.can_manage_room(target_room_id) then
    raise exception 'Only a room host or co-host can control this session.' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('live','paused') or p_section_position is null or p_section_position < 0 then
    raise exception 'The requested presentation state is invalid.' using errcode = '22023';
  end if;

  select position, greatest(jsonb_array_length(coalesce(snapshot -> 'sections', '[]'::jsonb)), 1)
  into song_position, section_count
  from public.room_songs where id = p_room_song_id and room_id = target_room_id;
  if song_position is null then raise exception 'That song is not in this room playlist.' using errcode = '22023'; end if;
  if p_section_position >= section_count then raise exception 'That section is not in the song snapshot.' using errcode = '22023'; end if;

  update public.presentation_states
  set current_room_song_id = p_room_song_id,
      current_song_position = song_position,
      current_section_position = p_section_position,
      status = p_status,
      revision = revision + 1,
      updated_by = auth.uid(),
      updated_at = now()
  where session_id = p_session_id and revision = p_expected_revision
  returning * into next_state;
  if next_state.session_id is null then
    raise exception 'Presentation changed on another device. Refresh and try again.' using errcode = '40001';
  end if;
  update public.room_sessions set status = p_status where id = p_session_id;
  return next_state;
end;
$$;

create or replace function public.end_room_session(p_session_id uuid, p_expected_revision bigint)
returns public.presentation_states
language plpgsql security definer set search_path = '' as $$
declare
  target_room_id uuid;
  ended_state public.presentation_states;
begin
  if auth.uid() is null then raise exception 'Authentication is required.' using errcode = '42501'; end if;
  select room_id into target_room_id from public.room_sessions where id = p_session_id and status <> 'ended';
  if target_room_id is null or not public.can_manage_room(target_room_id) then
    raise exception 'Only a room host or co-host can end this session.' using errcode = '42501';
  end if;
  update public.presentation_states
  set status = 'ended', revision = revision + 1, updated_by = auth.uid(), updated_at = now()
  where session_id = p_session_id and revision = p_expected_revision
  returning * into ended_state;
  if ended_state.session_id is null then
    raise exception 'Presentation changed on another device. Refresh and try again.' using errcode = '40001';
  end if;
  update public.room_sessions set status = 'ended', ended_at = now() where id = p_session_id;
  update public.room_session_members set left_at = now() where session_id = p_session_id and left_at is null;
  return ended_state;
end;
$$;

create or replace function public.can_read_session_topic(channel_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when channel_topic !~ '^session:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then false
    else exists (
      select 1 from public.room_sessions session
      join public.room_memberships membership on membership.room_id = session.room_id
      where session.id = split_part(channel_topic, ':', 2)::uuid
        and membership.user_id = (select auth.uid()) and membership.status = 'active'
    )
  end;
$$;

-- Supabase already enables RLS on realtime.messages. Do not ALTER this managed table;
-- the project SQL role is not its owner, and an ALTER TABLE here fails with 42501.
grant usage on schema realtime to authenticated;
grant select on realtime.messages to authenticated;
create policy "Room members may receive session broadcasts" on realtime.messages
for select to authenticated
using (public.can_read_session_topic(realtime.topic()));

create or replace function public.broadcast_presentation_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.broadcast_changes(
    'session:' || new.session_id::text,
    'presentation.changed',
    tg_op,
    tg_table_name,
    tg_table_schema,
    new,
    old
  );
  return new;
end;
$$;
create trigger broadcast_presentation_change
after insert or update on public.presentation_states
for each row execute function public.broadcast_presentation_change();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'presentation_states'
  ) then
    execute 'alter publication supabase_realtime add table public.presentation_states';
  end if;
end;
$$;

grant execute on function public.start_room_session(uuid,text) to authenticated;
grant execute on function public.change_presentation(uuid,uuid,integer,text,bigint) to authenticated;
grant execute on function public.end_room_session(uuid,bigint) to authenticated;
grant execute on function public.can_read_session_topic(text) to authenticated;
