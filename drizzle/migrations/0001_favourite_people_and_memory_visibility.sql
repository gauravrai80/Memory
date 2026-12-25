-- Favourite people (one-way, private to the person who chose them) ----------
create table public.favourite_people (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  favourite_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, favourite_id),
  constraint favourite_people_not_self check (user_id <> favourite_id)
);
create index favourite_people_favourite_idx on public.favourite_people (favourite_id);
grant select, insert, delete on public.favourite_people to authenticated;
grant all on public.favourite_people to service_role;
alter table public.favourite_people enable row level security;
create policy "People see their own favourites" on public.favourite_people
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Members choose their own favourites" on public.favourite_people
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'member'))
  );
create policy "People remove their own favourites" on public.favourite_people
  for delete to authenticated using (user_id = (select auth.uid()));

-- Who may see a memory ------------------------------------------------------
alter table public.memories
  add column visibility text not null default 'private'
  constraint memories_visibility_check check (visibility in ('public', 'private'));
-- Everything added before this change was posted for everyone.
update public.memories set visibility = 'public' where visibility = 'private';

create table public.memory_viewers (
  memory_id uuid not null references public.memories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (memory_id, viewer_id)
);
create index memory_viewers_viewer_idx on public.memory_viewers (viewer_id, memory_id);
grant select on public.memory_viewers to authenticated;
grant all on public.memory_viewers to service_role;
alter table public.memory_viewers enable row level security;

create or replace function public.shared_memory_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select memory_id from public.memory_viewers where viewer_id = auth.uid()
$$;
revoke execute on function public.shared_memory_ids() from public, anon;
grant execute on function public.shared_memory_ids() to authenticated, service_role;

drop policy "Anyone can view memories" on public.memories;
create policy "Visitors view public memories" on public.memories
  for select to anon using (visibility = 'public');
create policy "People view public, own and shared memories" on public.memories
  for select to authenticated
  using (
    visibility = 'public'
    or contributor_id = (select auth.uid())
    or id in (select public.shared_memory_ids())
  );

create policy "Owners and chosen viewers see who a memory is shared with" on public.memory_viewers
  for select to authenticated
  using (
    viewer_id = (select auth.uid())
    or memory_id in (select m.id from public.memories m where m.contributor_id = (select auth.uid()))
  );

-- Everything attached to a memory follows the memory ------------------------
drop policy "Anyone can view memory media" on public.memory_media;
create policy "Media follows its memory" on public.memory_media
  for select to anon, authenticated
  using (memory_id in (select m.id from public.memories m));

drop policy "Anyone can view likes" on public.likes;
create policy "Likes follow their memory" on public.likes
  for select to anon, authenticated
  using (memory_id in (select m.id from public.memories m));

drop policy "Members like as themselves" on public.likes;
create policy "Members like memories they can see" on public.likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'member'))
    and memory_id in (select m.id from public.memories m)
  );

drop policy "Anyone can read comments" on public.comments;
create policy "Comments follow their memory" on public.comments
  for select to anon, authenticated
  using (memory_id in (select m.id from public.memories m));

create or replace function public.add_comment(_memory_id uuid, _body text, _anonymous boolean default false)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _name text;
  _id uuid;
begin
  if _uid is null or not public.has_role(_uid, 'member') then
    raise exception 'Only archive members can comment';
  end if;
  if not exists (
    select 1 from public.memories m
    where m.id = _memory_id
      and (
        m.visibility = 'public'
        or m.contributor_id = _uid
        or exists (
          select 1 from public.memory_viewers v
          where v.memory_id = m.id and v.viewer_id = _uid
        )
      )
  ) then
    raise exception 'Memory not found';
  end if;
  if _body is null or char_length(btrim(_body)) = 0 then
    raise exception 'Write something first';
  end if;
  select display_name into _name from public.profiles where id = _uid;
  insert into public.comments (memory_id, user_id, author_id, display_name, body, is_anonymous)
  values (
    _memory_id,
    _uid,
    case when _anonymous then null else _uid end,
    case when _anonymous then 'Anonymous' else coalesce(_name, 'Friend') end,
    btrim(_body),
    coalesce(_anonymous, false)
  )
  returning id into _id;
  return _id;
end;
$$;

-- The only way to change who sees a memory ----------------------------------
create or replace function public.set_memory_access(
  _memory_id uuid,
  _visibility text,
  _viewer_ids uuid[] default '{}'
)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _viewers uuid[] := coalesce(_viewer_ids, '{}');
begin
  if _uid is null then
    raise exception 'Sign in first';
  end if;
  if _visibility is null or _visibility not in ('public', 'private') then
    raise exception 'Unknown visibility';
  end if;
  if not exists (
    select 1 from public.memories m where m.id = _memory_id and m.contributor_id = _uid
  ) then
    raise exception 'Only the person who added this memory can change who sees it';
  end if;
  if _visibility = 'private' and exists (
    select 1 from unnest(_viewers) as chosen(id)
    where chosen.id not in (
      select f.favourite_id from public.favourite_people f where f.user_id = _uid
    )
  ) then
    raise exception 'Viewers must be people you marked as favourites';
  end if;

  update public.memories set visibility = _visibility where id = _memory_id;
  delete from public.memory_viewers
  where memory_id = _memory_id
    and (_visibility = 'public' or viewer_id <> all (_viewers));
  if _visibility = 'private' then
    insert into public.memory_viewers (memory_id, viewer_id)
    select _memory_id, chosen.id
    from (select distinct unnest(_viewers) as id) chosen
    on conflict (memory_id, viewer_id) do nothing;
  end if;
end;
$$;
revoke execute on function public.set_memory_access(uuid, text, uuid[]) from public, anon;
grant execute on function public.set_memory_access(uuid, text, uuid[]) to authenticated, service_role;

-- Un-favouriting someone also stops sharing private memories with them -------
create or replace function public.handle_favourite_removed()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.memory_viewers v
  using public.memories m
  where v.memory_id = m.id
    and m.contributor_id = old.user_id
    and v.viewer_id = old.favourite_id;
  return old;
end;
$$;
revoke execute on function public.handle_favourite_removed() from public, anon, authenticated;
create trigger on_favourite_removed
  after delete on public.favourite_people
  for each row execute function public.handle_favourite_removed();

-- Our People shows every member, so anyone on the team can be a favourite ----
create or replace function public.archive_member_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select user_id from public.user_roles where role = 'member'
$$;
revoke execute on function public.archive_member_ids() from public;
grant execute on function public.archive_member_ids() to anon, authenticated, service_role;

create or replace view public.contributor_stats with (security_invoker = on) as
select
  p.id,
  p.display_name,
  p.avatar_path,
  count(distinct m.id)::int as memories,
  (count(mm.id) filter (where mm.kind = 'photo'))::int as photos,
  (count(mm.id) filter (where mm.kind = 'video'))::int as videos,
  max(m.created_at) as last_contribution
from public.profiles p
left join public.memories m on m.contributor_id = p.id
left join public.memory_media mm on mm.memory_id = m.id
where p.id in (select public.archive_member_ids())
group by p.id, p.display_name, p.avatar_path;

-- Files in the private bucket follow the memory they belong to ---------------
drop policy "Anyone can view archive media" on storage.objects;
create policy "People view archive files they may see" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'memories'
    and (
      (storage.foldername(name))[2] = 'avatar'
      or (storage.foldername(name))[1] = (select auth.uid())::text
      or (storage.foldername(name))[2] in (select m.id::text from public.memories m)
    )
  );