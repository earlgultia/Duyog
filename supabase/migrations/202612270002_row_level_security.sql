-- PRAISELY access policies. Run after 202612270001_core_schema.sql.
-- Definer helpers avoid recursive RLS checks when evaluating membership.
create or replace function public.is_organization_member(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = (select auth.uid())
  );
$$;
create or replace function public.can_manage_organization(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o where o.id = target_org and o.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = (select auth.uid()) and m.role in ('owner','admin','music_director')
  );
$$;
create or replace function public.is_room_member(target_room uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms r where r.id = target_room and r.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.room_memberships m
    where m.room_id = target_room and m.user_id = (select auth.uid()) and m.status = 'active'
  );
$$;
create or replace function public.can_manage_room(target_room uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms r where r.id = target_room and r.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.room_memberships m
    where m.room_id = target_room and m.user_id = (select auth.uid())
      and m.status = 'active' and m.role in ('host','co_host')
  );
$$;
create or replace function public.can_read_song(target_song uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.songs s where s.id = target_song and s.deleted_at is null
      and (s.owner_id = (select auth.uid()) or s.is_public
        or (s.organization_id is not null and public.is_organization_member(s.organization_id)))
  );
$$;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.songs enable row level security;
alter table public.song_sections enable row level security;
alter table public.rooms enable row level security;
alter table public.room_memberships enable row level security;
alter table public.room_songs enable row level security;
alter table public.room_sessions enable row level security;
alter table public.room_session_members enable row level security;
alter table public.presentation_states enable row level security;
alter table public.room_invitations enable row level security;
alter table public.member_preferences enable row level security;
alter table public.private_song_notes enable row level security;
alter table public.activity_logs enable row level security;

create policy "profiles_select_self_or_shared_room" on public.profiles for select to authenticated
using (id = (select auth.uid()) or exists (
  select 1 from public.room_memberships mine
  join public.room_memberships theirs on theirs.room_id = mine.room_id
  where mine.user_id = (select auth.uid()) and mine.status = 'active'
    and theirs.user_id = profiles.id and theirs.status = 'active'
));
create policy "profiles_insert_self" on public.profiles for insert to authenticated
with check (id = (select auth.uid()));
create policy "profiles_update_self" on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "organizations_read_members" on public.organizations for select to authenticated
using (owner_id = (select auth.uid()) or public.is_organization_member(id));
create policy "organizations_create_owner" on public.organizations for insert to authenticated
with check (owner_id = (select auth.uid()));
create policy "organizations_update_managers" on public.organizations for update to authenticated
using (public.can_manage_organization(id)) with check (public.can_manage_organization(id));
create policy "organizations_delete_owner" on public.organizations for delete to authenticated
using (owner_id = (select auth.uid()));
create policy "organization_members_read_members" on public.organization_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_organization_member(organization_id) or exists (
  select 1 from public.organizations o where o.id = organization_id and o.owner_id = (select auth.uid())
));
create policy "organization_members_insert_managers" on public.organization_members for insert to authenticated
with check (public.can_manage_organization(organization_id) or (
  user_id = (select auth.uid()) and exists (
    select 1 from public.organizations o where o.id = organization_id and o.owner_id = (select auth.uid())
  )
));
create policy "organization_members_update_managers" on public.organization_members for update to authenticated
using (public.can_manage_organization(organization_id)) with check (public.can_manage_organization(organization_id));
create policy "organization_members_delete_managers_or_self" on public.organization_members for delete to authenticated
using (user_id = (select auth.uid()) or public.can_manage_organization(organization_id));

create policy "songs_read_authorized" on public.songs for select to authenticated
using (public.can_read_song(id));
create policy "songs_insert_owner" on public.songs for insert to authenticated
with check (owner_id = (select auth.uid()) and (organization_id is null or public.can_manage_organization(organization_id)));
create policy "songs_update_owner_or_org_manager" on public.songs for update to authenticated
using (owner_id = (select auth.uid()) or (organization_id is not null and public.can_manage_organization(organization_id)))
with check (owner_id = (select auth.uid()) or (organization_id is not null and public.can_manage_organization(organization_id)));
create policy "songs_delete_owner_or_org_manager" on public.songs for delete to authenticated
using (owner_id = (select auth.uid()) or (organization_id is not null and public.can_manage_organization(organization_id)));
create policy "song_sections_read_authorized_song" on public.song_sections for select to authenticated
using (public.can_read_song(song_id));
create policy "song_sections_insert_song_manager" on public.song_sections for insert to authenticated
with check (exists (select 1 from public.songs s where s.id = song_id and
  (s.owner_id = (select auth.uid()) or (s.organization_id is not null and public.can_manage_organization(s.organization_id)))));
create policy "song_sections_update_song_manager" on public.song_sections for update to authenticated
using (exists (select 1 from public.songs s where s.id = song_id and
  (s.owner_id = (select auth.uid()) or (s.organization_id is not null and public.can_manage_organization(s.organization_id)))))
