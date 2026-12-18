-- Saji revisi besar: theme per user, notifications, akun demo Chef Arnold.
-- Idempoten: aman dijalankan ulang. Jalankan SETELAH demo-seed.sql & demo-seed-2.sql.
create extension if not exists pgcrypto with schema extensions;

-- 1) Tema tersimpan per user
alter table public.profiles
  add column if not exists theme_preference text not null default 'dark'
  check (theme_preference in ('dark','light'));

-- 2) Tabel notifications + RLS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('like','comment','follow','bookmark')),
  title text not null,
  body text,
  recipe_id uuid references public.recipes(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
grant select, update on public.notifications to authenticated;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Insert notifikasi hanya lewat SQL/service (seed), bukan dari client.

-- 3) Akun Chef Arnold (demo presentasi)
do $$
declare chef_id uuid;
begin
  if not exists (select 1 from auth.users where email = 'chef.arnold@saji.demo') then
    chef_id := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
      raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',chef_id,'authenticated','authenticated',
      'chef.arnold@saji.demo',extensions.crypt('SajiDemo123',extensions.gen_salt('bf')),now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name','Chef Arnold','username','chefarnold'),
      now() - interval '180 days',now(),'','','','');
    insert into auth.identities (id,user_id,identity_data,provider,provider_id,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),chef_id,jsonb_build_object('sub',chef_id::text,'email','chef.arnold@saji.demo'),
      'email','chef.arnold@saji.demo',now(),now(),now()) on conflict do nothing;
  end if;
end $$;

update public.profiles p
set full_name = 'Chef Arnold', username = 'chefarnold',
    bio = 'Chef papan atas. Masakan Nusantara dengan teknik modern, dari dapur profesional ke dapur rumahmu.',
    avatar_url = 'https://i.pravatar.cc/300?img=12',
    theme_preference = 'light'
from auth.users u
where p.id = u.id and u.email = 'chef.arnold@saji.demo';

-- 4) 12 resep Chef Arnold, beragam kategori, tanggal lama agar masuk Recommended/Popular
insert into public.recipes (user_id,category_id,title,description,image_url,prep_time_minutes,cook_time_minutes,servings,difficulty,created_at)
select chef.id, category.id, r.title, r.description, r.image_url, r.prep, r.cook, r.servings, r.difficulty,
       now() - (r.days_ago || ' days')::interval
from (values
  ('Makanan Utama','Rendang Sapi Chef Arnold','Rendang dimasak 4 jam sampai bumbu mengering dan daging empuk sempurna.','https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=80',40,240,6,'hard',60),
  ('Makanan Utama','Ayam Betutu Gilimanuk','Ayam utuh berbumbu base genep, dibungkus daun pisang dan dipanggang perlahan.','https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=900&q=80',45,120,4,'hard',55),
  ('Lauk Pauk','Ikan Bakar Jimbaran','Ikan bakar bumbu oles khas Jimbaran dengan sambal matah dan plecing.','https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80',30,35,4,'medium',50),
  ('Lauk Pauk','Sate Lilit Bali','Sate lilit ikan tenggiri dengan kelapa parut dan serai.','https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',35,15,6,'medium',48),
  ('Sarapan','Bubur Ayam Istimewa','Bubur ayam dengan kuah kuning, telur pindang, dan kerupuk udang.','https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80',20,45,3,'medium',45),
  ('Sayuran','Lawar Kacang Panjang','Lawar segar dengan kelapa sangrai dan sambal embe.','https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',25,15,4,'medium',42),
  ('Mie dan Pasta','Mie Goreng Aceh','Mie goreng Aceh pedas berempah dengan udang dan emping.','https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=900&q=80',20,15,3,'medium',40),
  ('Mie dan Pasta','Pasta Rendang Fusion','Fettuccine saus rendang creamy, fusion Nusantara-Italia.','https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80',15,25,2,'medium',38),
  ('Camilan','Risoles Ragout Ayam','Risoles renyah isi ragout ayam creamy ala hotel.','https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=80',40,15,8,'medium',35),
  ('Dessert','Klepon Cake Pandan','Cake pandan lembut dengan gula merah lumer dan kelapa.','https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=80',30,40,8,'hard',32),
  ('Dessert','Es Cendol Durian','Cendol pandan dengan santan, gula aren, dan durian montong.','https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=900&q=80',25,20,4,'medium',30),
  ('Minuman','Kopi Tubruk Rempah','Kopi tubruk dengan kayu manis, cengkeh, dan gula aren.','https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80',5,8,2,'easy',28)
) as r(category_name,title,description,image_url,prep,cook,servings,difficulty,days_ago)
join auth.users cu on cu.email = 'chef.arnold@saji.demo'
join public.profiles chef on chef.id = cu.id
join public.categories category on category.name = r.category_name
where not exists (select 1 from public.recipes e where e.title = r.title);

