# Q-Checker

Website latihan SQL. Mahasiswa menulis query, Q-Checker menjalankannya, lalu menilai hasilnya dibanding kunci dosen.
Dibuat dengan React, Vite, dan Supabase.

## Pemasangan pertama

1. **Pasang database.** Di Supabase SQL Editor jalankan berurutan `0001_awal.sql`, `0002_pendaftaran_mandiri.sql`, `0003_pengajuan_dosen.sql`, `0004_perbaikan_nilai.sql`, `0005_superadmin.sql`, dan `0006_kelola_dosen.sql` dari `supabase/migrations`. Jika sudah menjalankan migrasi sebelumnya, jalankan hanya yang belum dijalankan.
2. **Aktifkan pendaftaran.** Di Authentication > Sign In / Providers aktifkan Allow new users to sign up dan Email. Aktifkan konfirmasi email. Atur Site URL ke `http://localhost:5173` dan Redirect URLs ke `http://localhost:5173/masuk` serta `http://localhost:5173/password`. Sesuaikan alamat saat hosting.
3. **Siapkan superadmin.** Buat akun pertama melalui Authentication > Users, lalu jadikan administrator global melalui SQL Editor:

   ```sql
   update public.profiles
   set role = 'superadmin'
   where lower(email) = lower('admin@email.com');
   ```

   Superadmin membuka menu **Persetujuan dosen** untuk menyetujui pengajuan dosen yang emailnya sudah terkonfirmasi, lalu **Kelola dosen** untuk melihat dosen yang sudah memiliki akses, mencabut akses, atau memulihkannya. Untuk bootstrapping atau bila perlu, persetujuan juga masih dapat dilakukan lewat SQL berikut setelah mengganti email:

   ```sql
   update public.profiles p
   set role = 'admin'
   from auth.users u
   where p.id = u.id
     and p.role = 'pending'
     and u.email_confirmed_at is not null
     and lower(u.email) = lower('dosen@email.com');
   ```

   Untuk akun dosen awal, buat melalui Authentication > Users lalu promosikan profilnya melalui SQL Editor setelah memverifikasi identitas.

4. **Perbarui fungsi lama.** Jika `kelola-mahasiswa` pernah di-deploy, deploy ulang dengan isi `supabase/functions/kelola-mahasiswa/index.ts` yang baru atau hapus fungsi lama dari Supabase. Versi lama dapat membuat dan mereset password mahasiswa. Frontend baru memakai RPC langsung.
5. **Isi kunci.** Salin `.env.example` menjadi `.env.local`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_KEY` dengan URL proyek dan kunci *publishable*. Jangan gunakan kunci *secret* atau *service_role* di frontend.
6. **Jalankan.** Perlu Node.js 22.15 atau lebih baru.

   ```
   npm install
   npm run dev
   ```

   Buka http://localhost:5173.

## Urutan pemakaian

Mahasiswa mendaftar melalui `/daftar/mahasiswa` dengan nama, NIM, email, dan password. Setelah konfirmasi email, dosen menambahkan mahasiswa terdaftar ke kelas memakai email. CSV untuk penambahan kelas memerlukan kolom `email`.

Dosen mendaftar melalui `/daftar/dosen`. Akun menunggu persetujuan administrator. Setelah disetujui, masuk kembali untuk membuka halaman dosen.

Dosen mengatur Kelas > Dataset > Tugas > Publikasikan > Rekap nilai.

"Lupa password?" mengirim email melalui Supabase. Untuk kelas sungguhan, pasang SMTP sendiri di Authentication > Emails.

## Isi folder

| Folder | Isi |
|---|---|
| `src/halaman/mahasiswa`, `src/halaman/dosen`, `src/halaman/superadmin` | Satu berkas per halaman |
| `src/komponen.jsx`, `src/gaya.css`, `src/tokens.css` | Komponen, gaya, dan warna bersama |
| `src/supabase.js` | Semua panggilan ke Supabase lewat sini |
| `supabase/migrations` | Tabel, hak akses, dan penilaian. Buat migrasi baru untuk perubahan berikutnya, jangan ubah yang sudah dijalankan |
| `supabase/functions` | Fungsi kompatibilitas penambahan mahasiswa terdaftar |
| `uji` | Tes otomatis dan Supabase tiruan |
| `desain` | Sumber desain SVG dan plugin impor Figma |

## Tes dan mencoba tanpa Supabase

`npm test` menjalankan tes penilaian dan keamanan di PostgreSQL sementara.

Untuk mencoba website dengan data contoh, jalankan dua perintah ini di dua terminal:

```
npm run dev:lokal
npm run dev -- --mode lokal
```

Akun contoh dan password-nya ada di bagian "Data contoh" pada `uji/server-lokal.js`.
Di Windows, taruh proyek di folder dengan alamat pendek. Alamat yang terlalu panjang membuat PostgreSQL sementara gagal menyala.

## Menaruh online

`npm run build` menghasilkan folder `dist`. Isi dua variabel di `.env.local` juga di layanan hosting,
dan arahkan semua alamat ke `index.html` supaya halaman tidak 404 saat dimuat ulang.
