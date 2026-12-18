-- Saji demo seed 2: natural authors, 5+ recipes per category, 500+ likes
create extension if not exists pgcrypto with schema extensions;

-- 1) Tambah user demo sampai demo650
do $$
declare
  first_names text[] := array['Maya','Dina','Salsa','Raka','Bima','Nadia','Putri','Rizky','Alya','Fajar','Intan','Galih','Sinta','Dimas','Rani','Yoga','Tania','Bagas','Laras','Ilham'];
  last_names text[] := array['Putri','Ayu','Nur','Pratama','Saputra','Rahma','Lestari','Hidayat','Maharani','Nugroho','Permata','Ramadhan','Anggraini','Kurniawan','Safitri','Prabowo','Utami','Firmansyah','Wulandari','Hakim'];
  bios text[] := array['Home cook yang suka masakan rumahan.','Suka mencoba resep Nusantara.','Pecinta dessert dan kopi.','Masak cepat untuk hari sibuk.','Belajar baking setiap akhir pekan.','Suka makanan pedas dan gurih.'];
  i integer; demo_email text; demo_name text; demo_username text; new_user_id uuid;
begin
  for i in 121..650 loop
    demo_email := 'demo' || i || '@saji.demo';
    demo_name := first_names[1 + ((i - 1) % 20)] || ' ' || last_names[1 + ((i * 7 - 1) % 20)];
    demo_username := lower(first_names[1 + ((i - 1) % 20)]) || 'cooks' || i;
    if not exists (select 1 from auth.users where email = demo_email) then
      new_user_id := gen_random_uuid();
      insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',new_user_id,'authenticated','authenticated',demo_email,extensions.crypt('SajiDemo123',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}'::jsonb,jsonb_build_object('full_name',demo_name,'username',demo_username),now() - ((i % 90) || ' days')::interval,now(),'','','','');
      insert into auth.identities (id,user_id,identity_data,provider,provider_id,last_sign_in_at,created_at,updated_at)
      values (gen_random_uuid(),new_user_id,jsonb_build_object('sub',new_user_id::text,'email',demo_email),'email',demo_email,now(),now(),now())
      on conflict do nothing;
    end if;
  end loop;

  update public.profiles p
  set bio = coalesce(nullif(p.bio,''), bios[1 + (abs(hashtext(p.username)) % 6)]),
      avatar_url = case when abs(hashtext(p.username || 'avatar')) % 100 < 82
        then 'https://i.pravatar.cc/300?img=' || (1 + (abs(hashtext(p.username)) % 70))::text
        else p.avatar_url end
  from auth.users u
  where p.id = u.id and u.email like 'demo%@saji.demo';
end $$;

-- 2) Sisakan maksimal 2 resep atas nama Ady, sisanya pindah ke user demo berbeda
with ady as (
  select id from public.profiles where lower(coalesce(full_name,'')) = 'ady' order by created_at limit 1
), ady_recipes as (
  select r.id, row_number() over (order by r.created_at) as rn
  from public.recipes r join ady on ady.id = r.user_id
), demo_authors as (
  select p.id, row_number() over (order by p.created_at) as rn
  from public.profiles p join auth.users u on u.id = p.id
  where u.email like 'demo%@saji.demo'
)
update public.recipes r
set user_id = d.id
from ady_recipes a
join demo_authors d on d.rn = a.rn
where r.id = a.id and a.rn > 2;

