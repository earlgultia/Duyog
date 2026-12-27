-- Store each room's preferred lifetime for newly created invitations.
alter table public.rooms
  add column invitation_expiry_hours integer not null default 24
  check (invitation_expiry_hours between 1 and 168);