with check (exists (select 1 from public.songs s where s.id = song_id and
  (s.owner_id = (select auth.uid()) or (s.organization_id is not null and public.can_manage_organization(s.organization_id)))));
create policy "song_sections_delete_song_manager" on public.song_sections for delete to authenticated
using (exists (select 1 from public.songs s where s.id = song_id and
  (s.owner_id = (select auth.uid()) or (s.organization_id is not null and public.can_manage_organization(s.organization_id)))));

create policy "rooms_read_members" on public.rooms for select to authenticated
using (public.is_room_member(id) or (visibility = 'organization' and organization_id is not null and public.is_organization_member(organization_id)));
create policy "rooms_create_owner" on public.rooms for insert to authenticated
with check (owner_id = (select auth.uid()) and (organization_id is null or public.can_manage_organization(organization_id)));
create policy "rooms_update_manager" on public.rooms for update to authenticated
using (public.can_manage_room(id)) with check (public.can_manage_room(id));
create policy "rooms_delete_owner" on public.rooms for delete to authenticated
using (owner_id = (select auth.uid()));
create policy "room_memberships_read_room" on public.room_memberships for select to authenticated
using (user_id = (select auth.uid()) or public.is_room_member(room_id));
create policy "room_memberships_insert_manager_or_self_request" on public.room_memberships for insert to authenticated
with check (public.can_manage_room(room_id) or (user_id = (select auth.uid()) and status = 'pending'));
create policy "room_memberships_update_manager" on public.room_memberships for update to authenticated
using (public.can_manage_room(room_id)) with check (public.can_manage_room(room_id));
create policy "room_memberships_delete_manager_or_self" on public.room_memberships for delete to authenticated
using (user_id = (select auth.uid()) or public.can_manage_room(room_id));

create policy "room_songs_read_room" on public.room_songs for select to authenticated
using (public.is_room_member(room_id));
create policy "room_songs_insert_manager" on public.room_songs for insert to authenticated
with check (public.can_manage_room(room_id));
create policy "room_songs_update_manager" on public.room_songs for update to authenticated
using (public.can_manage_room(room_id)) with check (public.can_manage_room(room_id));
create policy "room_songs_delete_manager" on public.room_songs for delete to authenticated
using (public.can_manage_room(room_id));
create policy "room_sessions_read_room" on public.room_sessions for select to authenticated
using (public.is_room_member(room_id));
create policy "room_sessions_insert_manager" on public.room_sessions for insert to authenticated
with check (host_id = (select auth.uid()) and public.can_manage_room(room_id));
create policy "room_sessions_update_manager" on public.room_sessions for update to authenticated
using (public.can_manage_room(room_id)) with check (public.can_manage_room(room_id));
create policy "room_session_members_read_session" on public.room_session_members for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.room_sessions s where s.id = session_id and public.is_room_member(s.room_id)
));
create policy "room_session_members_insert_self_or_manager" on public.room_session_members for insert to authenticated
with check ((user_id = (select auth.uid()) and exists (
  select 1 from public.room_sessions s where s.id = session_id and public.is_room_member(s.room_id)
)) or exists (
  select 1 from public.room_sessions s where s.id = session_id and public.can_manage_room(s.room_id)
));
create policy "room_session_members_update_manager" on public.room_session_members for update to authenticated
using (exists (select 1 from public.room_sessions s where s.id = session_id and public.can_manage_room(s.room_id)))
with check (exists (select 1 from public.room_sessions s where s.id = session_id and public.can_manage_room(s.room_id)));

create policy "presentation_states_read_session_members" on public.presentation_states for select to authenticated
using (exists (select 1 from public.room_sessions s where s.id = session_id and public.is_room_member(s.room_id)));
-- Direct client writes are intentionally disabled. Add navigation through a validated RPC/Edge Function.
create policy "room_invitations_read_managers" on public.room_invitations for select to authenticated
using (public.can_manage_room(room_id));
create policy "room_invitations_insert_managers" on public.room_invitations for insert to authenticated
with check (created_by = (select auth.uid()) and public.can_manage_room(room_id));
create policy "room_invitations_update_managers" on public.room_invitations for update to authenticated
using (public.can_manage_room(room_id)) with check (public.can_manage_room(room_id));
create policy "room_invitations_delete_managers" on public.room_invitations for delete to authenticated
using (public.can_manage_room(room_id));
create policy "member_preferences_self" on public.member_preferences for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "private_song_notes_self" on public.private_song_notes for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "activity_logs_read_room_managers" on public.activity_logs for select to authenticated
using ((room_id is not null and public.can_manage_room(room_id)) or
  (organization_id is not null and public.can_manage_organization(organization_id)) or actor_id = (select auth.uid()));
create policy "activity_logs_insert_authenticated_actor" on public.activity_logs for insert to authenticated
with check (actor_id = (select auth.uid()));

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_organization_member(uuid) to authenticated;
grant execute on function public.can_manage_organization(uuid) to authenticated;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.can_manage_room(uuid) to authenticated;
grant execute on function public.can_read_song(uuid) to authenticated;
