-- Broadcast personal key preference changes so each signed-in member's songbook stays current.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'song_transpositions'
  ) then
    alter publication supabase_realtime add table public.song_transpositions;
  end if;
end;
$$;
