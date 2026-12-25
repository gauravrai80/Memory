-- Roles ---------------------------------------------------------------
create type public.app_role as enum ('member', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update (display_name, avatar_path, updated_at) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Anyone can view profiles" on public.profiles
  for select to anon, authenticated using (true);
create policy "People edit their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "People can see their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- Invitation code (stored hashed, unreadable through the API) -----------
create table public.archive_invites (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_at timestamptz not null default now()
);
grant all on public.archive_invites to service_role;
alter table public.archive_invites enable row level security;

insert into public.archive_invites (code_hash)
values ('f94f15be40b0cc866f5142745ac3954b46e575442e26ade0ed61da41fd56f85a');

create or replace function public.invite_matches(_code text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select _code is not null and exists (
    select 1 from public.archive_invites
    where code_hash = encode(sha256(convert_to(upper(btrim(_code)), 'UTF8')), 'hex')
  )
$$;
revoke execute on function public.invite_matches(text) from public, anon, authenticated;
grant execute on function public.invite_matches(text) to service_role;

create or replace function public.check_invite_code(_code text)
returns boolean
language sql stable security definer set search_path = public
as $$ select public.invite_matches(_code) $$;
revoke execute on function public.check_invite_code(text) from public;
grant execute on function public.check_invite_code(text) to anon, authenticated, service_role;

create or replace function public.join_archive(_code text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if not public.invite_matches(_code) then
    return false;
  end if;
  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'member')
  on conflict (user_id, role) do nothing;
  return true;
end;
$$;
revoke execute on function public.join_archive(text) from public, anon;
grant execute on function public.join_archive(text) to authenticated, service_role;

-- New account -> profile (+ membership when the invite code was supplied)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  _name text;
begin
  _name := left(btrim(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Friend'
  )), 60);
  insert into public.profiles (id, display_name)
  values (new.id, _name)
  on conflict (id) do nothing;

  if public.invite_matches(new.raw_user_meta_data ->> 'invite_code') then
    insert into public.user_roles (user_id, role)
    values (new.id, 'member')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Memories --------------------------------------------------------------
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  contributor_name text not null check (char_length(contributor_name) between 1 and 60),
  title text check (title is null or char_length(title) <= 120),
  caption text check (caption is null or char_length(caption) <= 2000),
  memory_date date not null check (memory_date between date '2026-01-01' and date '2026-12-31'),
  media_type text not null default 'photo' check (media_type in ('photo', 'video', 'mixed')),
  storage_path text,
  created_at timestamptz not null default now()
);
create index memories_contributor_idx on public.memories (contributor_id, created_at desc);
create index memories_date_idx on public.memories (memory_date desc, created_at desc);
grant select on public.memories to anon, authenticated;
grant insert, update, delete on public.memories to authenticated;
grant all on public.memories to service_role;
alter table public.memories enable row level security;
create policy "Anyone can view memories" on public.memories
  for select to anon, authenticated using (true);
create policy "Members add their own memories" on public.memories
  for insert to authenticated
  with check (
    contributor_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'member'))
  );
create policy "Contributors edit their own memories" on public.memories
  for update to authenticated
  using (contributor_id = (select auth.uid()))
  with check (contributor_id = (select auth.uid()));
create policy "Contributors delete their own memories" on public.memories
  for delete to authenticated
  using (contributor_id = (select auth.uid()));

create table public.memory_media (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  contributor_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('photo', 'video')),
  storage_path text not null unique,
  thumb_path text,
  width integer,
  height integer,
  size_bytes bigint,
  mime_type text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index memory_media_memory_idx on public.memory_media (memory_id, position);
create index memory_media_contributor_idx on public.memory_media (contributor_id);
create index memory_media_kind_idx on public.memory_media (kind);
grant select on public.memory_media to anon, authenticated;
grant insert, delete on public.memory_media to authenticated;
grant all on public.memory_media to service_role;
alter table public.memory_media enable row level security;
create policy "Anyone can view memory media" on public.memory_media
  for select to anon, authenticated using (true);
create policy "Members add media to their own memories" on public.memory_media
  for insert to authenticated
  with check (
    contributor_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'member'))
    and memory_id in (select m.id from public.memories m where m.contributor_id = (select auth.uid()))
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
    and (thumb_path is null or split_part(thumb_path, '/', 1) = (select auth.uid())::text)
  );
create policy "Contributors delete their own media" on public.memory_media
  for delete to authenticated
  using (contributor_id = (select auth.uid()));

-- Likes -----------------------------------------------------------------
create table public.likes (
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);
create index likes_user_idx on public.likes (user_id);
grant select on public.likes to anon, authenticated;
grant insert, delete on public.likes to authenticated;
grant all on public.likes to service_role;
alter table public.likes enable row level security;
create policy "Anyone can view likes" on public.likes
  for select to anon, authenticated using (true);
