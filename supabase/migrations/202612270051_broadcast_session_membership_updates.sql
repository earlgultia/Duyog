-- Broadcast participant joins and leaves so dashboards can reflect live sessions promptly.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_session_members'
  ) then
    alter publication supabase_realtime add table public.room_session_members;
  end if;
end;
$$;
