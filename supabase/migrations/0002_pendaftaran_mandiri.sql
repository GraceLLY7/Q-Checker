-- Jalankan setelah 0001_awal.sql. Aman dijalankan ulang.
-- Mahasiswa mendaftar lewat Supabase Auth dengan metadata full_name dan nim.
-- Dosen menambahkan akun student yang sudah ada ke kelas miliknya.
begin;

-- app.buat_profil() tidak didefinisikan di sini. Definisi finalnya ada di
-- 0003_pengajuan_dosen.sql (termasuk pengajuan dosen menjadi pending), sehingga
-- menjalankan ulang 0002 tidak menimpa logika peran dari 0003.

-- Hanya dosen pemilik kelas yang boleh menambahkan mahasiswa.
-- Identitas dicari dari profil, sehingga nama dan NIM tidak ditimpa dosen.
create or replace function public.tambah_mahasiswa_terdaftar(
  p_class uuid,
  p_email text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.profiles%rowtype;
  jumlah bigint;
begin
  perform app.wajib(app.pemilik_kelas(p_class));

  if nullif(trim(p_email), '') is null then
    raise exception using errcode = 'PT422', message = 'Email wajib diisi.';
  end if;

  select count(*) into jumlah
  from public.profiles
  where lower(trim(email)) = lower(trim(p_email));
  if jumlah = 0 then
    raise exception using errcode = 'PT404',
      message = 'Akun belum terdaftar. Minta mahasiswa mendaftar terlebih dahulu.';
  elsif jumlah > 1 then
    raise exception using errcode = 'PT409',
      message = 'Email memiliki lebih dari satu profil. Hubungi administrator.';
  end if;

  select * into m from public.profiles
  where lower(trim(email)) = lower(trim(p_email));
  if m.role <> 'student' then
    raise exception using errcode = 'PT403', message = 'Email ini bukan akun mahasiswa.';
  end if;
  if nullif(trim(m.full_name), '') is null or nullif(trim(m.nim), '') is null then
    raise exception using errcode = 'PT422',
      message = 'Profil mahasiswa belum memiliki nama dan NIM.';
  end if;

  insert into public.enrollments (class_id, student_id)
  values (p_class, m.id)
  on conflict (class_id, student_id) do nothing;
  if found then
    return 'ditambahkan';
  end if;
  return 'ada';
end;
$$;

revoke all on function public.tambah_mahasiswa_terdaftar(uuid, text)
  from public, anon, authenticated;
grant execute on function public.tambah_mahasiswa_terdaftar(uuid, text)
  to authenticated;

commit;