create policy "Members like as themselves" on public.likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'member'))
  );
create policy "People remove their own likes" on public.likes
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Comments (user_id is never readable; author_id is null when anonymous) --
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid,
  display_name text not null,
  body text not null check (char_length(body) between 1 and 1000),
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_memory_idx on public.comments (memory_id, created_at);
create index comments_user_idx on public.comments (user_id);
grant select (id, memory_id, author_id, display_name, body, is_anonymous, created_at)
  on public.comments to anon, authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "Anyone can read comments" on public.comments
  for select to anon, authenticated using (true);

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
revoke execute on function public.add_comment(uuid, text, boolean) from public, anon;
grant execute on function public.add_comment(uuid, text, boolean) to authenticated, service_role;

create or replace function public.delete_comment(_comment_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  _count integer;
begin
  delete from public.comments where id = _comment_id and user_id = auth.uid();
  get diagnostics _count = row_count;
  return _count > 0;
end;
$$;
revoke execute on function public.delete_comment(uuid) from public, anon;
grant execute on function public.delete_comment(uuid) to authenticated, service_role;

create or replace function public.my_comment_ids(_memory_id uuid)
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select id from public.comments where memory_id = _memory_id and user_id = auth.uid()
$$;
revoke execute on function public.my_comment_ids(uuid) from public, anon;
grant execute on function public.my_comment_ids(uuid) to authenticated, service_role;

-- Read views (run with the caller's own access) ---------------------------
create view public.gallery_items with (security_invoker = on) as
select
  mm.id as media_id,
  mm.memory_id,
  mm.kind,
  mm.storage_path,
  mm.thumb_path,
  mm.width,
  mm.height,
  mm.mime_type,
  mm.position,
  m.title,
  m.caption,
  m.memory_date,
  extract(month from m.memory_date)::int as memory_month,
  m.contributor_id,
  m.contributor_name,
  m.created_at,
  (select count(*) from public.likes l where l.memory_id = m.id)::int as like_count,
  (select count(c.id) from public.comments c where c.memory_id = m.id)::int as comment_count,
  lower(concat_ws(' ', m.title, m.caption, m.contributor_name,
    to_char(m.memory_date, 'FMDD FMMonth YYYY'), to_char(m.memory_date, 'Mon'), m.memory_date::text)) as search_text
from public.memory_media mm
join public.memories m on m.id = mm.memory_id;
grant select on public.gallery_items to anon, authenticated, service_role;

create view public.month_stats with (security_invoker = on) as
select
  g.month,
  count(distinct m.id)::int as memories,
  (count(mm.id) filter (where mm.kind = 'photo'))::int as photos,
  (count(mm.id) filter (where mm.kind = 'video'))::int as videos
from generate_series(1, 12) as g(month)
left join public.memories m on extract(month from m.memory_date)::int = g.month
left join public.memory_media mm on mm.memory_id = m.id
group by g.month;
grant select on public.month_stats to anon, authenticated, service_role;

create view public.contributor_stats with (security_invoker = on) as
select
  p.id,
  p.display_name,
  p.avatar_path,
  count(distinct m.id)::int as memories,
  (count(mm.id) filter (where mm.kind = 'photo'))::int as photos,
  (count(mm.id) filter (where mm.kind = 'video'))::int as videos,
  max(m.created_at) as last_contribution
from public.profiles p
join public.memories m on m.contributor_id = p.id
left join public.memory_media mm on mm.memory_id = m.id
group by p.id, p.display_name, p.avatar_path;
grant select on public.contributor_stats to anon, authenticated, service_role;

create view public.month_previews with (security_invoker = on) as
select * from (
  select g.*, row_number() over (
    partition by g.memory_month order by g.memory_date desc, g.created_at desc, g.media_id
  ) as rank
  from public.gallery_items g
) ranked where ranked.rank <= 6;
grant select on public.month_previews to anon, authenticated, service_role;

create view public.contributor_previews with (security_invoker = on) as
select * from (
  select g.*, row_number() over (
    partition by g.contributor_id order by g.memory_date desc, g.created_at desc, g.media_id
  ) as rank
  from public.gallery_items g
) ranked where ranked.rank <= 6;
grant select on public.contributor_previews to anon, authenticated, service_role;

-- Storage rules for the private "memories" bucket ---------------------------
create policy "Anyone can view archive media" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'memories');
create policy "Members upload into their own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'memories'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.has_role((select auth.uid()), 'member'))
  );
create policy "People delete their own files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'memories'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
