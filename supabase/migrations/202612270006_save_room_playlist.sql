-- Replace a room's prepared playlist atomically with immutable song snapshots.
create or replace function public.save_room_playlist(p_room_id uuid, p_items jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item_count integer;
begin
  if auth.uid() is null or not public.can_manage_room(p_room_id) then
    raise exception 'You do not have permission to manage this room.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'Playlist items must be a JSON array.' using errcode = '22023';
  end if;
  if exists (select 1 from public.room_sessions s where s.room_id = p_room_id and s.status in ('live','paused')) then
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
      and not public.can_read_song((item.value ->> 'source_song_id')::uuid)
  ) then
    raise exception 'A playlist source song is not available to this user.' using errcode = '42501';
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

grant execute on function public.save_room_playlist(uuid,jsonb) to authenticated;
