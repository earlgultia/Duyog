-- Let song owners and organization managers see their soft-deleted songs for recovery.
create policy "songs_read_deleted_for_restore" on public.songs for select to authenticated
using (
  deleted_at is not null
  and (
    owner_id = (select auth.uid())
    or (organization_id is not null and public.can_manage_organization(organization_id))
  )
);
