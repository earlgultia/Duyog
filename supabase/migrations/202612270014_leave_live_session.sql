-- Allow an authenticated session participant to leave without ending the room session.
create or replace function public.broadcast_session_member_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.left_at is null and new.left_at is not null then
    perform realtime.broadcast_changes(
      'session:' || new.session_id::text,
      'session.member_left',
      tg_op,
      tg_table_name,
      tg_table_schema,
      new,
      old
    );
  end if;
  return new;
end;
$$;
drop trigger if exists broadcast_session_member_change on public.room_session_members;
create trigger broadcast_session_member_change
after update of left_at on public.room_session_members
for each row execute function public.broadcast_session_member_change();

create or replace function public.leave_room_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare participant_role text;
begin
  if auth.uid() is null then raise exception 'Sign in before leaving a session.' using errcode = '42501'; end if;
  select role into participant_role
  from public.room_session_members
  where session_id = p_session_id and user_id = auth.uid() and left_at is null
  for update;
  if participant_role is null then raise exception 'You are not an active participant in this session.' using errcode = '42501'; end if;
  if participant_role = 'host' then raise exception 'The host must end the session instead of leaving it.' using errcode = '42501'; end if;
  update public.room_session_members set left_at = now()
  where session_id = p_session_id and user_id = auth.uid() and left_at is null;
end;
$$;
revoke all on function public.leave_room_session(uuid) from public;
grant execute on function public.leave_room_session(uuid) to authenticated;
