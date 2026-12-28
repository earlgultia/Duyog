-- Enable immediate UI refreshes for room invitations, approvals, and removals.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_memberships'
  ) then
    execute 'alter publication supabase_realtime add table public.room_memberships';
  end if;
end;
$$;
