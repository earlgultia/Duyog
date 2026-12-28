-- Let room managers identify pending join requesters without exposing profiles broadly.
create policy "Room managers may view pending requester profiles"
on public.profiles for select to authenticated
using (exists (
  select 1
  from public.room_memberships requester
  where requester.user_id = profiles.id
    and requester.status = 'pending'
    and public.can_manage_room(requester.room_id)
));
