-- Save each member's preferred transposition without changing the shared song.
create table public.song_transpositions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  target_key text not null check (length(target_key) between 1 and 8),
  updated_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

alter table public.song_transpositions enable row level security;

create policy "song_transpositions_read_self_authorized_song"
  on public.song_transpositions for select to authenticated
  using (user_id = (select auth.uid()) and public.can_read_song(song_id));

create policy "song_transpositions_insert_self_authorized_song"
  on public.song_transpositions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_song(song_id));

create policy "song_transpositions_update_self_authorized_song"
  on public.song_transpositions for update to authenticated
  using (user_id = (select auth.uid()) and public.can_read_song(song_id))
  with check (user_id = (select auth.uid()) and public.can_read_song(song_id));

create policy "song_transpositions_delete_self"
  on public.song_transpositions for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.song_transpositions to authenticated;
