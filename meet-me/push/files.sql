-- Meet Me direct and group file storage, encrypted before upload
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('meet-files','meet-files',false,5242880,array['application/octet-stream'])
on conflict (id) do nothing;

drop policy if exists meet_files_insert on storage.objects;
create policy meet_files_insert on storage.objects for insert to authenticated
with check (bucket_id='meet-files' and (storage.foldername(name))[1]=(select auth.uid())::text
and storage.filename(name) ~ '^[a-f0-9-]{36}-[0-9]{1,3}\.bin$');
drop policy if exists meet_files_read on storage.objects;
create policy meet_files_read on storage.objects for select to authenticated
using (bucket_id='meet-files' and (
  (storage.foldername(name))[1]=(select auth.uid())::text or
  exists (select 1 from public.mm_activity a
    where a.kind='message' and a.actor::text=(storage.foldername(storage.objects.name))[1]
    and to_jsonb(a.members) ? (select auth.uid())::text
    and a.body like ('[MMchat1]{"type":"attachment","to":"' || left(storage.filename(storage.objects.name),36) || '"%')
  )
));
drop policy if exists meet_files_delete on storage.objects;
create policy meet_files_delete on storage.objects for delete to authenticated
using (bucket_id='meet-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
