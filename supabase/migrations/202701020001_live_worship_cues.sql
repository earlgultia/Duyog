-- Live worship cues build on room_sessions, room_session_members, and the
-- existing private session:<id> Realtime channel. Broadcasts contain IDs only;
-- RLS decides which clients may read each cue.

alter table public.room_memberships
  alter column co_host_permissions set default '{"manage_playlist":true,"manage_invitations":true,"manage_members":false,"control_session":true,"end_session":false,"send_cues":true,"target_cues":true,"cancel_cues":true}'::jsonb;
alter table public.room_memberships drop constraint if exists room_memberships_cohost_permissions_valid;
alter table public.room_memberships add constraint room_memberships_cohost_permissions_valid check (
  jsonb_typeof(co_host_permissions) = 'object'
  and jsonb_typeof(co_host_permissions -> 'manage_playlist') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'manage_invitations') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'manage_members') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'control_session') = 'boolean'
  and jsonb_typeof(co_host_permissions -> 'end_session') = 'boolean'
  and (not (co_host_permissions ? 'send_cues') or jsonb_typeof(co_host_permissions -> 'send_cues') = 'boolean')
  and (not (co_host_permissions ? 'target_cues') or jsonb_typeof(co_host_permissions -> 'target_cues') = 'boolean')
  and (not (co_host_permissions ? 'cancel_cues') or jsonb_typeof(co_host_permissions -> 'cancel_cues') = 'boolean')
);

-- Older co-host rows omit the new keys. Treat those keys as enabled by their
-- default without rewriting any existing room memberships. Explicit false
-- values remain disabled and can be changed by the room host in member settings.
create or replace function public.can_room_permission(target_room uuid, permission_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms room
    where room.id = target_room and room.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.room_memberships membership
    where membership.room_id = target_room and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and case
        when membership.role = 'host' then true
        when membership.role = 'co_host' and permission_key in ('send_cues','target_cues','cancel_cues')
          then coalesce(membership.co_host_permissions ->> permission_key, 'true') = 'true'
        when membership.role = 'co_host' then membership.co_host_permissions ->> permission_key = 'true'
        else false
      end
  );
$$;

create table public.worship_cue_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  message text not null default '' check (length(message) <= 240),
  category text not null check (category in ('entry','dynamics','structure','transition','ending','special')),
  priority text not null default 'normal' check (priority in ('normal','important','critical')),
  default_target_type text not null default 'everyone' check (default_target_type in ('everyone','instrument','individual','leadership')),
  requires_acknowledgment boolean not null default false,
  expiration_seconds integer check (expiration_seconds is null or expiration_seconds between 5 and 3600),
  is_system_template boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint worship_cue_template_owner_scope check (
    (is_system_template and owner_id is null and organization_id is null)
    or (not is_system_template and ((owner_id is not null and organization_id is null) or (owner_id is null and organization_id is not null)))
  )
);
create unique index worship_cue_system_template_name_idx on public.worship_cue_templates(lower(name)) where is_system_template;
create index worship_cue_templates_owner_idx on public.worship_cue_templates(owner_id, category, updated_at desc) where owner_id is not null and not is_archived;
create index worship_cue_templates_org_idx on public.worship_cue_templates(organization_id, category, updated_at desc) where organization_id is not null and not is_archived;
create trigger worship_cue_templates_updated_at before update on public.worship_cue_templates for each row execute function public.set_updated_at();

