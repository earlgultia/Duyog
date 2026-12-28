-- Let requesters see the room name while a request is pending or has been declined.
create policy "Pending requesters may view their room details"
on public.rooms for select to authenticated
using (exists (
  select 1 from public.room_memberships requester
  where requester.room_id = rooms.id
    and requester.user_id = (select auth.uid())
    and requester.status in ('pending','revoked')
));