-- 3) Tambah resep: minimal 5 per kategori, penulis berbeda-beda
insert into public.recipes (user_id,category_id,title,description,image_url,prep_time_minutes,cook_time_minutes,servings,difficulty,created_at)
select author.id, category.id, recipe.title, recipe.description, recipe.image_url, recipe.prep, recipe.cook, recipe.servings, recipe.difficulty, now() - (recipe.days_ago || ' days')::interval
from (values
  (21,'Sarapan','Bubur Ayam Jakarta','Bubur lembut dengan ayam suwir, cakwe, dan bawang goreng.','https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80',15,35,2,'easy',2),
  (22,'Sarapan','Omelette Keju Jamur','Omelette fluffy isi jamur dan keju leleh.','https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=900&q=80',8,10,1,'easy',3),
  (23,'Sarapan','Nasi Uduk Komplit','Nasi uduk gurih dengan telur, tempe orek, dan sambal.','https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',20,30,3,'medium',4),
  (24,'Sarapan','Smoothie Bowl Berry','Smoothie bowl segar dengan granola dan buah beri.','https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=900&q=80',10,0,1,'easy',1),
  (25,'Sarapan','Roti Bakar Cokelat Keju','Roti bakar renyah dengan cokelat dan keju.','https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=900&q=80',5,8,2,'easy',5),
  (26,'Makanan Utama','Ayam Bakar Madu','Ayam bakar manis gurih dengan olesan madu.','https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=900&q=80',25,35,4,'medium',2),
  (27,'Makanan Utama','Soto Ayam Lamongan','Soto ayam bening dengan koya dan sambal.','https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80',25,45,4,'medium',6),
  (28,'Makanan Utama','Nasi Campur Bali','Nasi campur dengan ayam betutu dan lawar.','https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80',35,60,4,'hard',7),
  (29,'Makanan Utama','Beef Teriyaki Bowl','Daging sapi saus teriyaki di atas nasi hangat.','https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',15,20,2,'easy',3),
  (30,'Makanan Utama','Iga Bakar Sambal Ijo','Iga empuk dibakar dengan sambal ijo segar.','https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80',30,90,4,'hard',8),
  (31,'Lauk Pauk','Tempe Orek Kecap','Tempe orek manis gurih dan renyah.','https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=900&q=80',10,15,3,'easy',2),
  (32,'Lauk Pauk','Telur Balado','Telur rebus goreng dengan sambal balado.','https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=80',10,20,4,'easy',4),
  (33,'Lauk Pauk','Perkedel Kentang','Perkedel kentang lembut dan gurih.','https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',20,15,4,'easy',5),
  (34,'Lauk Pauk','Udang Saus Padang','Udang segar dengan saus Padang pedas manis.','https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=900&q=80',15,15,3,'medium',3),
  (35,'Lauk Pauk','Ayam Rica-Rica','Ayam pedas khas Manado dengan kemangi.','https://images.unsplash.com/photo-1594221708779-94832f4320d1?auto=format&fit=crop&w=900&q=80',20,30,4,'medium',6),
  (36,'Sayuran','Tumis Kangkung Terasi','Kangkung tumis cepat dengan terasi dan cabai.','https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',10,8,3,'easy',1),
  (37,'Sayuran','Sayur Asem Jakarta','Sayur asem segar dengan jagung dan melinjo.','https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80',20,30,4,'easy',4),
  (38,'Sayuran','Capcay Kuah','Capcay sayuran dengan kuah gurih ringan.','https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',15,15,3,'easy',2),
  (39,'Sayuran','Pecel Sayur Madiun','Sayuran rebus dengan sambal kacang pecel.','https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',20,15,3,'easy',5),
  (40,'Sayuran','Broccoli Garlic Butter','Brokoli tumis mentega bawang putih.','https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=900&q=80',8,8,2,'easy',3),
  (41,'Mie dan Pasta','Mie Goreng Jawa','Mie goreng smoky dengan telur dan ayam.','https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=900&q=80',15,15,2,'easy',2),
  (42,'Mie dan Pasta','Creamy Mushroom Pasta','Pasta saus krim jamur dan parmesan.','https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80',10,18,2,'easy',3),
  (43,'Mie dan Pasta','Mie Ayam Jamur','Mie ayam dengan topping jamur kecap.','https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=900&q=80',25,35,3,'medium',6),
  (44,'Mie dan Pasta','Spaghetti Bolognese','Spaghetti saus daging tomat klasik.','https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=80',15,35,3,'medium',4),
  (45,'Mie dan Pasta','Kwetiau Goreng Seafood','Kwetiau goreng dengan udang dan cumi.','https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=900&q=80',15,12,2,'medium',5),
  (46,'Camilan','Cireng Bumbu Rujak','Cireng kenyal renyah dengan bumbu rujak.','https://images.unsplash.com/photo-1604909052743-94e838986d24?auto=format&fit=crop&w=900&q=80',15,10,4,'easy',2),
  (47,'Camilan','Risoles Mayo','Risoles isi telur dan mayo creamy.','https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=80',30,15,6,'medium',7),
  (48,'Camilan','Singkong Keju Susu','Singkong goreng merekah dengan keju susu.','https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=900&q=80',15,20,4,'easy',3),
  (49,'Camilan','Dimsum Ayam Udang','Dimsum lembut isi ayam dan udang.','https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=80',35,20,4,'medium',8),
  (50,'Camilan','Tahu Crispy Cabai Garam','Tahu renyah tabur cabai garam.','https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',10,12,3,'easy',1),
  (51,'Dessert','Puding Cokelat Vla','Puding cokelat lembut dengan vla vanila.','https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=80',15,10,6,'easy',2),
  (52,'Dessert','Cheesecake Stroberi','Cheesecake creamy dengan saus stroberi.','https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=900&q=80',30,50,8,'hard',9),
  (53,'Dessert','Es Campur Segar','Es campur warna-warni dengan sirup dan susu.','https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=900&q=80',15,0,4,'easy',1),
  (54,'Dessert','Brownies Fudgy','Brownies cokelat padat dan lumer.','https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80',15,30,8,'medium',4),
  (55,'Dessert','Klepon Gula Merah','Klepon pandan isi gula merah lumer.','https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=80',25,15,6,'medium',5),
  (56,'Minuman','Es Teh Lemon Mint','Es teh segar dengan lemon dan mint.','https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80',8,5,2,'easy',1),
  (57,'Minuman','Jus Alpukat Cokelat','Jus alpukat creamy dengan saus cokelat.','https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?auto=format&fit=crop&w=900&q=80',8,0,2,'easy',2),
  (58,'Minuman','Wedang Jahe Susu','Wedang jahe hangat dengan susu.','https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=900&q=80',5,10,2,'easy',3),
  (59,'Minuman','Strawberry Milkshake','Milkshake stroberi creamy dan segar.','https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80',8,0,2,'easy',2),
  (60,'Minuman','Es Kelapa Muda Jeruk','Es kelapa muda dengan perasan jeruk segar.','https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80',10,0,3,'easy',4)
) as recipe(author_num,category_name,title,description,image_url,prep,cook,servings,difficulty,days_ago)
join auth.users au on au.email = 'demo' || recipe.author_num || '@saji.demo'
join public.profiles author on author.id = au.id
join public.categories category on category.name = recipe.category_name
where not exists (select 1 from public.recipes existing where existing.title = recipe.title);

