-- Store the next planned worship service for reusable rooms.
alter table public.rooms add column if not exists service_date date;
create index if not exists rooms_service_date_idx on public.rooms(service_date) where service_date is not null and archived_at is null;
