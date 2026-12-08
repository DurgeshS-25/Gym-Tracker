-- =============================================================================
-- Private storage bucket for check-in photos.
-- Path: {user_id}/{checkin_date}.jpg   e.g. 3f2a.../2026-12-07.jpg
-- Run in Supabase → SQL Editor after 0005. Safe to re-run.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'checkin-photos',
  'checkin-photos',
  false,                       -- private: photos are only reachable via signed URLs
  5 * 1024 * 1024,             -- 5 MB; the app compresses to well under 1 MB
  array['image/jpeg']          -- the app always converts to JPEG before upload
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- Policies on storage.objects (scoped to this bucket only).
-- (storage.foldername(name))[1] is the first folder of the path = the owner's id.
-- -----------------------------------------------------------------------------

-- Both of us can view every photo (needed for signed URLs).
drop policy if exists "checkin photos: members read" on storage.objects;
create policy "checkin photos: members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'checkin-photos' and public.is_member());

-- Upload only into your own folder, only as {date}.jpg.
drop policy if exists "checkin photos: upload own" on storage.objects;
create policy "checkin photos: upload own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'checkin-photos'
    and public.is_member()
    and (storage.foldername(name))[1] = auth.uid()::text
    and name ~ '^[0-9a-f-]{36}/[0-9]{4}-[0-9]{2}-[0-9]{2}\.jpg$'
  );

-- Replace or delete your own photo, but only while no check-in uses it.
-- This lets the app retry a failed upload or clean up an orphan, but a photo
-- that's already proof for a check-in can't be swapped afterwards.
drop policy if exists "checkin photos: replace own unused" on storage.objects;
create policy "checkin photos: replace own unused" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.checkins c where c.photo_path = storage.objects.name)
  )
  with check (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "checkin photos: delete own unused" on storage.objects;
create policy "checkin photos: delete own unused" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.checkins c where c.photo_path = storage.objects.name)
  );
