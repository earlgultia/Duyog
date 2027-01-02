-- Remove the legacy departure trigger. Migration 032 replaced its behavior
-- with broadcast_session_member_departure, but left the original trigger active.
-- Keeping both causes every participant to receive duplicate departure events.
drop trigger if exists broadcast_session_member_change on public.room_session_members;
drop function if exists public.broadcast_session_member_change();
