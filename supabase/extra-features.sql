-- Saji: fitur tambahan 1-5 (backend)
-- Jalankan SETELAH chef-arnold.sql. Aman dijalankan ulang (idempoten).
-- Isi: follow, rating, shopping list, notifikasi otomatis, seed demo.
-- Catatan: akun demo, likes, rating, dan follow adalah data demo presentasi.

-- ============================================================
-- 1) Tabel user_follows
-- ============================================================
create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists user_follows_following_idx
  on public.user_follows (following_id, created_at desc);
create index if not exists user_follows_follower_idx
  on public.user_follows (follower_id, created_at desc);

alter table public.user_follows enable row level security;
grant select on public.user_follows to anon, authenticated;
grant insert, delete on public.user_follows to authenticated;
grant all on public.user_follows to service_role;

drop policy if exists "Follows are viewable by everyone" on public.user_follows;
create policy "Follows are viewable by everyone"
  on public.user_follows for select to anon, authenticated
  using (true);

drop policy if exists "Users can follow as themselves" on public.user_follows;
create policy "Users can follow as themselves"
  on public.user_follows for insert to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "Users can unfollow as themselves" on public.user_follows;
create policy "Users can unfollow as themselves"
  on public.user_follows for delete to authenticated
  using (auth.uid() = follower_id);

-- ============================================================
-- 2) Tabel recipe_ratings
-- ============================================================
create table if not exists public.recipe_ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index if not exists recipe_ratings_recipe_idx
  on public.recipe_ratings (recipe_id, rating);

alter table public.recipe_ratings enable row level security;
grant select on public.recipe_ratings to anon, authenticated;
grant insert, update, delete on public.recipe_ratings to authenticated;
grant all on public.recipe_ratings to service_role;

drop policy if exists "Ratings are viewable by everyone" on public.recipe_ratings;
create policy "Ratings are viewable by everyone"
  on public.recipe_ratings for select to anon, authenticated
  using (true);

drop policy if exists "Users can rate as themselves" on public.recipe_ratings;
create policy "Users can rate as themselves"
  on public.recipe_ratings for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own ratings" on public.recipe_ratings;
create policy "Users can update own ratings"
  on public.recipe_ratings for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own ratings" on public.recipe_ratings;
create policy "Users can delete own ratings"
  on public.recipe_ratings for delete to authenticated
  using (auth.uid() = user_id);

-- Trigger updated_at khusus rating (tidak bergantung fungsi skema awal).
create or replace function public.set_recipe_rating_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists recipe_ratings_set_updated_at on public.recipe_ratings;
create trigger recipe_ratings_set_updated_at
  before update on public.recipe_ratings
  for each row execute function public.set_recipe_rating_updated_at();

-- ============================================================
-- 3) Tabel shopping_list_items (privat per user)
-- ============================================================
create table if not exists public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id uuid references public.recipes(id) on delete set null,
  name text not null,
  amount numeric(10, 2),
  unit text,
  is_checked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists shopping_list_items_user_idx
  on public.shopping_list_items (user_id, is_checked, created_at desc);

alter table public.shopping_list_items enable row level security;
grant select, insert, update, delete on public.shopping_list_items to authenticated;
grant all on public.shopping_list_items to service_role;

drop policy if exists "Users read own shopping list" on public.shopping_list_items;
create policy "Users read own shopping list"
  on public.shopping_list_items for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users add own shopping list items" on public.shopping_list_items;
create policy "Users add own shopping list items"
  on public.shopping_list_items for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own shopping list items" on public.shopping_list_items;
create policy "Users update own shopping list items"
  on public.shopping_list_items for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own shopping list items" on public.shopping_list_items;
create policy "Users delete own shopping list items"
  on public.shopping_list_items for delete to authenticated
  using (auth.uid() = user_id);

-- ============================================================
-- 4) Perluas notifications.type agar menerima 'rating'
--    Constraint check lama dicari dinamis lalu diganti.
-- ============================================================
do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.notifications'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%type%in%'
  loop
    execute format(
      'alter table public.notifications drop constraint %I',
      constraint_row.conname
    );
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and conname = 'notifications_type_check'
  ) then
    alter table public.notifications
      add constraint notifications_type_check
      check (type in ('like', 'comment', 'follow', 'bookmark', 'rating'));
  end if;
end;
$$;

-- ============================================================
-- 5) Seed follow + rating SEBELUM trigger notifikasi dibuat.
--    Trigger lama (dari menjalankan SQL ini sebelumnya) dilepas
--    dulu supaya seed tidak membanjiri notifikasi.
-- ============================================================
drop trigger if exists notify_on_recipe_like on public.recipe_likes;
drop trigger if exists notify_on_recipe_bookmark on public.recipe_bookmarks;
drop trigger if exists notify_on_recipe_comment on public.recipe_comments;
drop trigger if exists notify_on_user_follow on public.user_follows;
drop trigger if exists notify_on_recipe_rating on public.recipe_ratings;

