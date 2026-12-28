-- Enable immediate organization membership and role updates in open workspaces.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'organization_members'
  ) then
    execute 'alter publication supabase_realtime add table public.organization_members';
  end if;
end;
$$;
