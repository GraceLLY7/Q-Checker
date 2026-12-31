-- Q-Checker: halaman Kelola Dosen untuk superadmin.
-- Melihat daftar dosen yang sudah memiliki akses, mencabut akses, dan memulihkannya.
begin;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'student', 'pending', 'superadmin', 'dicabut'));

create or replace function public.superadmin_daftar_dosen() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'email', p.email, 'role', p.role,
    'created_at', u.created_at, 'email_confirmed_at', u.email_confirmed_at, 'last_sign_in_at', u.last_sign_in_at,
    'classes', (select count(*) from public.classes c where c.owner_id = p.id),
    'students', (select count(distinct e.student_id) from public.enrollments e join public.classes c on c.id = e.class_id where c.owner_id = p.id),
    'assignments', (select count(*) from public.assignments a join public.classes c on c.id = a.class_id where c.owner_id = p.id)
  ) order by (p.role = 'admin') desc, p.full_name), '[]')
  from public.profiles p join auth.users u on u.id = p.id
  where p.role in ('admin', 'dicabut'));
end $$;

create or replace function public.superadmin_cabut_dosen(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  update public.profiles set role = 'dicabut' where id = p_id and role = 'admin';
  if not found then raise exception using errcode = 'PT404', message = 'Akun dosen aktif tidak ditemukan.'; end if;
  insert into public.superadmin_audit (actor_id, action, target_id) values (auth.uid(), 'cabut_dosen', p_id);
end $$;

create or replace function public.superadmin_pulihkan_dosen(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  update public.profiles p set role = 'admin'
  where p.id = p_id and p.role = 'dicabut'
    and exists (select 1 from auth.users u where u.id = p.id and u.email_confirmed_at is not null);
  if not found then raise exception using errcode = 'PT422', message = 'Akun dosen yang dicabut tidak ditemukan atau email belum dikonfirmasi.'; end if;
  insert into public.superadmin_audit (actor_id, action, target_id) values (auth.uid(), 'pulihkan_dosen', p_id);
end $$;

revoke execute on function public.superadmin_daftar_dosen() from public, anon;
revoke execute on function public.superadmin_cabut_dosen(uuid) from public, anon;
revoke execute on function public.superadmin_pulihkan_dosen(uuid) from public, anon;
grant execute on function public.superadmin_daftar_dosen() to authenticated;
grant execute on function public.superadmin_cabut_dosen(uuid) to authenticated;
grant execute on function public.superadmin_pulihkan_dosen(uuid) to authenticated;

commit;