-- 5a) Sebagian besar user demo mengikuti Chef Arnold (ratusan follower).
insert into public.user_follows (follower_id, following_id, created_at)
select
  demo.id,
  chef.id,
  now() - (((hashtext(demo.id::text || 'follow-chef-days') & 2147483647) % 120) || ' days')::interval
from auth.users demo_user
join public.profiles demo on demo.id = demo_user.id
join auth.users chef_user on chef_user.email = 'chef.arnold@saji.demo'
join public.profiles chef on chef.id = chef_user.id
where demo_user.email like 'demo%@saji.demo'
  and demo.id <> chef.id
  and (hashtext(demo.id::text || 'follow-chef') & 2147483647) % 100 < 62
on conflict do nothing;

-- 5b) Sebagian kecil user demo mengikuti profil non-demo pertama
--     (akun Ady), target puluhan follower. Dilewati bila tidak ada.
insert into public.user_follows (follower_id, following_id, created_at)
select
  demo.id,
  owner.id,
  now() - (((hashtext(demo.id::text || 'follow-owner-days') & 2147483647) % 90) || ' days')::interval
from auth.users demo_user
join public.profiles demo on demo.id = demo_user.id
cross join lateral (
  select p.id
  from public.profiles p
  join auth.users u on u.id = p.id
  where u.email not like 'demo%@saji.demo'
    and u.email <> 'chef.arnold@saji.demo'
  order by p.created_at
  limit 1
) owner
where demo_user.email like 'demo%@saji.demo'
  and demo.id <> owner.id
  and (hashtext(demo.id::text || 'follow-owner') & 2147483647) % 100 < 8
on conflict do nothing;

-- 5c) Follow acak antar user demo secukupnya agar grafik sosial natural.
insert into public.user_follows (follower_id, following_id, created_at)
select
  a.id,
  b.id,
  now() - (((hashtext(a.id::text || b.id::text || 'follow-days') & 2147483647) % 120) || ' days')::interval
from auth.users au
join public.profiles a on a.id = au.id
join auth.users bu on bu.email like 'demo%@saji.demo'
join public.profiles b on b.id = bu.id
where au.email like 'demo%@saji.demo'
  and a.id <> b.id
  and (hashtext(a.id::text || b.id::text || 'follow-random') & 2147483647) % 1000 < 2
on conflict do nothing;

-- 5d) Rating demo: mayoritas 4-5, sedikit 3. Tidak menilai resep sendiri.
insert into public.recipe_ratings (user_id, recipe_id, rating, created_at, updated_at)
select
  demo.id,
  recipe.id,
  case
    when (hashtext(demo.id::text || recipe.id::text || 'rating-value') & 2147483647) % 100 < 55 then 5
    when (hashtext(demo.id::text || recipe.id::text || 'rating-value') & 2147483647) % 100 < 90 then 4
    else 3
  end,
  now() - (((hashtext(demo.id::text || recipe.id::text || 'rating-days') & 2147483647) % 90) || ' days')::interval,
  now() - (((hashtext(demo.id::text || recipe.id::text || 'rating-days') & 2147483647) % 90) || ' days')::interval
from auth.users demo_user
join public.profiles demo on demo.id = demo_user.id
join public.recipes recipe on recipe.user_id <> demo.id
where demo_user.email like 'demo%@saji.demo'
  and (hashtext(demo.id::text || recipe.id::text || 'rating') & 2147483647) % 100 < 12
on conflict do nothing;

-- Shopping list sengaja tidak di-seed: itu daftar pribadi tiap user.

-- ============================================================
-- 6) Fungsi + trigger notifikasi otomatis
--    security definer supaya bisa insert ke notifications
--    (client tetap tidak punya grant insert notifikasi).
-- ============================================================
create or replace function public.saji_actor_name(actor uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select coalesce(nullif(trim(full_name), ''), nullif(trim(username), ''))
     from public.profiles
     where id = actor),
    'Seseorang'
  );
$$;

create or replace function public.notify_recipe_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  recipe_title text;
begin
  select user_id, title into owner_id, recipe_title
  from public.recipes where id = new.recipe_id;

  if owner_id is null or owner_id = new.user_id then
    return new;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, recipe_id)
  values (
    owner_id,
    new.user_id,
    'like',
    public.saji_actor_name(new.user_id) || ' menyukai resepmu "' || recipe_title || '"',
    'Ketuk untuk melihat resepmu.',
    new.recipe_id
  );
  return new;
