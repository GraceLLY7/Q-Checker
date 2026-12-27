-- Jalankan setelah 0001 dan 0002.
begin;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'student', 'pending'));

-- Permintaan dosen hanya mendapat status menunggu.
-- Persetujuan admin dilakukan oleh pengelola melalui SQL Editor.
create or replace function app.buat_profil()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  nama text := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  nomor text := nullif(trim(new.raw_user_meta_data->>'nim'), '');
  peran text := case when new.raw_user_meta_data->>'requested_role' = 'lecturer'
    then 'pending' else 'student' end;
begin
  insert into public.profiles (id, email, full_name, nim, role)
  values (new.id, lower(coalesce(new.email, '')), nama,
    case when peran = 'student' then nomor else null end, peran)
  on conflict (id) do nothing;
  return new;
end;
$$;
commit;
