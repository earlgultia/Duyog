-- Public profile photos; each signed-in user can manage files in their own folder.
insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'profile-images',
  'profile-images',
  true,
  array[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
    'image/heic', 'image/heif', 'image/bmp', 'image/tiff', 'image/svg+xml'
  ]
)
on conflict (id) do update
set public = excluded.public,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profile_images_public_read" on storage.objects;
create policy "profile_images_public_read" on storage.objects
for select to public
using (bucket_id = 'profile-images');

drop policy if exists "profile_images_insert_own_folder" on storage.objects;
create policy "profile_images_insert_own_folder" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "profile_images_update_own_folder" on storage.objects;
create policy "profile_images_update_own_folder" on storage.objects
for update to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "profile_images_delete_own_folder" on storage.objects;
create policy "profile_images_delete_own_folder" on storage.objects
for delete to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