end;
$$;

create or replace function public.notify_recipe_bookmark()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  recipe_title text;
begin
  select user_id, title into owner_id, recipe_title
  from public.recipes where id = new.recipe_id;

  if owner_id is null or owner_id = new.user_id then
    return new;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, recipe_id)
  values (
    owner_id,
    new.user_id,
    'bookmark',
    public.saji_actor_name(new.user_id) || ' menyimpan resepmu "' || recipe_title || '"',
    'Resepmu masuk ke daftar favoritnya.',
    new.recipe_id
  );
  return new;
end;
$$;

create or replace function public.notify_recipe_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  recipe_title text;
begin
  select user_id, title into owner_id, recipe_title
  from public.recipes where id = new.recipe_id;

  if owner_id is null or owner_id = new.user_id then
    return new;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, recipe_id)
  values (
    owner_id,
    new.user_id,
    'comment',
    public.saji_actor_name(new.user_id) || ' mengomentari resepmu "' || recipe_title || '"',
    case
      when length(new.content) > 120 then left(new.content, 120) || '…'
      else new.content
    end,
    new.recipe_id
  );
  return new;
end;
$$;

create or replace function public.notify_user_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.follower_id = new.following_id then
    return new;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, recipe_id)
  values (
    new.following_id,
    new.follower_id,
    'follow',
    public.saji_actor_name(new.follower_id) || ' mulai mengikutimu',
    'Lihat profilnya untuk melihat resep-resepnya.',
    null
  );
  return new;
end;
$$;

create or replace function public.notify_recipe_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  recipe_title text;
begin
  -- Update yang tidak mengubah nilai rating tidak perlu notifikasi.
  if tg_op = 'UPDATE' and old.rating = new.rating then
    return new;
  end if;

  select user_id, title into owner_id, recipe_title
  from public.recipes where id = new.recipe_id;

  if owner_id is null or owner_id = new.user_id then
    return new;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, recipe_id)
  values (
    owner_id,
    new.user_id,
    'rating',
    case
      when tg_op = 'UPDATE' then
        public.saji_actor_name(new.user_id) || ' mengubah rating resepmu "' || recipe_title || '" menjadi ' || new.rating || ' bintang'
      else
        public.saji_actor_name(new.user_id) || ' memberi rating ' || new.rating || ' bintang untuk resepmu "' || recipe_title || '"'
    end,
    'Ketuk untuk melihat resepmu.',
    new.recipe_id
  );
  return new;
end;
$$;

-- Fungsi trigger/helper tidak untuk dipanggil langsung dari client.
revoke execute on function public.saji_actor_name(uuid) from public, anon, authenticated;
revoke execute on function public.notify_recipe_like() from public, anon, authenticated;
revoke execute on function public.notify_recipe_bookmark() from public, anon, authenticated;
revoke execute on function public.notify_recipe_comment() from public, anon, authenticated;
revoke execute on function public.notify_user_follow() from public, anon, authenticated;
revoke execute on function public.notify_recipe_rating() from public, anon, authenticated;
revoke execute on function public.set_recipe_rating_updated_at() from public, anon, authenticated;

create trigger notify_on_recipe_like
  after insert on public.recipe_likes
  for each row execute function public.notify_recipe_like();

create trigger notify_on_recipe_bookmark
  after insert on public.recipe_bookmarks
  for each row execute function public.notify_recipe_bookmark();

create trigger notify_on_recipe_comment
  after insert on public.recipe_comments
  for each row execute function public.notify_recipe_comment();

create trigger notify_on_user_follow
  after insert on public.user_follows
  for each row execute function public.notify_user_follow();

create trigger notify_on_recipe_rating
  after insert or update of rating on public.recipe_ratings
  for each row execute function public.notify_recipe_rating();

-- ============================================================
-- 7) Query cek akhir
-- ============================================================
select
  (select count(*)
     from public.user_follows f
     join auth.users u on u.id = f.following_id
    where u.email = 'chef.arnold@saji.demo') as follower_chef_arnold,
  (select count(*) from public.user_follows) as total_follows,
  (select count(*) from public.recipe_ratings) as total_ratings,
  (select round(avg(rating)::numeric, 2) from public.recipe_ratings) as rata_rata_rating,
  (select count(*) from public.shopping_list_items) as total_shopping_items;

select
  event_object_table as tabel,
  trigger_name,
  event_manipulation as kejadian,
  action_timing as waktu
from information_schema.triggers
where trigger_schema = 'public'
  and trigger_name like 'notify_on_%'
order by event_object_table, trigger_name, event_manipulation;