insert into public.worship_cue_templates (name,message,category,priority,default_target_type,is_system_template) values
 ('Drums In','Drums, enter now.','entry','normal','instrument',true),
 ('Bass In','Bass, enter now.','entry','normal','instrument',true),
 ('Guitar In','Guitars, enter now.','entry','normal','instrument',true),
 ('Lead Guitar In','Lead guitar, enter now.','entry','normal','instrument',true),
 ('Rhythm Guitar In','Rhythm guitar, enter now.','entry','normal','instrument',true),
 ('Keyboard In','Keyboard, enter now.','entry','normal','instrument',true),
 ('Piano In','Piano, enter now.','entry','normal','instrument',true),
 ('Full Band In','Everyone, enter together now.','entry','important','everyone',true),
 ('Vocals In','Vocals, enter now.','entry','normal','instrument',true),
 ('Backing Vocals In','Backing vocals, enter now.','entry','normal','instrument',true),
 ('Build Up','Gradually build the intensity.','dynamics','important','everyone',true),
 ('Build Gradually','Increase intensity gradually.','dynamics','normal','everyone',true),
 ('Play Softly','Bring the dynamics down and play softly.','dynamics','normal','everyone',true),
 ('Play Stronger','Increase the intensity.','dynamics','normal','everyone',true),
 ('Full Energy','Bring the full energy.','dynamics','important','everyone',true),
 ('Reduce Intensity','Reduce the intensity.','dynamics','normal','everyone',true),
 ('Drop Instruments','Drop out and leave space.','dynamics','important','everyone',true),
 ('Bring Everything Down','Bring all parts down together.','dynamics','important','everyone',true),
 ('Keep It Steady','Keep the current groove steady.','dynamics','normal','everyone',true),
 ('Repeat Verse','Repeat the current verse.','structure','normal','everyone',true),
 ('Repeat Chorus','Repeat the current chorus.','structure','important','everyone',true),
 ('Repeat Bridge','Repeat the current bridge.','structure','normal','everyone',true),
 ('Go to Chorus','Move to the chorus.','structure','important','everyone',true),
 ('Go to Bridge','Move to the bridge.','structure','normal','everyone',true),
 ('Go to Final Chorus','Move to the final chorus.','structure','important','everyone',true),
 ('Return to Verse','Return to the verse.','structure','normal','everyone',true),
 ('Skip to Next Section','Move to the next section.','structure','normal','everyone',true),
 ('Extend Current Section','Stay in this section and extend it.','structure','normal','everyone',true),
 ('Prepare for Ending','Prepare to end the song.','structure','important','everyone',true),
 ('Transition to Next Song','Prepare to transition into the next song.','transition','important','everyone',true),
 ('Instrumental Transition','Move into the instrumental transition.','transition','normal','everyone',true),
 ('Piano Transition','Piano, lead the transition.','transition','normal','instrument',true),
 ('Guitar Transition','Guitar, lead the transition.','transition','normal','instrument',true),
 ('Drums Transition','Drums, lead the transition.','transition','normal','instrument',true),
 ('Hold the Transition','Hold the transition and wait.','transition','important','everyone',true),
 ('Follow Leader','Watch and follow the leader’s direction.','transition','important','everyone',true),
 ('End Song','Prepare to end the song now.','ending','critical','everyone',true),
 ('Hold Final Chord','Hold the final chord.','ending','important','everyone',true),
 ('Stop Together','Stop together on the leader’s cue.','ending','critical','everyone',true),
 ('Gradual Ending','Begin a gradual ending.','ending','normal','everyone',true),
 ('Soft Ending','Bring the song to a soft ending.','ending','normal','everyone',true),
 ('Follow Leader’s Ending','Watch the leader for the ending.','ending','important','everyone',true),
 ('Wait','Wait for the next direction.','special','normal','everyone',true),
 ('Hold','Hold where you are.','special','important','everyone',true),
 ('Silence','Stop playing and remain silent.','special','critical','everyone',true),
 ('Listen to Leader','Listen for the leader’s direction.','special','normal','everyone',true),
 ('Prepare','Prepare for the next cue.','special','normal','everyone',true),
 ('Stand By','Stand by and watch the leader.','special','normal','everyone',true),
 ('Emergency Stop','Stop playing immediately.','special','critical','everyone',true)
on conflict do nothing;
update public.worship_cue_templates
set expiration_seconds = case priority when 'normal' then 45 when 'important' then 120 else null end
where is_system_template;

