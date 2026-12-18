-- Recipe Sharing App: tabel utama

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (char_length(username) between 3 and 30),
  full_name text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id bigint references public.categories(id) on delete set null,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  image_url text,
  prep_time_minutes integer not null default 0 check (prep_time_minutes >= 0),
  cook_time_minutes integer not null default 0 check (cook_time_minutes >= 0),
  servings integer not null default 1 check (servings > 0),
  difficulty text not null default 'easy'
    check (difficulty in ('easy', 'medium', 'hard')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  amount numeric(10, 2) check (amount is null or amount > 0),
  unit text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  step_number integer not null check (step_number > 0),
  instruction text not null check (char_length(trim(instruction)) > 0),
  image_url text,
  created_at timestamptz not null default now(),
  unique (recipe_id, step_number)
);

create table if not exists public.recipe_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.recipe_bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.recipe_comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_user_id_idx
  on public.recipes(user_id);
create index if not exists recipes_category_id_idx
  on public.recipes(category_id);
create index if not exists recipes_created_at_idx
  on public.recipes(created_at desc);
create index if not exists recipe_ingredients_recipe_id_idx
  on public.recipe_ingredients(recipe_id, sort_order);
create index if not exists recipe_steps_recipe_id_idx
  on public.recipe_steps(recipe_id, step_number);
create index if not exists recipe_comments_recipe_id_idx
  on public.recipe_comments(recipe_id, created_at);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.recipe_likes enable row level security;
alter table public.recipe_bookmarks enable row level security;
alter table public.recipe_comments enable row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_recipes_updated_at on public.recipes;
create trigger set_recipes_updated_at
before update on public.recipes
for each row execute function public.set_updated_at();

drop trigger if exists set_recipe_comments_updated_at on public.recipe_comments;
create trigger set_recipe_comments_updated_at
before update on public.recipe_comments
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, full_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'username', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.categories (name, slug) values
  ('Sarapan', 'sarapan'),
  ('Makanan Utama', 'makanan-utama'),
  ('Lauk Pauk', 'lauk-pauk'),
  ('Sayuran', 'sayuran'),
  ('Mie dan Pasta', 'mie-dan-pasta'),
  ('Camilan', 'camilan'),
  ('Dessert', 'dessert'),
  ('Minuman', 'minuman')
on conflict (slug) do nothing;

-- Recipe Sharing App: policy RLS, grant, dan Storage

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

grant select on public.categories to anon, authenticated;
grant all on public.categories to service_role;

grant select on public.recipes to anon, authenticated;
grant insert, update, delete on public.recipes to authenticated;
grant all on public.recipes to service_role;

grant select on public.recipe_ingredients to anon, authenticated;
grant insert, update, delete on public.recipe_ingredients to authenticated;
grant all on public.recipe_ingredients to service_role;

grant select on public.recipe_steps to anon, authenticated;
grant insert, update, delete on public.recipe_steps to authenticated;
grant all on public.recipe_steps to service_role;

grant select on public.recipe_likes to anon, authenticated;
grant insert, delete on public.recipe_likes to authenticated;
grant all on public.recipe_likes to service_role;

grant select, insert, delete on public.recipe_bookmarks to authenticated;
grant all on public.recipe_bookmarks to service_role;

grant select on public.recipe_comments to anon, authenticated;
grant insert, update, delete on public.recipe_comments to authenticated;
grant all on public.recipe_comments to service_role;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
on public.profiles for select to public using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
on public.profiles for insert to authenticated
with check (id = auth.uid());

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Categories are viewable by everyone" on public.categories;
create policy "Categories are viewable by everyone"
on public.categories for select to public using (true);

drop policy if exists "Recipes are viewable by everyone" on public.recipes;
create policy "Recipes are viewable by everyone"
on public.recipes for select to public using (true);

drop policy if exists "Users can create their own recipes" on public.recipes;
create policy "Users can create their own recipes"
on public.recipes for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can update their own recipes" on public.recipes;
create policy "Users can update their own recipes"
on public.recipes for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Users can delete their own recipes" on public.recipes;
create policy "Users can delete their own recipes"
on public.recipes for delete to authenticated
using (user_id = auth.uid());

drop policy if exists "Ingredients are viewable by everyone" on public.recipe_ingredients;
create policy "Ingredients are viewable by everyone"
on public.recipe_ingredients for select to public using (true);

drop policy if exists "Owners can insert ingredients" on public.recipe_ingredients;
create policy "Owners can insert ingredients"
on public.recipe_ingredients for insert to authenticated
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Owners can update ingredients" on public.recipe_ingredients;
create policy "Owners can update ingredients"
on public.recipe_ingredients for update to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and r.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Owners can delete ingredients" on public.recipe_ingredients;
create policy "Owners can delete ingredients"
on public.recipe_ingredients for delete to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Steps are viewable by everyone" on public.recipe_steps;
create policy "Steps are viewable by everyone"
on public.recipe_steps for select to public using (true);

drop policy if exists "Owners can insert steps" on public.recipe_steps;
create policy "Owners can insert steps"
on public.recipe_steps for insert to authenticated
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Owners can update steps" on public.recipe_steps;
create policy "Owners can update steps"
on public.recipe_steps for update to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id
      and r.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Owners can delete steps" on public.recipe_steps;
create policy "Owners can delete steps"
on public.recipe_steps for delete to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id
      and r.user_id = auth.uid()
  )
);

drop policy if exists "Likes are viewable by everyone" on public.recipe_likes;
create policy "Likes are viewable by everyone"
on public.recipe_likes for select to public using (true);

drop policy if exists "Users can like as themselves" on public.recipe_likes;
create policy "Users can like as themselves"
on public.recipe_likes for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can remove their own likes" on public.recipe_likes;
create policy "Users can remove their own likes"
on public.recipe_likes for delete to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can view their own bookmarks" on public.recipe_bookmarks;
create policy "Users can view their own bookmarks"
on public.recipe_bookmarks for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can bookmark as themselves" on public.recipe_bookmarks;
create policy "Users can bookmark as themselves"
on public.recipe_bookmarks for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can remove their own bookmarks" on public.recipe_bookmarks;
create policy "Users can remove their own bookmarks"
on public.recipe_bookmarks for delete to authenticated
using (user_id = auth.uid());

drop policy if exists "Comments are viewable by everyone" on public.recipe_comments;
create policy "Comments are viewable by everyone"
on public.recipe_comments for select to public using (true);

drop policy if exists "Users can comment as themselves" on public.recipe_comments;
create policy "Users can comment as themselves"
on public.recipe_comments for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can update their own comments" on public.recipe_comments;
create policy "Users can update their own comments"
on public.recipe_comments for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Users can delete their own comments" on public.recipe_comments;
create policy "Users can delete their own comments"
on public.recipe_comments for delete to authenticated
using (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;

drop policy if exists "Recipe images are publicly readable" on storage.objects;
create policy "Recipe images are publicly readable"
on storage.objects for select to public
using (bucket_id = 'recipe-images');

drop policy if exists "Users can upload recipe images" on storage.objects;
create policy "Users can upload recipe images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can update recipe images" on storage.objects;
create policy "Users can update recipe images"
on storage.objects for update to authenticated
using (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can delete recipe images" on storage.objects;
create policy "Users can delete recipe images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

do $$
declare
  p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'recipe_comments'
      and cmd = 'SELECT'
  loop
    execute format('drop policy %I on public.recipe_comments', p.policyname);
  end loop;
end $$;

create policy "Comments are viewable by authenticated users"
on public.recipe_comments
for select
to authenticated
using (true);

