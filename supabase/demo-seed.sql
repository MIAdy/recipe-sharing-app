-- Saji demo community seed
-- Creates demo users, recipes, likes, bookmarks, and comments for presentation.

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  first_names text[] := array[
    'Maya','Dina','Salsa','Raka','Bima','Nadia','Putri','Rizky','Alya','Fajar',
    'Intan','Galih','Sinta','Dimas','Rani','Yoga','Tania','Bagas','Laras','Ilham'
  ];
  last_names text[] := array[
    'Putri','Ayu','Nur','Pratama','Saputra','Rahma','Lestari','Hidayat','Maharani','Nugroho',
    'Permata','Ramadhan','Anggraini','Kurniawan','Safitri','Prabowo','Utami','Firmansyah','Wulandari','Hakim'
  ];
  bios text[] := array[
    'Home cook yang suka masakan rumahan.',
    'Suka mencoba resep Nusantara.',
    'Pecinta dessert dan kopi.',
    'Masak cepat untuk hari sibuk.',
    'Belajar baking setiap akhir pekan.',
    'Suka makanan pedas dan gurih.'
  ];
  i integer;
  demo_email text;
  demo_name text;
  demo_username text;
  new_user_id uuid;
begin
  for i in 1..120 loop
    demo_email := 'demo' || i || '@saji.demo';
    demo_name := first_names[1 + ((i - 1) % 20)] || ' ' || last_names[1 + ((i * 7 - 1) % 20)];
    demo_username := lower(first_names[1 + ((i - 1) % 20)]) || 'cooks' || i;

    if not exists (select 1 from auth.users where email = demo_email) then
      new_user_id := gen_random_uuid();

      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token,
        email_change_token_new, email_change
      )
      values (
        '00000000-0000-0000-0000-000000000000',
        new_user_id,
        'authenticated',
        'authenticated',
        demo_email,
        extensions.crypt('SajiDemo123', extensions.gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', demo_name, 'username', demo_username),
        now() - ((i % 60) || ' days')::interval,
        now(),
        '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id,
        last_sign_in_at, created_at, updated_at
      )
      values (
        gen_random_uuid(),
        new_user_id,
        jsonb_build_object('sub', new_user_id::text, 'email', demo_email),
        'email',
        demo_email,
        now(), now(), now()
      )
      on conflict do nothing;
    end if;
  end loop;

  update public.profiles p
  set bio = bios[1 + (abs(hashtext(p.username)) % 6)]
  from auth.users u
  where p.id = u.id
    and u.email like 'demo%@saji.demo'
    and (p.bio is null or p.bio = '');
end $$;

-- 12 additional recipes from demo users
insert into public.recipes
  (user_id, category_id, title, description, image_url, prep_time_minutes, cook_time_minutes, servings, difficulty, created_at)
select
  author.id,
  category.id,
  recipe.title,
  recipe.description,
  recipe.image_url,
  recipe.prep,
  recipe.cook,
  recipe.servings,
  recipe.difficulty,
  now() - (recipe.days_ago || ' days')::interval
from (
  values
    ('mayacooks1','Dessert','Matcha Tiramisu','Tiramisu lembut dengan aroma matcha dan krim mascarpone.','https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=900&q=80',25,0,6,'medium',2),
    ('dinacooks2','Makanan Utama','Beef Rendang','Rendang sapi empuk dimasak perlahan dengan santan dan rempah.','https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=80',30,180,6,'hard',3),
    ('salsacooks3','Sarapan','Fluffy Souffle Pancakes','Pancake super lembut dengan madu dan buah segar.','https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=900&q=80',15,12,2,'medium',1),
    ('rakacooks4','Mie dan Pasta','Spicy Aglio e Olio','Pasta bawang putih pedas dengan cabai dan peterseli.','https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80',10,15,2,'easy',4),
    ('bimacooks5','Lauk Pauk','Ayam Geprek Sambal Bawang','Ayam krispi digeprek dengan sambal bawang pedas.','https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=80',20,20,3,'medium',5),
    ('nadiacooks6','Sayuran','Gado-Gado Jakarta','Sayuran rebus, telur, tahu, dan saus kacang gurih.','https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',25,15,4,'easy',6),
    ('putricooks7','Camilan','Crispy Banana Fritters','Pisang goreng renyah dengan taburan gula kayu manis.','https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=900&q=80',10,12,4,'easy',2),
    ('rizkycooks8','Minuman','Es Kopi Susu Gula Aren','Kopi susu creamy dengan gula aren dan es batu.','https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80',5,5,1,'easy',1),
    ('alyacooks9','Dessert','Chocolate Lava Cake','Kue cokelat dengan lelehan cokelat di tengahnya.','https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80',15,12,2,'medium',3),
    ('fajarcooks10','Makanan Utama','Chicken Katsu Curry','Katsu ayam renyah dengan saus kari Jepang.','https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80',25,30,3,'medium',7),
    ('intancooks11','Sarapan','Avocado Egg Toast','Roti panggang alpukat dengan telur mata sapi.','https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?auto=format&fit=crop&w=900&q=80',10,8,1,'easy',2),
    ('galihcooks12','Lauk Pauk','Ikan Bakar Sambal Matah','Ikan bakar gurih dengan sambal matah segar.','https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80',20,25,3,'medium',8)
) as recipe(username, category_name, title, description, image_url, prep, cook, servings, difficulty, days_ago)
join public.profiles author on author.username = recipe.username
join public.categories category on category.name = recipe.category_name
where not exists (
  select 1 from public.recipes existing where existing.title = recipe.title
);

-- Basic ingredients and steps for the new demo recipes
insert into public.recipe_ingredients (recipe_id, name, amount, unit, sort_order)
select r.id, item.name, item.amount, item.unit, item.sort_order
from public.recipes r
cross join (
  values
    ('Bahan utama', 500, 'g', 1),
    ('Bawang putih', 3, 'pcs', 2),
    ('Garam', 1, 'tsp', 3),
    ('Minyak masak', 2, 'tbsp', 4)
) as item(name, amount, unit, sort_order)
where r.title in (
  'Matcha Tiramisu','Beef Rendang','Fluffy Souffle Pancakes','Spicy Aglio e Olio',
  'Ayam Geprek Sambal Bawang','Gado-Gado Jakarta','Crispy Banana Fritters',
  'Es Kopi Susu Gula Aren','Chocolate Lava Cake','Chicken Katsu Curry',
  'Avocado Egg Toast','Ikan Bakar Sambal Matah'
)
and not exists (
  select 1 from public.recipe_ingredients existing
  where existing.recipe_id = r.id and existing.name = item.name
);

insert into public.recipe_steps (recipe_id, step_number, instruction)
select r.id, step.step_number, step.instruction
from public.recipes r
cross join (
  values
    (1, 'Siapkan semua bahan dan peralatan masak.'),
    (2, 'Olahan bahan utama sesuai resep hingga matang dan harum.'),
    (3, 'Bumbui, koreksi rasa, lalu sajikan selagi hangat.')
) as step(step_number, instruction)
where r.title in (
  'Matcha Tiramisu','Beef Rendang','Fluffy Souffle Pancakes','Spicy Aglio e Olio',
  'Ayam Geprek Sambal Bawang','Gado-Gado Jakarta','Crispy Banana Fritters',
  'Es Kopi Susu Gula Aren','Chocolate Lava Cake','Chicken Katsu Curry',
  'Avocado Egg Toast','Ikan Bakar Sambal Matah'
)
on conflict (recipe_id, step_number) do nothing;

-- Hundreds of likes from demo users
insert into public.recipe_likes (user_id, recipe_id, created_at)
select p.id, r.id, now() - ((abs(hashtext(p.id::text || r.id::text)) % 30) || ' days')::interval
from public.profiles p
join auth.users u on u.id = p.id and u.email like 'demo%@saji.demo'
cross join public.recipes r
where p.id <> r.user_id
  and abs(hashtext(p.id::text || r.id::text)) % 100 < 72
on conflict do nothing;

-- Many bookmarks / favorites
insert into public.recipe_bookmarks (user_id, recipe_id, created_at)
select p.id, r.id, now() - ((abs(hashtext(r.id::text || p.id::text)) % 30) || ' days')::interval
from public.profiles p
join auth.users u on u.id = p.id and u.email like 'demo%@saji.demo'
cross join public.recipes r
where p.id <> r.user_id
  and abs(hashtext(r.id::text || p.id::text)) % 100 < 38
on conflict do nothing;

-- Community comments on existing recipes
insert into public.recipe_comments (recipe_id, user_id, content, created_at)
select
  r.id,
  p.id,
  comment_text.text,
  now() - ((abs(hashtext(p.id::text || r.id::text)) % 72) || ' hours')::interval
from public.recipes r
join public.profiles p on p.id <> r.user_id
join auth.users u on u.id = p.id and u.email like 'demo%@saji.demo'
cross join lateral (
  select (array[
    'Kelihatannya enak banget, wajib coba minggu ini!',
    'Sudah aku recook, rasanya pas dan bumbunya meresap.',
    'Tipsnya membantu banget, hasilnya jadi lebih gurih.',
    'Kalau ditambah cabai rawit pasti makin mantap.',
    'Foto resepnya bikin lapar, terima kasih sudah berbagi!',
    'Teksturnya kelihatan lembut sekali.',
    'Aku simpan dulu, mau masak untuk keluarga besok.',
    'Perpaduan bumbunya menarik, izin recook ya.'
  ])[1 + (abs(hashtext(p.id::text || r.title)) % 8)] as text
) comment_text
where abs(hashtext(p.username || r.id::text)) % 100 < 22
and not exists (
  select 1 from public.recipe_comments existing
  where existing.recipe_id = r.id
    and existing.user_id = p.id
    and existing.content = comment_text.text
);