create table public.live_worship_cues (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.room_sessions(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  template_id uuid references public.worship_cue_templates(id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 60),
  message text not null default '' check (length(message) <= 240),
  category text not null check (category in ('entry','dynamics','structure','transition','ending','special')),
  priority text not null check (priority in ('normal','important','critical')),
  target_type text not null check (target_type in ('everyone','instrument','individual','leadership')),
  target_user_ids uuid[] not null default '{}'::uuid[],
  target_instrument_roles text[] not null default '{}'::text[],
  requires_acknowledgment boolean not null default false,
  status text not null default 'active' check (status in ('active','cancelled','expired')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  constraint live_worship_cue_target_shape check (
    (target_type = 'everyone' and cardinality(target_user_ids) = 0 and cardinality(target_instrument_roles) = 0)
    or (target_type = 'leadership' and cardinality(target_user_ids) = 0 and cardinality(target_instrument_roles) = 0)
    or (target_type = 'individual' and cardinality(target_user_ids) > 0 and cardinality(target_instrument_roles) = 0)
    or (target_type = 'instrument' and cardinality(target_user_ids) = 0 and cardinality(target_instrument_roles) > 0)
  )
);
create index live_worship_cues_session_time_idx on public.live_worship_cues(session_id, created_at desc);
create index live_worship_cues_sender_time_idx on public.live_worship_cues(session_id, sender_id, created_at desc);
create index live_worship_cues_session_active_idx on public.live_worship_cues(session_id, expires_at) where status = 'active';
create index live_worship_cues_target_users_idx on public.live_worship_cues using gin(target_user_ids);
create index live_worship_cues_target_roles_idx on public.live_worship_cues using gin(target_instrument_roles);

create table public.live_worship_cue_acknowledgments (
  id uuid primary key default gen_random_uuid(),
  cue_id uuid not null references public.live_worship_cues(id) on delete cascade,
  session_id uuid not null references public.room_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  unique (cue_id, user_id)
);
create index live_worship_cue_ack_session_idx on public.live_worship_cue_acknowledgments(session_id, acknowledged_at desc);

create or replace function public.can_receive_live_worship_cue(target_cue uuid, target_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.live_worship_cues cue
    join public.room_sessions session on session.id = cue.session_id
    join public.room_session_members participant on participant.session_id = session.id and participant.user_id = target_user
    where cue.id = target_cue
      and (session.host_id = target_user or exists (
        select 1 from public.room_memberships current_member
        where current_member.room_id = session.room_id and current_member.user_id = target_user and current_member.status = 'active'
      ))
      and (session.status = 'ended' or participant.left_at is null)
      and (
        target_user = cue.sender_id
        or public.can_room_permission(session.room_id, 'control_session')
        or public.can_room_permission(session.room_id, 'cancel_cues')
        or (
          case cue.target_type
            when 'everyone' then true
            when 'leadership' then exists (
              select 1 from public.room_memberships leader
              where leader.room_id = session.room_id and leader.user_id = target_user and leader.status = 'active'
                and (leader.role in ('host','co_host') or session.host_id = target_user)
            )
            when 'individual' then target_user = any(cue.target_user_ids)
            when 'instrument' then exists (
              select 1 from public.profiles profile
              left join public.member_preferences preference on preference.user_id = profile.id
              where profile.id = target_user and lower(btrim(coalesce(nullif(profile.instrument_role,''), preference.instrument_role, ''))) = any(cue.target_instrument_roles)
            )
            else false
          end
        )
      )
  );
$$;

create or replace function public.can_read_live_worship_cue(target_cue uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_receive_live_worship_cue(target_cue, (select auth.uid()));
$$;

alter table public.worship_cue_templates enable row level security;
alter table public.live_worship_cues enable row level security;
alter table public.live_worship_cue_acknowledgments enable row level security;

create policy worship_cue_templates_read_authorized on public.worship_cue_templates for select to authenticated
using (is_system_template or owner_id = (select auth.uid()) or exists (
  select 1 from public.organization_members member
  where member.organization_id = worship_cue_templates.organization_id and member.user_id = (select auth.uid())
 ) or exists (
   select 1 from public.organizations organization where organization.id = worship_cue_templates.organization_id and organization.owner_id = (select auth.uid())
));
create policy worship_cue_templates_insert_personal on public.worship_cue_templates for insert to authenticated
with check (owner_id = (select auth.uid()) and organization_id is null and not is_system_template);
create policy worship_cue_templates_update_personal on public.worship_cue_templates for update to authenticated
using (owner_id = (select auth.uid()) and organization_id is null and not is_system_template)
with check (owner_id = (select auth.uid()) and organization_id is null and not is_system_template);
create policy worship_cue_templates_delete_personal on public.worship_cue_templates for delete to authenticated
using (owner_id = (select auth.uid()) and organization_id is null and not is_system_template);
create policy worship_cue_templates_insert_organization on public.worship_cue_templates for insert to authenticated
with check (owner_id is null and organization_id is not null and not is_system_template and exists (
  select 1 from public.organizations organization
  where organization.id = worship_cue_templates.organization_id and (
    organization.owner_id = (select auth.uid()) or exists (
      select 1 from public.organization_members member where member.organization_id = organization.id
        and member.user_id = (select auth.uid()) and member.role in ('owner','admin','music_director')
    )
  )
));
create policy worship_cue_templates_update_organization on public.worship_cue_templates for update to authenticated
using (owner_id is null and organization_id is not null and not is_system_template and exists (
  select 1 from public.organizations organization
  where organization.id = worship_cue_templates.organization_id and (
    organization.owner_id = (select auth.uid()) or exists (
      select 1 from public.organization_members member where member.organization_id = organization.id
        and member.user_id = (select auth.uid()) and member.role in ('owner','admin','music_director')
    )
  )
)) with check (owner_id is null and organization_id is not null and not is_system_template and exists (
  select 1 from public.organizations organization
  where organization.id = worship_cue_templates.organization_id and (
    organization.owner_id = (select auth.uid()) or exists (
      select 1 from public.organization_members member where member.organization_id = organization.id
        and member.user_id = (select auth.uid()) and member.role in ('owner','admin','music_director')
    )
  )
));
create policy worship_cue_templates_delete_organization on public.worship_cue_templates for delete to authenticated
using (owner_id is null and organization_id is not null and not is_system_template and exists (
  select 1 from public.organizations organization
  where organization.id = worship_cue_templates.organization_id and (
    organization.owner_id = (select auth.uid()) or exists (
      select 1 from public.organization_members member where member.organization_id = organization.id
        and member.user_id = (select auth.uid()) and member.role in ('owner','admin','music_director')
    )
  )
));

create policy live_worship_cues_read_recipient_or_leader on public.live_worship_cues for select to authenticated
using (public.can_read_live_worship_cue(id));
create policy live_worship_cue_acks_read_self_or_leader on public.live_worship_cue_acknowledgments for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.live_worship_cues cue where cue.id = live_worship_cue_acknowledgments.cue_id and public.can_read_live_worship_cue(cue.id) and cue.sender_id <> (select auth.uid())
));

create or replace function public.send_live_worship_cue(
  p_session_id uuid,
  p_title text,
  p_message text,
  p_category text,
  p_priority text,
  p_target_type text,
  p_target_user_ids uuid[] default '{}'::uuid[],
  p_target_instrument_roles text[] default '{}'::text[],
  p_requires_acknowledgment boolean default false,
  p_expiration_seconds integer default null,
  p_template_id uuid default null,
  p_request_id uuid default gen_random_uuid()
)
returns public.live_worship_cues language plpgsql security definer set search_path = '' as $$
declare
  target_room uuid;
  session_status text;
  created_cue public.live_worship_cues;
  normalized_roles text[];
begin
  if auth.uid() is null then raise exception 'Sign in to send a live cue.' using errcode = '42501'; end if;
  select session.room_id, session.status into target_room, session_status from public.room_sessions session where session.id = p_session_id;
  if target_room is null or session_status not in ('live','paused') then raise exception 'This live session is no longer active.' using errcode = '55000'; end if;
  if not public.can_room_permission(target_room, 'send_cues') then raise exception 'You do not have permission to send cues.' using errcode = '42501'; end if;
  if p_target_type <> 'everyone' and not public.can_room_permission(target_room, 'target_cues') then raise exception 'You do not have permission to target cues.' using errcode = '42501'; end if;
  if not exists (select 1 from public.room_session_members participant where participant.session_id = p_session_id and participant.user_id = (select auth.uid()) and participant.left_at is null) then
    raise exception 'Join the live session before sending cues.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_session_id::text), hashtext((select auth.uid())::text));
  if (select count(*) from public.live_worship_cues recent where recent.session_id = p_session_id and recent.sender_id = (select auth.uid()) and recent.created_at > now() - interval '2 seconds') >= 5 then
    raise exception 'Please wait a moment before sending another cue.' using errcode = '42900';
  end if;
  if p_target_type not in ('everyone','instrument','individual','leadership') then raise exception 'Choose a valid cue audience.' using errcode = '22023'; end if;
  if p_category not in ('entry','dynamics','structure','transition','ending','special') or p_priority not in ('normal','important','critical') then raise exception 'Choose a valid cue category and priority.' using errcode = '22023'; end if;
  if length(btrim(p_title)) not between 1 and 60 or length(coalesce(p_message,'')) > 240 then raise exception 'Cue title or message is outside the allowed length.' using errcode = '22023'; end if;
  if p_expiration_seconds is not null and p_expiration_seconds not between 5 and 3600 then raise exception 'Cue expiration must be from 5 seconds to 1 hour.' using errcode = '22023'; end if;
  if p_template_id is not null and not exists (
    select 1 from public.worship_cue_templates template
    where template.id = p_template_id and not template.is_archived and (
      template.is_system_template or template.owner_id = (select auth.uid()) or exists (
        select 1 from public.organization_members member where member.organization_id = template.organization_id and member.user_id = (select auth.uid())
      ) or exists (select 1 from public.organizations organization where organization.id = template.organization_id and organization.owner_id = (select auth.uid()))
    )
  ) then raise exception 'This cue template is unavailable to your account.' using errcode = '42501'; end if;
  if p_target_type = 'individual' and (coalesce(cardinality(p_target_user_ids),0) = 0 or exists (
    select 1 from unnest(p_target_user_ids) target_id where not exists (
      select 1 from public.room_session_members participant
      join public.room_sessions session on session.id = participant.session_id
      join public.room_memberships membership on membership.room_id = session.room_id and membership.user_id = participant.user_id and membership.status = 'active'
      where participant.session_id = p_session_id and participant.user_id = target_id and participant.left_at is null
    )
  )) then raise exception 'One or more selected musicians are not currently in this session.' using errcode = '42501'; end if;
  select coalesce(array_agg(distinct lower(btrim(requested_role.role_name))), '{}'::text[]) into normalized_roles
  from unnest(coalesce(p_target_instrument_roles, '{}'::text[])) as requested_role(role_name)
  where length(btrim(requested_role.role_name)) between 1 and 50;
  if p_target_type = 'instrument' and (coalesce(cardinality(normalized_roles),0) = 0 or exists (
    select 1 from unnest(normalized_roles) as selected_role(role_name) where not exists (
      select 1 from public.room_session_members participant
      join public.room_sessions session on session.id = participant.session_id
      join public.room_memberships membership on membership.room_id = session.room_id and membership.user_id = participant.user_id and membership.status = 'active'
      join public.profiles profile on profile.id = participant.user_id
      left join public.member_preferences preference on preference.user_id = participant.user_id
      where participant.session_id = p_session_id and participant.left_at is null
        and lower(btrim(coalesce(nullif(profile.instrument_role,''), preference.instrument_role, ''))) = selected_role.role_name
    )
  )) then raise exception 'One or more selected instrument groups are not in this session.' using errcode = '42501'; end if;

  insert into public.live_worship_cues (id,session_id,sender_id,template_id,title,message,category,priority,target_type,target_user_ids,target_instrument_roles,requires_acknowledgment,expires_at)
  values (p_request_id,p_session_id,(select auth.uid()),p_template_id,btrim(p_title),coalesce(p_message,''),p_category,p_priority,p_target_type,
    case when p_target_type = 'individual' then coalesce(p_target_user_ids,'{}'::uuid[]) else '{}'::uuid[] end,
    case when p_target_type = 'instrument' then normalized_roles else '{}'::text[] end,p_requires_acknowledgment,
    case when p_expiration_seconds is null then null else now() + make_interval(secs => p_expiration_seconds) end)
  on conflict (id) do nothing returning * into created_cue;
  if created_cue.id is null then
    select * into created_cue from public.live_worship_cues where id = p_request_id and session_id = p_session_id and sender_id = (select auth.uid());
    if created_cue.id is null then raise exception 'Cue request could not be reconciled.' using errcode = '23505'; end if;
  end if;
  return created_cue;
end;
$$;

create or replace function public.cancel_live_worship_cue(p_cue_id uuid)
returns public.live_worship_cues language plpgsql security definer set search_path = '' as $$
declare
  target_room uuid;
  updated_cue public.live_worship_cues;
begin
  select session.room_id into target_room from public.live_worship_cues cue join public.room_sessions session on session.id = cue.session_id where cue.id = p_cue_id;
  if target_room is null or not public.can_room_permission(target_room, 'cancel_cues') then raise exception 'You do not have permission to cancel this cue.' using errcode = '42501'; end if;
  update public.live_worship_cues set status = 'cancelled', cancelled_at = now(), cancelled_by = (select auth.uid())
  where id = p_cue_id and status = 'active' and (expires_at is null or expires_at > now()) returning * into updated_cue;
  if updated_cue.id is null then raise exception 'This cue is no longer active.' using errcode = '55000'; end if;
  return updated_cue;
end;
$$;

create or replace function public.acknowledge_live_worship_cue(p_cue_id uuid)
returns public.live_worship_cue_acknowledgments language plpgsql security definer set search_path = '' as $$
declare
  target_session uuid;
  acknowledged public.live_worship_cue_acknowledgments;
begin
  if auth.uid() is null then raise exception 'Sign in to acknowledge this cue.' using errcode = '42501'; end if;
  select session.id into target_session from public.live_worship_cues cue join public.room_sessions session on session.id = cue.session_id
  where cue.id = p_cue_id and cue.requires_acknowledgment and cue.status = 'active' and (cue.expires_at is null or cue.expires_at > now())
    and session.status in ('live','paused') and public.can_receive_live_worship_cue(cue.id, (select auth.uid()));
  if target_session is null then raise exception 'This cue is not available for acknowledgment.' using errcode = '42501'; end if;
  insert into public.live_worship_cue_acknowledgments (cue_id,session_id,user_id)
  values (p_cue_id,target_session,(select auth.uid())) on conflict (cue_id,user_id) do nothing
  returning * into acknowledged;
  if acknowledged.id is null then
    select * into acknowledged from public.live_worship_cue_acknowledgments where cue_id = p_cue_id and user_id = (select auth.uid());
  end if;
  return acknowledged;
end;
$$;

create or replace function public.expire_live_worship_cue(p_cue_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.live_worship_cues set status = 'expired' where id = p_cue_id and status = 'active' and expires_at is not null and expires_at <= now();
end;
$$;

create or replace function public.expire_live_worship_cues(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  expired_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.room_session_members participant where participant.session_id = p_session_id and participant.user_id = (select auth.uid())
  ) then raise exception 'Only session members can refresh cue state.' using errcode = '42501'; end if;
  update public.live_worship_cues set status = 'expired'
  where session_id = p_session_id and status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics expired_count = row_count;
  return expired_count;
end;
$$;

create or replace function public.broadcast_live_worship_cue_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'live_worship_cue_acknowledgments' then
    perform realtime.send(jsonb_build_object('id',new.cue_id), 'cue.acknowledgment', 'session:' || new.session_id::text, true);
  else
    perform realtime.send(jsonb_build_object('id',new.id), 'cue.changed', 'session:' || new.session_id::text, true);
  end if;
  return new;
end;
$$;
create trigger broadcast_live_worship_cue_change after insert or update on public.live_worship_cues
for each row execute function public.broadcast_live_worship_cue_change();
create trigger broadcast_live_worship_cue_acknowledgment after insert or update on public.live_worship_cue_acknowledgments
for each row execute function public.broadcast_live_worship_cue_change();

create or replace function public.expire_live_worship_cues_when_session_ends()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'ended' and old.status is distinct from 'ended' then
    update public.live_worship_cues set status = 'expired'
    where session_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;
create trigger expire_live_worship_cues_on_session_end after update of status on public.room_sessions
for each row execute function public.expire_live_worship_cues_when_session_ends();

revoke all on function public.can_receive_live_worship_cue(uuid,uuid) from public;
revoke all on function public.can_receive_live_worship_cue(uuid,uuid) from authenticated;
revoke all on function public.can_read_live_worship_cue(uuid) from public;
revoke all on function public.send_live_worship_cue(uuid,text,text,text,text,text,uuid[],text[],boolean,integer,uuid,uuid) from public;
revoke all on function public.cancel_live_worship_cue(uuid) from public;
revoke all on function public.acknowledge_live_worship_cue(uuid) from public;
revoke all on function public.expire_live_worship_cue(uuid) from public;
revoke all on function public.expire_live_worship_cues(uuid) from public;
grant execute on function public.can_read_live_worship_cue(uuid) to authenticated;
grant execute on function public.send_live_worship_cue(uuid,text,text,text,text,text,uuid[],text[],boolean,integer,uuid,uuid) to authenticated;
grant execute on function public.cancel_live_worship_cue(uuid) to authenticated;
grant execute on function public.acknowledge_live_worship_cue(uuid) to authenticated;
grant execute on function public.expire_live_worship_cues(uuid) to authenticated;

grant select, insert, update, delete on public.worship_cue_templates to authenticated;
grant select on public.live_worship_cues to authenticated;
grant select on public.live_worship_cue_acknowledgments to authenticated;
grant usage on schema realtime to authenticated;

create policy "Room session members may receive cue broadcasts" on realtime.messages
for select to authenticated using (public.can_read_session_topic(realtime.topic()));

