-- Preserve the room schedule as it was when a session began.
alter table public.room_sessions
  add column if not exists service_snapshot jsonb not null default '{}'::jsonb;

create or replace function public.capture_room_session_service_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  scheduled_date date;
  scheduled_time time without time zone;
  scheduled_location text;
begin
  select room.service_date, room.service_time, room.service_location
  into scheduled_date, scheduled_time, scheduled_location
  from public.rooms room
  where room.id = new.room_id;

  new.service_snapshot := jsonb_build_object(
    'date', scheduled_date,
    'time', scheduled_time,
    'location', scheduled_location
  );
  return new;
end;
$$;

drop trigger if exists room_sessions_capture_service_details on public.room_sessions;
create trigger room_sessions_capture_service_details
before insert on public.room_sessions
for each row execute function public.capture_room_session_service_details();
