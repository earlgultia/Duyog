-- Save songs and their sections atomically while checking permissions explicitly.
-- This avoids relying on a client's table-level songs INSERT policy while keeping
-- personal and organization ownership rules enforced inside the RPC.
create or replace function public.save_song_with_sections(
  p_song_id uuid,
  p_title text,
  p_artist text,
  p_composer text,
  p_original_key text,
  p_bpm integer,
  p_time_signature text,
  p_genre text,
  p_description text,
  p_copyright_info text,
  p_sections jsonb,
  p_organization_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  saved_song_id uuid;
  current_owner_id uuid;
  current_organization_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to save a song.' using errcode = '42501';
  end if;
  if nullif(trim(p_title), '') is null then
    raise exception 'A song title is required.' using errcode = '22023';
  end if;
  if p_bpm is not null and (p_bpm < 1 or p_bpm > 400) then
    raise exception 'BPM must be between 1 and 400.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_sections, '[]'::jsonb)) <> 'array' then
    raise exception 'Sections must be a JSON array.' using errcode = '22023';
  end if;
  if p_organization_id is not null and not public.can_manage_organization(p_organization_id) then
    raise exception 'You cannot save songs to this organization.' using errcode = '42501';
  end if;

  if p_song_id is null then
    insert into public.songs (
      owner_id, organization_id, title, artist, composer, original_key, bpm,
      time_signature, genre, description, copyright_info
    ) values (
      current_user_id, p_organization_id, trim(p_title), nullif(trim(p_artist), ''),
      nullif(trim(p_composer), ''), nullif(trim(p_original_key), ''), p_bpm,
      nullif(trim(p_time_signature), ''), nullif(trim(p_genre), ''),
      nullif(trim(p_description), ''), nullif(trim(p_copyright_info), '')
    ) returning id into saved_song_id;
  else
    select s.owner_id, s.organization_id
      into current_owner_id, current_organization_id
      from public.songs s
     where s.id = p_song_id and s.deleted_at is null
     for update;

    if not found then
      raise exception 'Song not found or you do not have permission to edit it.' using errcode = '42501';
    end if;
    if current_owner_id <> current_user_id and (
      current_organization_id is null
      or not public.can_manage_organization(current_organization_id)
      or p_organization_id is distinct from current_organization_id
    ) then
      raise exception 'Song not found or you do not have permission to edit it.' using errcode = '42501';
    end if;

    update public.songs s
       set title = trim(p_title),
           artist = nullif(trim(p_artist), ''),
           composer = nullif(trim(p_composer), ''),
           original_key = nullif(trim(p_original_key), ''),
           bpm = p_bpm,
           time_signature = nullif(trim(p_time_signature), ''),
           genre = nullif(trim(p_genre), ''),
           description = nullif(trim(p_description), ''),
           copyright_info = nullif(trim(p_copyright_info), ''),
           organization_id = p_organization_id
     where s.id = p_song_id
     returning s.id into saved_song_id;

    delete from public.song_sections ss where ss.song_id = saved_song_id;
  end if;

  insert into public.song_sections (song_id, name, position, chordpro)
  select saved_song_id,
         coalesce(nullif(trim(section.value ->> 'name'), ''), 'Section ' || section.ordinality::text),
         (section.ordinality - 1)::integer,
         coalesce(section.value ->> 'chordpro', '')
    from jsonb_array_elements(coalesce(p_sections, '[]'::jsonb)) with ordinality as section(value, ordinality);

  return saved_song_id;
end;
$$;

revoke all on function public.save_song_with_sections(uuid,text,text,text,text,integer,text,text,text,text,jsonb,uuid) from public, anon;
grant execute on function public.save_song_with_sections(uuid,text,text,text,text,integer,text,text,text,text,jsonb,uuid) to authenticated;
