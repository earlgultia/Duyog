-- Preserve the exact prepared set when a worship session begins.
alter table public.room_sessions
  add column if not exists playlist_snapshot jsonb not null default '[]'::jsonb;

create or replace function public.capture_room_session_playlist()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.playlist_snapshot = '[]'::jsonb then
    new.playlist_snapshot := coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', room_song.id,
          'position', room_song.position,
          'snapshot', room_song.snapshot
        ) order by room_song.position
      )
      from public.room_songs room_song
      where room_song.room_id = new.room_id
    ), '[]'::jsonb);
  end if;
  if jsonb_typeof(new.playlist_snapshot) <> 'array' then
    raise exception 'The session playlist snapshot must be an array.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists room_sessions_capture_playlist on public.room_sessions;
create trigger room_sessions_capture_playlist
before insert on public.room_sessions
for each row execute function public.capture_room_session_playlist();
