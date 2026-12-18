insert into public.recipes
  (user_id, category_id, title, description, image_url, prep_time_minutes, cook_time_minutes, servings, difficulty)
values
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Makanan Utama'),
   'Nasi Goreng Kampung',
   'Nasi goreng rumahan dengan telur mata sapi, sambal, dan kerupuk.',
   'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=900&q=80',
   10, 15, 2, 'easy'),
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Mie dan Pasta'),
   'Creamy Garlic Pasta',
   'Pasta saus krim bawang putih yang lembut dan gurih.',
   'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80',
   10, 20, 2, 'easy'),
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Dessert'),
   'Berry Pancakes',
   'Pancake lembut dengan topping buah beri dan madu.',
   'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=900&q=80',
   15, 15, 4, 'easy'),
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Lauk Pauk'),
   'Chicken Satay',
   'Sate ayam bakar dengan saus kacang kental.',
   'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
   30, 20, 4, 'medium'),
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Sayuran'),
   'Fresh Garden Salad',
   'Salad sayuran segar dengan dressing lemon ringan.',
   'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
   15, 0, 2, 'easy'),
  ((select id from public.profiles order by created_at limit 1),
   (select id from public.categories where name = 'Minuman'),
   'Matcha Latte',
   'Matcha latte creamy yang menenangkan.',
   'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=900&q=80',
   5, 5, 1, 'easy');

   insert into public.recipe_ingredients (recipe_id, name, amount, unit, sort_order)
select r.id, v.name, v.amount, v.unit, v.sort_order
from public.recipes r
join (values
  ('Nasi Goreng Kampung', 'Nasi putih dingin', 2, 'piring', 1),
  ('Nasi Goreng Kampung', 'Telur', 2, 'butir', 2),
  ('Nasi Goreng Kampung', 'Bawang merah', 5, 'siung', 3),
  ('Nasi Goreng Kampung', 'Kecap manis', 3, 'sdm', 4),
  ('Nasi Goreng Kampung', 'Cabai rawit', 5, 'buah', 5),
  ('Creamy Garlic Pasta', 'Pasta penne', 200, 'gram', 1),
  ('Creamy Garlic Pasta', 'Bawang putih', 4, 'siung', 2),
  ('Creamy Garlic Pasta', 'Krim masak', 200, 'ml', 3),
  ('Creamy Garlic Pasta', 'Keju parmesan', 50, 'gram', 4),
  ('Berry Pancakes', 'Tepung terigu', 200, 'gram', 1),
  ('Berry Pancakes', 'Susu cair', 250, 'ml', 2),
  ('Berry Pancakes', 'Telur', 1, 'butir', 3),
  ('Berry Pancakes', 'Buah beri', 100, 'gram', 4),
  ('Chicken Satay', 'Dada ayam', 500, 'gram', 1),
  ('Chicken Satay', 'Kacang tanah', 200, 'gram', 2),
  ('Chicken Satay', 'Kecap manis', 4, 'sdm', 3),
  ('Chicken Satay', 'Bawang putih', 3, 'siung', 4),
  ('Fresh Garden Salad', 'Selada', 1, 'ikat', 1),
  ('Fresh Garden Salad', 'Tomat ceri', 10, 'buah', 2),
  ('Fresh Garden Salad', 'Mentimun', 1, 'buah', 3),
  ('Fresh Garden Salad', 'Air lemon', 2, 'sdm', 4),
  ('Matcha Latte', 'Bubuk matcha', 2, 'sdt', 1),
  ('Matcha Latte', 'Susu cair', 200, 'ml', 2),
  ('Matcha Latte', 'Madu', 1, 'sdm', 3),
  ('Matcha Latte', 'Es batu', 1, 'gelas', 4)
) as v(title, name, amount, unit, sort_order) on r.title = v.title
where not exists (
  select 1 from public.recipe_ingredients i
  where i.recipe_id = r.id and i.name = v.name
);

insert into public.recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number, v.instruction
from public.recipes r
join (values
  ('Nasi Goreng Kampung', 1, 'Haluskan bawang merah, bawang putih, dan cabai rawit.'),
  ('Nasi Goreng Kampung', 2, 'Tumis bumbu sampai harum, lalu masukkan telur dan orak-arik.'),
  ('Nasi Goreng Kampung', 3, 'Masukkan nasi, kecap manis, dan garam. Aduk sampai rata dan berasap.'),
  ('Nasi Goreng Kampung', 4, 'Sajikan dengan telur mata sapi, sambal, dan kerupuk.'),
  ('Creamy Garlic Pasta', 1, 'Rebus pasta sampai al dente, sisihkan air rebusannya.'),
  ('Creamy Garlic Pasta', 2, 'Tumis bawang putih cincang dengan mentega sampai harum.'),
  ('Creamy Garlic Pasta', 3, 'Tuang krim masak dan sedikit air rebusan pasta, aduk sampai mengental.'),
  ('Creamy Garlic Pasta', 4, 'Masukkan pasta dan parmesan, aduk rata lalu sajikan.'),
  ('Berry Pancakes', 1, 'Campur tepung, gula, dan baking powder dalam satu wadah.'),
  ('Berry Pancakes', 2, 'Tuang susu dan telur, aduk sampai adonan halus.'),
  ('Berry Pancakes', 3, 'Tuang adonan ke teflon panas, balik saat muncul gelembung.'),
  ('Berry Pancakes', 4, 'Tumpuk pancake, beri buah beri dan madu di atasnya.'),
  ('Chicken Satay', 1, 'Potong ayam kotak-kotak, marinasi dengan kecap dan bawang putih.'),
  ('Chicken Satay', 2, 'Tusuk ayam dengan tusuk sate, diamkan 30 menit.'),
  ('Chicken Satay', 3, 'Bakar sate sambil diolesi kecap sampai matang dan sedikit gosong di tepi.'),
  ('Chicken Satay', 4, 'Sajikan dengan saus kacang dan irisan bawang merah.'),
  ('Fresh Garden Salad', 1, 'Cuci bersih semua sayuran, lalu potong-potong.'),
  ('Fresh Garden Salad', 2, 'Campur air lemon, minyak zaitun, garam, dan lada untuk dressing.'),
  ('Fresh Garden Salad', 3, 'Tuang dressing ke sayuran, aduk ringan, dan sajikan segera.'),
  ('Matcha Latte', 1, 'Larutkan bubuk matcha dengan sedikit air hangat sampai halus.'),
  ('Matcha Latte', 2, 'Isi gelas dengan es batu, tuang susu dan madu.'),
  ('Matcha Latte', 3, 'Tuang larutan matcha perlahan di atas susu, lalu aduk sebelum diminum.')
) as v(title, step_number, instruction) on r.title = v.title
where not exists (
  select 1 from public.recipe_steps s
  where s.recipe_id = r.id and s.step_number = v.step_number
);

