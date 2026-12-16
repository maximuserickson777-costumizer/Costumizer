-- Public bucket (URL access) for cosplay cover images; writes limited to the owner's folder (<uid>/...). Safe to re-run.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cosplay-covers', 'cosplay-covers', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Owner-only select (needed for upsert/remove). The bucket is public so URLs still serve; clients cannot list other users' files.
drop policy if exists "cosplay covers public read" on storage.objects;
drop policy if exists "cosplay covers owner select" on storage.objects;
create policy "cosplay covers owner select" on storage.objects for select to authenticated
  using (bucket_id = 'cosplay-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cosplay covers owner insert" on storage.objects;
create policy "cosplay covers owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'cosplay-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cosplay covers owner update" on storage.objects;
create policy "cosplay covers owner update" on storage.objects for update to authenticated
  using (bucket_id = 'cosplay-covers' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'cosplay-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cosplay covers owner delete" on storage.objects;
create policy "cosplay covers owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'cosplay-covers' and (storage.foldername(name))[1] = auth.uid()::text);
