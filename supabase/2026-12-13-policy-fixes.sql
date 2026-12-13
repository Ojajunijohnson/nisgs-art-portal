-- NISGS ART Portal: Supabase security rule fixes (13 Dec 2026)
--
-- NOT APPLIED YET. To apply: Supabase dashboard -> SQL Editor -> paste this
-- whole file -> Run. It runs as one transaction, so it either all applies or
-- nothing changes. The original rules are at the bottom, to undo it.
--
-- Fix 1: verified students could read other students' PENDING uploads (the
--        database rows and the files) before an admin approved them. Now a
--        student sees approved materials plus their own uploads; admins see all.
-- Fix 2: admins couldn't delete spotlight images, so deleting a spotlight post
--        left its image in storage. (Supabase needs both a read and a delete
--        rule on a file to remove it.)

begin;

-- Fix 1a: material records ------------------------------------------------
drop policy "Verified students view materials" on public.materials;

create policy "Verified students view approved or own materials"
  on public.materials
  for select
  to authenticated
  using (
    is_admin()
    or (
      is_verified_student()
      and (status = 'approved' or uploader_id = auth.uid())
    )
  );

-- Fix 1b: material files ----------------------------------------------------
-- A file is readable by admins, by the student whose folder it's in, and by
-- verified students once its material record is approved.
drop policy "Verified students view files" on storage.objects;

create policy "Verified students view approved or own files"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'materials'
    and (
      is_admin()
      or (
        is_verified_student()
        and (
          (storage.foldername(name))[1] = (auth.uid())::text
          or exists (
            select 1
            from public.materials m
            where m.file_path = objects.name
              and m.status = 'approved'
          )
        )
      )
    )
  );

-- Makes the file check above fast (one lookup per file opened).
create index if not exists materials_file_path_idx
  on public.materials (file_path);

-- Fix 2: spotlight images -----------------------------------------------------
create policy "Admins can view spotlight image objects"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'spotlight-images' and is_admin());

create policy "Admins can delete spotlight images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'spotlight-images' and is_admin());

commit;

-- ---------------------------------------------------------------------------
-- TO UNDO (run separately only if something breaks): restores the old rules.
--
-- begin;
-- drop policy "Verified students view approved or own materials" on public.materials;
-- create policy "Verified students view materials" on public.materials
--   for select to authenticated using (is_verified_student());
-- drop policy "Verified students view approved or own files" on storage.objects;
-- create policy "Verified students view files" on storage.objects
--   for select to authenticated
--   using (bucket_id = 'materials' and is_verified_student());
-- drop policy "Admins can view spotlight image objects" on storage.objects;
-- drop policy "Admins can delete spotlight images" on storage.objects;
-- drop index if exists public.materials_file_path_idx;
-- commit;
