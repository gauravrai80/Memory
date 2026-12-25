drop policy "Anyone can view profiles" on public.profiles;

create policy "People view members and themselves"
  on public.profiles for select
  to anon, authenticated
  using (
    id = (select auth.uid())
    or id in (select public.archive_member_ids())
  );

drop policy "People view archive files they may see" on storage.objects;

create policy "People view archive files they may see"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'memories'
    and (
      (storage.foldername(name))[1] = ((select auth.uid()))::text
      or (
        (storage.foldername(name))[2] = 'avatar'
        and (storage.foldername(name))[1] in (
          select member_id::text from public.archive_member_ids() as member_id
        )
      )
      or ((storage.foldername(name))[1], (storage.foldername(name))[2]) in (
        select m.contributor_id::text, m.id::text from public.memories m
      )
    )
  );