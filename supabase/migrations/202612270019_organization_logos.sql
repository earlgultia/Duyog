-- Public organization logos; only organization managers can write to the organization's folder.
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

drop policy if exists "organization_logos_public_read" on storage.objects;
create policy "organization_logos_public_read" on storage.objects
for select to public
using (bucket_id = 'organization-logos');

drop policy if exists "organization_logos_insert_managers" on storage.objects;
create policy "organization_logos_insert_managers" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'organization-logos'
  and exists (
    select 1 from public.organizations organization
    where organization.id::text = (storage.foldername(name))[1]
      and public.can_manage_organization(organization.id)
  )
);

drop policy if exists "organization_logos_update_managers" on storage.objects;
create policy "organization_logos_update_managers" on storage.objects
for update to authenticated
using (
  bucket_id = 'organization-logos'
  and exists (
    select 1 from public.organizations organization
    where organization.id::text = (storage.foldername(name))[1]
      and public.can_manage_organization(organization.id)
  )
)
with check (
  bucket_id = 'organization-logos'
  and exists (
    select 1 from public.organizations organization
    where organization.id::text = (storage.foldername(name))[1]
      and public.can_manage_organization(organization.id)
  )
);

drop policy if exists "organization_logos_delete_managers" on storage.objects;
create policy "organization_logos_delete_managers" on storage.objects
for delete to authenticated
using (
  bucket_id = 'organization-logos'
  and exists (
    select 1 from public.organizations organization
    where organization.id::text = (storage.foldername(name))[1]
      and public.can_manage_organization(organization.id)
  )
);
