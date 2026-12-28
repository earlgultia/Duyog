-- Let each musician choose the speed of automatic scrolling in live displays.
alter table public.member_preferences
  add column if not exists auto_scroll_speed integer not null default 25
    check (auto_scroll_speed between 10 and 80);
