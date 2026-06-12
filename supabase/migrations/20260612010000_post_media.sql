-- Public bucket for post media (images + documents) attached to LinkedIn posts.
-- Mirrors the avatars bucket: public read, each user writes only to their own
-- folder post-media/<uid>/... The publish pipeline fetches these public URLs
-- server-side and re-uploads the bytes to LinkedIn's Images/Documents API.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-media',
  'post-media',
  true,
  209715200, -- 200 MB ceiling (images ~10MB, docs ~100MB, video up to 200MB)
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword','application/vnd.ms-powerpoint',
    'video/mp4','video/quicktime','video/webm','video/x-m4v'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can read (LinkedIn's servers + the in-app preview need public URLs).
create policy "post-media public read"
  on storage.objects for select
  using (bucket_id = 'post-media');

-- A user may only write to their own folder: post-media/<uid>/...
create policy "post-media insert own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "post-media update own"
  on storage.objects for update to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "post-media delete own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);
