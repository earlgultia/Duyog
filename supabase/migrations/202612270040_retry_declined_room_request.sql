drop policy if exists "room_memberships_retry_declined_request" on public.room_memberships;
create policy "room_memberships_retry_declined_request" on public.room_memberships
for update to authenticated
using (
  user_id = (select auth.uid())
  and role = 'member'
  and status = 'revoked'
)
with check (
  user_id = (select auth.uid())
  and role = 'member'
  and status = 'pending'
);

comment on policy "room_memberships_retry_declined_request" on public.room_memberships is
  'Allows a requester to retry a declined room membership request without deleting and reinserting the membership row.';