-- Bahan & langkah dasar untuk resep Chef Arnold yang belum punya
insert into public.recipe_ingredients (recipe_id,name,amount,unit,sort_order)
select r.id,item.name,item.amount,item.unit,item.sort_order
from public.recipes r
join auth.users u on u.id = r.user_id and u.email = 'chef.arnold@saji.demo'
cross join (values ('Bahan utama pilihan',500,'g',1),('Bumbu halus',5,'tbsp',2),('Santan kental',200,'ml',3),('Garam dan gula',1,'tsp',4)) as item(name,amount,unit,sort_order)
where not exists (select 1 from public.recipe_ingredients e where e.recipe_id=r.id and e.name=item.name);

insert into public.recipe_steps (recipe_id,step_number,instruction)
select r.id,s.step_number,s.instruction
from public.recipes r
join auth.users u on u.id = r.user_id and u.email = 'chef.arnold@saji.demo'
cross join (values (1,'Siapkan bahan terbaik dan panaskan wajan dengan api sedang.'),(2,'Tumis bumbu sampai harum dan matang, masukkan bahan utama.'),(3,'Masak perlahan, koreksi rasa, sajikan dengan plating rapi.')) as s(step_number,instruction)
on conflict (recipe_id,step_number) do nothing;

-- 5) Likes sangat banyak: target 550-640 per resep Chef Arnold
with chef_recipes as (
  select r.id, r.user_id, row_number() over (order by r.created_at) as rn
  from public.recipes r join auth.users u on u.id=r.user_id and u.email='chef.arnold@saji.demo'
), targets as (select id,user_id, 640-((rn-1)*8) as target from chef_recipes)
insert into public.recipe_likes (user_id,recipe_id,created_at)
select liker.id,t.id,now() - ((abs(hashtext(liker.id::text||t.id::text))%60)||' days')::interval
from targets t
cross join lateral (
  select p.id from public.profiles p join auth.users u on u.id=p.id
  where u.email like 'demo%@saji.demo' and p.id<>t.user_id
  order by abs(hashtext(p.id::text||t.id::text)) limit t.target
) liker
on conflict do nothing;

-- Bookmark & komentar ramai untuk resep Chef Arnold
insert into public.recipe_bookmarks (user_id,recipe_id,created_at)
select p.id,r.id,now() - ((abs(hashtext(r.id::text||p.id::text))%60)||' days')::interval
from public.profiles p join auth.users u on u.id=p.id and u.email like 'demo%@saji.demo'
cross join public.recipes r
join auth.users cu on cu.id=r.user_id and cu.email='chef.arnold@saji.demo'
where p.id<>r.user_id and abs(hashtext(r.id::text||p.id::text))%100<45
on conflict do nothing;

