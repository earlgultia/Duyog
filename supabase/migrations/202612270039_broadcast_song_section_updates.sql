-- Publish lyric and chord section changes for open song detail displays.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'song_sections'
  ) then
    execute 'alter publication supabase_realtime add table public.song_sections';
  end if;
end;
$$;
