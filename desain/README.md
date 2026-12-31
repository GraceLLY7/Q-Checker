# Desain Q-Checker

## File Figma

Acuan utama tim: https://www.figma.com/design/zQ2TbJOFlZ2UbGO99yBaBv

- **Acuan**: fondasi, komponen, ikon, gambar dan logo, serta pustaka komponen asli.
- **Layar mahasiswa** dan **Layar dosen**: semua layar, memakai instance dari pustaka komponen.
- **UI Superadmin**: bingkai `30-dashboard-superadmin` sampai `35-kelola-dosen-superadmin` berada di halaman **Acuan**, di bawah semua aset acuan. Salinan lokalnya tersedia di `Q-Checker-UI-UX.fig`.

Ubah komponen di bingkai `Pustaka komponen` dan `Pustaka ikon`; semua layar ikut berubah.
Folder ini hanya cadangan. Perubahan di Figma tidak kembali ke sini.

## Isi

| Papan | Halaman | Peran |
|---|---|---|
| 00-03 | Fondasi, Komponen, Ikon, Gambar dan logo | Acuan |
| 10 | Masuk | Semua |
| 10a–10b | Daftar mahasiswa dan daftar dosen | Semua |
| 11-15 | Dashboard, Soal, Riwayat, Scoreboard | Mahasiswa |
| 20-26 | Dashboard, Kelas, Tugas (pilih kelas, satu kelas, form), Editor soal, Dataset, Rekap, Detail kiriman | Dosen |
| 30-35 | Dashboard, Persetujuan dosen, Kelas & mahasiswa, Detail kelas, Audit soal, Kelola dosen | Superadmin |

## Aturan untuk semua halaman

- Pakai warna dari `tokens.css`, jangan menulis kode warna langsung.
- Pakai ikon dari `lucide-react` dengan nama yang sama seperti di papan Ikon.
- Status selalu tampil dengan ikon, warna, dan teks.
- JetBrains Mono hanya untuk SQL dan isi tabel database.
- Untuk mahasiswa, penggaris skor hanya tampil pada umpan balik tingkat 2 dan 3. Pada tingkat 0 dan 1, rinciannya membocorkan letak kesalahan.
- Nama orang, NIM, dan email di desain adalah data fiktif.

## Mengubah desain

## Mengimpor halaman pendaftaran

- Seret `halaman/10a-daftar-mahasiswa.svg` dan `halaman/10b-daftar-dosen.svg` ke kanvas Figma untuk impor cepat.
- Untuk teks dan bentuk yang dapat diedit sebagai layer terpisah, buka Figma desktop, buat file Design, lalu pilih Plugins > Development > Import plugin from manifest. Pilih `figma/manifest.json`, kemudian jalankan Q-Checker Pendaftaran.
- Setelah kedua frame muncul, pilih File > Save local copy untuk menyimpan sebagai `.fig`.

Paket ZIP tersedia di folder `figma`. Plugin dibuat dari `bangun.mjs` dan `plugin.txt`. Jalankan `node desain/figma/bangun.mjs` setelah mengubah sumbernya. Plugin memakai Schibsted Grotesk jika tersedia dan Inter sebagai cadangan.

Ubah di Figma. Kalau warna berubah di sana, samakan juga `tokens.css`.
