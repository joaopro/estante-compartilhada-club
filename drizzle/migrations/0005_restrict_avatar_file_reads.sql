drop policy if exists "Avatar images are readable" on storage.objects;
create policy "Users read their own avatar files" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Group avatars are readable" on storage.objects;
create policy "Group members read group avatar files" on storage.objects for select to authenticated
using (
  bucket_id = 'group-avatars'
  and ((storage.foldername(name))[1])::uuid in (select public.user_accessible_group_ids())
);