insert into public.recipe_comments (recipe_id,user_id,content,created_at)
select r.id,p.id,ct.text,now() - ((abs(hashtext(p.id::text||r.id::text))%120)||' hours')::interval
from public.recipes r
join auth.users cu on cu.id=r.user_id and cu.email='chef.arnold@saji.demo'
join public.profiles p on p.id<>r.user_id
join auth.users u on u.id=p.id and u.email like 'demo%@saji.demo'
cross join lateral (select (array['Chef, ini level restoran! Sudah recook dan keluarga ketagihan.','Tekniknya detail banget, terima kasih Chef Arnold!','Rasanya persis seperti di restoran bintang lima.','Izin recook ya Chef, plating-nya menginspirasi.','Bumbunya nendang, ini resep terbaik di Saji!','Sudah tiga kali masak ini, tidak pernah gagal.'])[1+(abs(hashtext(p.id::text||r.title))%6)] as text) ct
where abs(hashtext(p.username||r.id::text))%100<18
and not exists (select 1 from public.recipe_comments e where e.recipe_id=r.id and e.user_id=p.id and e.content=ct.text);

-- 6) 80+ notifikasi untuk Chef Arnold dari user demo
insert into public.notifications (user_id,actor_id,type,title,body,recipe_id,is_read,created_at)
select chef.id, actor.id, n.type,
  coalesce(actor.full_name,actor.username,'Chef') || ' ' || n.action || ' "' || r.title || '"',
  n.body, r.id,
  (abs(hashtext(actor.id::text||r.id::text))%100<35),
  now() - ((abs(hashtext(r.id::text||actor.id::text))%168)||' hours')::interval
from public.recipes r
join auth.users cu on cu.id=r.user_id and cu.email='chef.arnold@saji.demo'
join public.profiles chef on chef.id=cu.id
join public.profiles actor on actor.id<>chef.id
join auth.users au on au.id=actor.id and au.email like 'demo%@saji.demo'
cross join lateral (select
  (array['like','comment','bookmark'])[1+(abs(hashtext(actor.id::text||r.title))%3)] as type,
  (array['menyukai resepmu','mengomentari resepmu','menyimpan resepmu'])[1+(abs(hashtext(actor.id::text||r.title))%3)] as action,
  (array['Resepmu sedang naik daun di Saji.','Komentar baru menunggumu.','Banyak yang menyimpan resep ini untuk dimasak nanti.'])[1+(abs(hashtext(actor.id::text||r.title))%3)] as body
) n
where abs(hashtext(actor.username||r.id::text||'notif'))%100<12
and not exists (select 1 from public.notifications e where e.user_id=chef.id and e.actor_id=actor.id and e.recipe_id=r.id and e.type=n.type);

-- Notifikasi follow-style tambahan
insert into public.notifications (user_id,actor_id,type,title,body,is_read,created_at)
select chef.id, actor.id, 'follow',
  coalesce(actor.full_name,actor.username,'Chef') || ' mulai mengikutimu',
  'Pengikut barumu menunggu resep berikutnya, Chef.',
  (abs(hashtext(actor.id::text||'follow'))%100<30),
  now() - ((abs(hashtext(actor.id::text||'follow'))%240)||' hours')::interval
from public.profiles chef
join auth.users cu on cu.id=chef.id and cu.email='chef.arnold@saji.demo'
join public.profiles actor on actor.id<>chef.id
join auth.users au on au.id=actor.id and au.email like 'demo%@saji.demo'
where abs(hashtext(actor.username||'follow'))%100<8
and not exists (select 1 from public.notifications e where e.user_id=chef.id and e.actor_id=actor.id and e.type='follow');

-- 7) Cek hasil
select p.full_name, p.username, p.theme_preference,
  (select count(*) from public.recipes r where r.user_id=p.id) as resep,
  (select count(*) from public.recipe_likes l join public.recipes r on r.id=l.recipe_id where r.user_id=p.id) as total_likes,
  (select count(*) from public.notifications n where n.user_id=p.id) as notifikasi,
  (select count(*) from public.notifications n where n.user_id=p.id and not n.is_read) as belum_dibaca
from public.profiles p join auth.users u on u.id=p.id
where u.email='chef.arnold@saji.demo';

select r.title, count(l.user_id) as likes
from public.recipes r
join auth.users u on u.id=r.user_id and u.email='chef.arnold@saji.demo'
left join public.recipe_likes l on l.recipe_id=r.id
group by r.title order by likes desc;