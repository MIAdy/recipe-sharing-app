## Identitas

- Nama aplikasi: **Saji**
- Mata kuliah: Mobile Programming
- Dosen pengampu: Pak Sata Lesmana
- Mahasiswa: Andika Dwiyansyah (NIM 240444020003)
- Kelas: MI-24, Politeknik LP3I Jakarta

## Akun Demo
Andika Dwiyansyah
- Email: `andikadwiyansyah@gmail.com`
- Password: `12345678`

Chef Arnold
- Email: `chef.arnold@saji.demo`
- Password: `SajiDemo123`

Akun ini adalah akun demo buatan data seed, bukan akun pribadi.

# Saji — Recipe Sharing App

Aplikasi berbagi resep berbasis **React Native (Expo) + TypeScript** dengan backend **Supabase** (Auth, PostgreSQL, Row Level Security, dan Storage).

Pengguna dapat menjelajahi resep sebagai guest, atau membuat akun untuk mempublikasikan resep, memberi like, menyimpan favorit, berkomentar, mengikuti chef lain, dan memasak dengan Cooking Mode.

## Fitur Utama

- Landing page dengan pilihan Explore Recipes (guest), Log-in, dan Register
- Login & Register dengan Supabase Auth
- Home / Recipe Feed dengan kategori, Recommended (resep lama dengan likes tertinggi), Popular, dan Latest Recipes
- Search Recipe dengan filter kategori, waktu masak, dan tingkat kesulitan
- Recipe Detail: foto, pembuat, waktu, porsi, bahan, dan langkah memasak
- Create Recipe dengan unggah foto ke Supabase Storage
- Manage Ingredients & Steps
- Edit Recipe (termasuk ganti foto, bahan, langkah, dan hapus resep)
- My Favorites / Bookmarks
- Comments (khusus pengguna yang sudah login; komentar sendiri bisa diedit dan dihapus)
- User Profile dan Edit Profile
- Settings: ganti password, notifikasi, satuan pengukuran, tema, dan log out
- Mode guest: dapat melihat Home, Search, dan Recipe Detail; like, favorit, komentar, membuat resep, profil, dan settings meminta login

## Fitur Tambahan

- **Notifikasi otomatis** — like, bookmark, komentar, follow, dan rating dari pengguna lain otomatis membuat notifikasi melalui trigger database, lengkap dengan badge jumlah belum dibaca
- **Profil publik & Follow** — ketuk nama pembuat resep untuk melihat profilnya, statistik, daftar resep, dan mengikutinya
- **Cooking Mode** — langkah memasak satu per satu dengan progress bar, tanda selesai, daftar bahan, dan timer otomatis dari waktu yang tertulis di langkah
- **Pengatur porsi & Shopping List** — takaran bahan berubah proporsional mengikuti porsi, dapat dimasukkan ke daftar belanja, dan satuan mengikuti pengaturan Metric/Imperial
- **Rating & Share** — rating bintang 1–5 dengan rata-rata per resep, dan tombol share bawaan perangkat
- **Tema terang/gelap per pengguna** — pilihan tema tersimpan di profil masing-masing akun dengan transisi fade
- Splash screen animasi, skeleton loading, dan transisi fade-in bertahap di setiap halaman

## Teknologi

- Expo + React Native + TypeScript
- React Navigation (native stack + bottom tabs)
- Supabase Auth, PostgreSQL, Row Level Security, Storage, dan database trigger
- AsyncStorage untuk persistensi sesi dan preferensi

## Cara Menjalankan

1. Install dependency:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi dengan URL dan publishable key project Supabase kamu:

   ```env
   EXPO_PUBLIC_SUPABASE_URL=
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   ```

   File `.env` tidak boleh ikut terunggah ke GitHub.

3. Jalankan aplikasi:

   ```bash
   npx expo start
   ```

   Pindai QR code dengan Expo Go, atau jalankan di emulator.

## Database Supabase

Skema database tersedia di `supabase/schema.sql`. Tabel yang digunakan:

- `profiles`
- `categories`
- `recipes`
- `recipe_ingredients`
- `recipe_steps`
- `recipe_likes`
- `recipe_bookmarks`
- `recipe_comments`
- `notifications`
- `user_follows`
- `recipe_ratings`
- `shopping_list_items`

Foto resep disimpan di bucket Supabase Storage bernama `recipe-images`.

File SQL lain di folder `supabase/`:

- `seed.sql` — data awal kategori dan resep contoh
- `demo-seed.sql` dan `demo-seed-2.sql` — **data demo** (akun, resep, like, bookmark, dan komentar contoh) untuk keperluan presentasi, bukan pengguna asli
- `chef-arnold.sql` — akun demo chef dengan statistik besar, tema per pengguna, dan tabel notifikasi
- `extra-features.sql` — tabel follow, rating, shopping list, dan trigger notifikasi otomatis

## Struktur Project

```text
src/
  components/    Komponen UI yang dipakai berulang
  context/       AuthContext dan ThemeContext
  navigation/    RootNavigator dan MainTabs
  screens/       Halaman-halaman aplikasi
  services/      Query dan mutasi Supabase
  theme/         Warna dan font
  types/         Tipe data
lib/
  supabase.ts    Konfigurasi Supabase client
supabase/
  schema.sql         Skema database, RLS, dan policy
  seed.sql           Data awal
  demo-seed.sql      Data demo presentasi
  demo-seed-2.sql    Data demo lanjutan
  chef-arnold.sql    Akun demo chef dan notifikasi
  extra-features.sql Follow, rating, shopping list, trigger notifikasi
```
