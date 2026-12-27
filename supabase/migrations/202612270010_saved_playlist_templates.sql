-- Reusable personal and organization playlists preserve immutable song snapshots.
create table public.playlist_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.playlist_template_songs (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlist_templates(id) on delete cascade,
  source_song_id uuid references public.songs(id) on delete set null,
  position integer not null check (position >= 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  unique (playlist_id,position)
);
create index playlist_templates_owner_updated_idx on public.playlist_templates(owner_id,updated_at desc);
create index playlist_templates_organization_updated_idx on public.playlist_templates(organization_id,updated_at desc) where organization_id is not null;
create index playlist_template_songs_playlist_position_idx on public.playlist_template_songs(playlist_id,position);
create trigger playlist_templates_updated_at before update on public.playlist_templates for each row execute function public.set_updated_at();

create or replace function public.can_read_playlist_template(target_playlist uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.playlist_templates p where p.id = target_playlist
    and ((p.organization_id is null and p.owner_id = (select auth.uid()))
      or (p.organization_id is not null and public.is_organization_member(p.organization_id))));
$$;
create or replace function public.can_manage_playlist_template(target_playlist uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.playlist_templates p where p.id = target_playlist
    and ((p.organization_id is null and p.owner_id = (select auth.uid()))
      or (p.organization_id is not null and public.can_manage_organization(p.organization_id))));
$$;
alter table public.playlist_templates enable row level security;
alter table public.playlist_template_songs enable row level security;
grant select, insert, update, delete on public.playlist_templates, public.playlist_template_songs to authenticated;
create policy "playlist_templates_read_owner_or_org" on public.playlist_templates for select to authenticated
using ((organization_id is null and owner_id = (select auth.uid())) or (organization_id is not null and public.is_organization_member(organization_id)));
create policy "playlist_templates_insert_owner" on public.playlist_templates for insert to authenticated
with check (owner_id = (select auth.uid()) and (organization_id is null or public.can_manage_organization(organization_id)));
create policy "playlist_templates_update_owner_or_org_manager" on public.playlist_templates for update to authenticated
using (public.can_manage_playlist_template(id))
with check ((organization_id is null and owner_id = (select auth.uid())) or (organization_id is not null and public.can_manage_organization(organization_id)));
create policy "playlist_templates_delete_owner_or_org_manager" on public.playlist_templates for delete to authenticated
using (public.can_manage_playlist_template(id));
create policy "playlist_template_songs_read_authorized" on public.playlist_template_songs for select to authenticated
using (public.can_read_playlist_template(playlist_id));
create policy "playlist_template_songs_insert_manager" on public.playlist_template_songs for insert to authenticated
with check (public.can_manage_playlist_template(playlist_id));
create policy "playlist_template_songs_update_manager" on public.playlist_template_songs for update to authenticated
using (public.can_manage_playlist_template(playlist_id)) with check (public.can_manage_playlist_template(playlist_id));
create policy "playlist_template_songs_delete_manager" on public.playlist_template_songs for delete to authenticated
using (public.can_manage_playlist_template(playlist_id));
revoke all on function public.can_read_playlist_template(uuid) from public;
revoke all on function public.can_manage_playlist_template(uuid) from public;
grant execute on function public.can_read_playlist_template(uuid) to authenticated;
grant execute on function public.can_manage_playlist_template(uuid) to authenticated;

create or replace function public.save_playlist_template(
  p_name text,
  p_description text,
  p_organization_id uuid,
  p_items jsonb,
  p_template_id uuid default null
)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare saved_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to save a playlist template.' using errcode = '42501'; end if;
  if nullif(trim(p_name), '') is null or length(trim(p_name)) > 120 then raise exception 'Enter a playlist name up to 120 characters.' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then raise exception 'Playlist songs must be a JSON array.' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as entries(value) where jsonb_typeof(entries.value -> 'snapshot') is distinct from 'object') then
    raise exception 'Every playlist item needs a song snapshot.' using errcode = '22023';
  end if;
  if p_organization_id is not null and not public.can_manage_organization(p_organization_id) then
    raise exception 'You cannot save a shared playlist for this organization.' using errcode = '42501';
  end if;

  if p_template_id is null then
    insert into public.playlist_templates (owner_id,organization_id,name,description)
    values (auth.uid(),p_organization_id,trim(p_name),nullif(trim(p_description),'')) returning id into saved_id;
  else
    update public.playlist_templates set organization_id = p_organization_id,name = trim(p_name),description = nullif(trim(p_description),'')
    where id = p_template_id and public.can_manage_playlist_template(id)
    returning id into saved_id;
    if saved_id is null then raise exception 'Playlist not found or you do not have permission to edit it.' using errcode = '42501'; end if;
    delete from public.playlist_template_songs where playlist_id = saved_id;
  end if;

  insert into public.playlist_template_songs (playlist_id,source_song_id,position,snapshot)
  select saved_id,nullif(item.value ->> 'source_song_id','')::uuid,(item.ordinality - 1)::integer,item.value -> 'snapshot'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as item(value,ordinality);
  return saved_id;
end;
$$;
grant execute on function public.save_playlist_template(text,text,uuid,jsonb,uuid) to authenticated;