-- 4) Bahan dan langkah untuk resep yang belum punya
insert into public.recipe_ingredients (recipe_id,name,amount,unit,sort_order)
select r.id,item.name,item.amount,item.unit,item.sort_order
from public.recipes r
cross join (values ('Bahan utama',500,'g',1),('Bawang putih',3,'pcs',2),('Garam',1,'tsp',3),('Minyak masak',2,'tbsp',4)) as item(name,amount,unit,sort_order)
where not exists (select 1 from public.recipe_ingredients e where e.recipe_id=r.id and e.name=item.name);

insert into public.recipe_steps (recipe_id,step_number,instruction)
select r.id,step.step_number,step.instruction
from public.recipes r
cross join (values (1,'Siapkan semua bahan dan peralatan masak.'),(2,'Olah bahan utama sesuai resep hingga matang dan harum.'),(3,'Bumbui, koreksi rasa, lalu sajikan.')) as step(step_number,instruction)
on conflict (recipe_id,step_number) do nothing;

-- 5) Likes natural: resep terpopuler 500+, menurun bertahap
with ranked as (
  select r.id,r.user_id,row_number() over (order by abs(hashtext(r.title))) as rn from public.recipes r
), targets as (
  select id,user_id,greatest(45,620-((rn-1)*16)) as target from ranked
)
insert into public.recipe_likes (user_id,recipe_id,created_at)
select liker.id,t.id,now() - ((abs(hashtext(liker.id::text||t.id::text))%45)||' days')::interval
from targets t
cross join lateral (
  select p.id from public.profiles p join auth.users u on u.id=p.id
  where u.email like 'demo%@saji.demo' and p.id<>t.user_id
  order by abs(hashtext(p.id::text||t.id::text)) limit t.target
) liker
on conflict do nothing;

-- 6) Bookmark dan komentar tambahan agar ramai
insert into public.recipe_bookmarks (user_id,recipe_id,created_at)
select p.id,r.id,now() - ((abs(hashtext(r.id::text||p.id::text))%45)||' days')::interval
from public.profiles p join auth.users u on u.id=p.id and u.email like 'demo%@saji.demo'
cross join public.recipes r
where p.id<>r.user_id and abs(hashtext(r.id::text||p.id::text))%100<28
on conflict do nothing;

insert into public.recipe_comments (recipe_id,user_id,content,created_at)
select r.id,p.id,comment_text.text,now() - ((abs(hashtext(p.id::text||r.id::text))%96)||' hours')::interval
from public.recipes r
join public.profiles p on p.id<>r.user_id
join auth.users u on u.id=p.id and u.email like 'demo%@saji.demo'
cross join lateral (select (array['Kelihatannya enak banget, wajib coba minggu ini!','Sudah aku recook, rasanya pas dan bumbunya meresap.','Tipsnya membantu banget, hasilnya jadi lebih gurih.','Kalau ditambah cabai rawit pasti makin mantap.','Foto resepnya bikin lapar, terima kasih sudah berbagi!','Teksturnya kelihatan lembut sekali.','Aku simpan dulu, mau masak untuk keluarga besok.','Perpaduan bumbunya menarik, izin recook ya.'])[1+(abs(hashtext(p.id::text||r.title))%8)] as text) comment_text
where abs(hashtext(p.username||r.id::text))%100<10
and not exists (select 1 from public.recipe_comments e where e.recipe_id=r.id and e.user_id=p.id and e.content=comment_text.text);

-- 7) Cek hasil
select c.name as kategori,count(r.id) as jumlah_resep
from public.categories c left join public.recipes r on r.category_id=c.id
group by c.name order by c.name;

select r.title,p.full_name as pembuat,count(l.user_id) as likes
from public.recipes r join public.profiles p on p.id=r.user_id
left join public.recipe_likes l on l.recipe_id=r.id
group by r.title,p.full_name order by likes desc limit 10;