-- Fix ambiguous instrument-role aliases in the live cue sender function.
-- Safe to apply after 202701020001_live_worship_cues.sql.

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

