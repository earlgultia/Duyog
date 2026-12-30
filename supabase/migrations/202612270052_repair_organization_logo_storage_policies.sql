-- Repair organization logo uploads for owners, admins, and music directors.
-- Run this migration in the Supabase SQL Editor if logo uploads fail with an RLS error.

insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'organization-logos',
  'organization-logos',
  true,
  array[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
    'image/heic', 'image/heif', 'image/bmp', 'image/tiff', 'image/svg+xml'
  ]
)
on conflict (id) do update
set public = excluded.public,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_manage_organization_logo(target_org text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organizations organization
    where organization.id::text = target_org
      and organization.owner_id = (select auth.uid())
  ) or exists (
    select 1
    from public.organization_members membership
    where membership.organization_id::text = target_org
      and membership.user_id = (select auth.uid())
      and membership.role in ('owner', 'admin', 'music_director')
  );
$$;

revoke all on function public.can_manage_organization_logo(text) from public, anon;
grant execute on function public.can_manage_organization_logo(text) to authenticated;

drop policy if exists "organization_logos_public_read" on storage.objects;
create policy "organization_logos_public_read" on storage.objects
for select to public
using (bucket_id = 'organization-logos');

drop policy if exists "organization_logos_insert_managers" on storage.objects;
create policy "organization_logos_insert_managers" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'organization-logos'
  and public.can_manage_organization_logo((storage.foldername(name))[1])
);

drop policy if exists "organization_logos_update_managers" on storage.objects;
create policy "organization_logos_update_managers" on storage.objects
for update to authenticated
using (
  bucket_id = 'organization-logos'
  and public.can_manage_organization_logo((storage.foldername(name))[1])
)
with check (
  bucket_id = 'organization-logos'
  and public.can_manage_organization_logo((storage.foldername(name))[1])
);

drop policy if exists "organization_logos_delete_managers" on storage.objects;
create policy "organization_logos_delete_managers" on storage.objects
for delete to authenticated
using (
  bucket_id = 'organization-logos'
  and public.can_manage_organization_logo((storage.foldername(name))[1])
);
