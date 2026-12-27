create table public.song_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create index song_favorites_song_idx on public.song_favorites(song_id);
alter table public.song_favorites enable row level security;

create policy "song_favorites_read_self" on public.song_favorites for select to authenticated
using (user_id = (select auth.uid()));
create policy "song_favorites_insert_self_authorized_song" on public.song_favorites for insert to authenticated
with check (user_id = (select auth.uid()) and public.can_read_song(song_id));
create policy "song_favorites_delete_self" on public.song_favorites for delete to authenticated
using (user_id = (select auth.uid()));

grant select, insert, delete on public.song_favorites to authenticated;
