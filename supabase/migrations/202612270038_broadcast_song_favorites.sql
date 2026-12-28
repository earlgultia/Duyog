-- Publish favorite changes so open song libraries stay in sync across devices.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'song_favorites'
  ) then
    execute 'alter publication supabase_realtime add table public.song_favorites';
  end if;
end;
$$;
