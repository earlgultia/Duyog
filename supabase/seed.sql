-- DEVELOPMENT ONLY. Replace the email below with your own confirmed Supabase Auth account.
-- This creates one clearly labeled PRAISELY demo song with empty sections; no copyrighted lyrics are included.
do $$
declare
  demo_user_id uuid;
  demo_song_id uuid;
begin
  select id into demo_user_id
  from auth.users
  where lower(email) = lower('replace-with-your-dev-user@example.com')
  limit 1;

  if demo_user_id is null then
    raise exception 'Update the email in supabase/seed.sql to an existing development account.';
  end if;

  select id into demo_song_id
  from public.songs
  where owner_id = demo_user_id and title = 'PRAISELY Demo Song' and deleted_at is null
  limit 1;

  if demo_song_id is null then
    insert into public.songs (owner_id, title, artist, original_key, bpm, time_signature, genre, description)
    values (demo_user_id, 'PRAISELY Demo Song', 'PRAISELY Demo', 'G', 72, '4/4', 'Demo', 'Development-only sample record. Replace or remove before production.')
    returning id into demo_song_id;
  end if;

  insert into public.song_sections (song_id, name, position, chordpro)
  select demo_song_id, section.name, section.position, ''
  from (values ('Intro', 0), ('Verse 1', 1), ('Chorus', 2)) as section(name, position)
  where not exists (
    select 1 from public.song_sections existing
    where existing.song_id = demo_song_id and existing.position = section.position
  );
end;
$$;
