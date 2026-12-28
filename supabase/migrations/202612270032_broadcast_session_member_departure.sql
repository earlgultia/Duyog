-- Notify live session participants when someone leaves or is removed.
create or replace function public.broadcast_session_member_departure()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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

drop trigger if exists broadcast_session_member_departure on public.room_session_members;
create trigger broadcast_session_member_departure
after update on public.room_session_members
for each row
when (old.left_at is distinct from new.left_at and new.left_at is not null)
execute function public.broadcast_session_member_departure();
