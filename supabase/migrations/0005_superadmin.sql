-- Q-Checker: persona administrator global (superadmin), persetujuan dosen,
-- pengelolaan anggota kelas lintas dosen, dan penarikan soal.
-- Jalankan setelah 0004_perbaikan_nilai.sql.
begin;

-- ============ Role superadmin ============
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'student', 'pending', 'superadmin'));

create table if not exists public.superadmin_audit (
  id bigserial primary key,
  actor_id uuid not null references public.profiles,
  action text not null,
  target_id uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.superadmin_audit enable row level security;

create or replace function app.is_superadmin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select from public.profiles where id = auth.uid() and role = 'superadmin') $$;

drop policy if exists superadmin_baca on public.profiles;
create policy superadmin_baca on public.profiles for select to authenticated using (app.is_superadmin());
drop policy if exists superadmin_baca on public.classes;
create policy superadmin_baca on public.classes for select to authenticated using (app.is_superadmin());
drop policy if exists superadmin_baca on public.enrollments;
create policy superadmin_baca on public.enrollments for select to authenticated using (app.is_superadmin());
drop policy if exists superadmin_baca on public.assignments;
create policy superadmin_baca on public.assignments for select to authenticated using (app.is_superadmin());
drop policy if exists superadmin_baca on public.datasets;
create policy superadmin_baca on public.datasets for select to authenticated using (app.is_superadmin());
drop policy if exists superadmin_baca on public.questions;
create policy superadmin_baca on public.questions for select to authenticated using (app.is_superadmin());

-- ============ Soal dapat ditarik tanpa menghapus riwayat ============
alter table public.questions add column if not exists archived_at timestamptz;

-- app.soal memuat semua soal agar kode soal lama tidak berubah.
drop view if exists app.soal;
create view app.soal as
select q.*, chr(64 + (row_number() over (partition by assignment_id order by created_at, id))::int) as kode
from public.questions q;
revoke all on app.soal from public, anon, authenticated;

create or replace function app.cek_terbit() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.published_at is not null and (new.open_at is null or new.due_at is null) then
    raise exception using errcode = 'PT422', message = 'Isi waktu dibuka dan ditutup sebelum memublikasikan tugas.';
  end if;
  if new.published_at is not null and not exists (select from public.questions where assignment_id = new.id and archived_at is null) then
    raise exception using errcode = 'PT422', message = 'Tambahkan minimal satu soal sebelum memublikasikan tugas.';
  end if;
  return new;
end $$;

-- ============ Fungsi mahasiswa: sembunyikan soal yang ditarik ============
create or replace function public.dashboard_mahasiswa() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'description', a.description, 'class_name', c.name, 'due_at', a.due_at, 'closed', a.due_at <= now(), 'max_attempts', a.max_attempts,
    'questions', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kode', q.kode, 'title', q.title, 'score', b.score) order by q.kode), '[]')
      from app.soal q left join app.terbaik b on b.question_id = q.id and b.student_id = auth.uid() where q.assignment_id = a.id and q.archived_at is null),
    'attempts', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'question_id', q.id, 'kode', q.kode, 'attempt_no', k.attempt_no, 'submitted_at', k.submitted_at, 'status', k.status, 'score', k.score) order by k.submitted_at desc), '[]')
      from app.soal q join app.kiriman k on k.question_id = q.id and k.student_id = auth.uid() where q.assignment_id = a.id and q.archived_at is null)
  ) order by a.open_at desc, a.created_at desc), '[]')
  from app.tugas_mahasiswa() a join public.classes c on c.id = a.class_id
$$;

create or replace function public.soal_mahasiswa(p_question uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a record; q record; terpakai int; selesai boolean;
begin
  select * into q from app.soal where id = p_question;
  select * into a from app.tugas_mahasiswa() t where t.id = q.assignment_id;
  perform app.wajib(a.id is not null);
  if q.archived_at is not null then raise exception using errcode = 'PT409', message = 'Soal sudah ditarik oleh administrator.'; end if;
  select count(*) into terpakai from public.submissions where question_id = q.id and student_id = auth.uid();
  selesai := a.due_at <= now() or terpakai >= a.max_attempts;
  return jsonb_build_object('id', q.id, 'kode', q.kode, 'title', q.title, 'prompt', q.prompt, 'points', q.points,
    'assignment_id', a.id, 'assignment', a.title, 'due_at', a.due_at, 'closed', a.due_at <= now(), 'max_attempts', a.max_attempts, 'used', terpakai, 'finished', selesai,
    'tables', (select jsonb_agg(t || jsonb_build_object('rows', jsonb_path_query_array(t->'rows', '$[0 to 2]')) order by o) from public.datasets d, jsonb_array_elements(d.tables) with ordinality x(t, o) where d.id = q.dataset_id),
    'last_query', (select query_text from public.submissions where question_id = q.id and student_id = auth.uid() order by attempt_no desc limit 1),
    'answer', case when selesai then (select jsonb_build_object('attempt_no', k.attempt_no, 'submitted_at', k.submitted_at, 'query', k.query_text, 'score', k.score, 'status', k.status,
        'system_score', k.system_score, 'overridden', k.overridden, 'note', k.note, 'grader', k.grader, 'graded_at', k.graded_at, 'result', k.result_json, 'feedback', app.saring(k.feedback, a.feedback_level))
      from app.terbaik k where k.question_id = q.id and k.student_id = auth.uid()) end);
end $$;

create or replace function public.run_query(p_question uuid, p_query text) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $$
declare a record; q record;
begin
  select x.assignment_id, d.schema_name, x.archived_at into q from public.questions x join public.datasets d on d.id = x.dataset_id where x.id = p_question;
  select * into a from app.tugas_mahasiswa() t where t.id = q.assignment_id;
  perform app.wajib(a.id is not null);
  if q.archived_at is not null then raise exception using errcode = 'PT409', message = 'Soal sudah ditarik oleh administrator.'; end if;
  if a.due_at <= now() then raise exception using errcode = 'PT409', message = 'Tugas sudah ditutup.'; end if;
  return app.coba(q.schema_name, p_query);
end $$;

create or replace function public.submit_query(p_question uuid, p_query text) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $$
declare a record; terpakai int; terakhir timestamptz; h jsonb; id_baru uuid; arsip timestamptz;
begin
  select t.* into a from app.tugas_mahasiswa() t join public.questions x on x.assignment_id = t.id where x.id = p_question;
  perform app.wajib(a.id is not null);
  select x.archived_at into arsip from public.questions x where x.id = p_question;
  if arsip is not null then raise exception using errcode = 'PT409', message = 'Soal sudah ditarik oleh administrator.'; end if;
  if trim(coalesce(p_query, ''), E' \t\r\n') = '' then raise exception using errcode = 'PT422', message = 'Query masih kosong.'; end if;
  if length(p_query) > 10000 then raise exception using errcode = 'PT422', message = 'Query terlalu panjang, maksimum 10.000 karakter.'; end if;
  -- Satu kiriman pada satu waktu per mahasiswa dan soal, supaya jatah tidak terlewati.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_question::text, 0));
  -- Tunggu bila dosen sedang mengubah kunci soal ini.
  select x.archived_at into arsip from public.questions x where x.id = p_question for share;
  if arsip is not null then raise exception using errcode = 'PT409', message = 'Soal sudah ditarik oleh administrator.'; end if;
  if a.due_at <= clock_timestamp() then raise exception using errcode = 'PT409', message = 'Tugas sudah ditutup. Jawaban tidak bisa dikirim.'; end if;
  select count(*), max(submitted_at) into terpakai, terakhir from public.submissions where question_id = p_question and student_id = auth.uid();
  if terpakai >= a.max_attempts then raise exception using errcode = 'PT409', message = 'Jatah percobaan soal ini sudah habis.'; end if;
  if terakhir > clock_timestamp() - interval '3 seconds' then raise exception using errcode = 'PT429', message = 'Terlalu cepat mengirim. Tunggu beberapa detik.'; end if;
  h := app.evaluasi(p_question, p_query);
  insert into public.submissions (question_id, student_id, attempt_no, query_text, submitted_at) values (p_question, auth.uid(), terpakai + 1, p_query, clock_timestamp()) returning id into id_baru;
  perform app.simpan_hasil(id_baru, h);
  return jsonb_build_object('submission_id', id_baru, 'status', h->'status', 'score', h->'score', 'feedback', app.saring(h->'feedback', a.feedback_level), 'exec_ms', h->'exec_ms', 'attempts_left', a.max_attempts - terpakai - 1);
end $$;

-- ============ Rekap & scoreboard: hanya soal aktif ============
create or replace function app.rekap(p_assignment uuid) returns table (student_id uuid, full_name text, nim text, cells jsonb, done int, total numeric) language sql stable set search_path = '' as $$
  select p.id, p.full_name, p.nim,
    coalesce(jsonb_agg(case when b.id is not null then jsonb_build_object('submission_id', b.id, 'score', b.score, 'status', b.status, 'overridden', b.overridden) end order by q.kode) filter (where q.id is not null), '[]'),
    count(b.id)::int, round(coalesce(sum(coalesce(b.score, 0) * q.points) / nullif(sum(q.points), 0), 0), 1)
  from public.assignments a join public.enrollments e on e.class_id = a.class_id join public.profiles p on p.id = e.student_id
  left join app.soal q on q.assignment_id = a.id and q.archived_at is null
  left join app.terbaik b on b.question_id = q.id and b.student_id = p.id
  where a.id = p_assignment group by p.id
$$;

create or replace function public.scoreboard(p_assignment uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(exists (select from app.tugas_mahasiswa() t where t.id = p_assignment) or app.pemilik_tugas(p_assignment));
  -- Hanya nama dan nilai: tanpa NIM, email, atau query.
  return jsonb_build_object('questions', (select coalesce(jsonb_agg(jsonb_build_object('kode', kode, 'points', points) order by kode), '[]') from app.soal where assignment_id = p_assignment and archived_at is null),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', full_name, 'me', student_id = auth.uid(), 'scores', (select coalesce(jsonb_agg(c->'score' order by o), '[]') from jsonb_array_elements(cells) with ordinality x(c, o)), 'done', done, 'total', total) order by rank, full_name), '[]')
      from (select *, rank() over (order by total desc) from app.rekap(p_assignment)) r));
end $$;

create or replace function public.rekap_nilai(p_assignment uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.pemilik_tugas(p_assignment));
  return jsonb_build_object('questions', (select coalesce(jsonb_agg(kode order by kode), '[]') from app.soal where assignment_id = p_assignment and archived_at is null),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) order by r.full_name), '[]') from app.rekap(p_assignment) r));
end $$;

-- ============ API superadmin ============
create or replace function public.superadmin_beranda() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  return jsonb_build_object(
    'dosen', (select count(*) from public.profiles where role = 'admin'),
    'mahasiswa', (select count(*) from public.profiles where role = 'student'),
    'pending', (select count(*) from public.profiles where role = 'pending'),
    'kelas', (select count(*) from public.classes),
    'tugas', (select count(*) from public.assignments),
    'soal', (select count(*) from public.questions where archived_at is null),
    'soal_ditarik', (select count(*) from public.questions where archived_at is not null),
    'pending_terbaru', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'full_name', x.full_name, 'email', x.email, 'created_at', x.created_at, 'email_confirmed_at', x.email_confirmed_at) order by x.created_at desc), '[]')
      from (select p.id, p.full_name, p.email, u.created_at, u.email_confirmed_at from public.profiles p join auth.users u on u.id = p.id where p.role = 'pending' order by u.created_at desc limit 3) x));
end $$;

create or replace function public.superadmin_daftar_pending() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email, 'created_at', u.created_at, 'email_confirmed_at', u.email_confirmed_at) order by u.created_at desc), '[]')
    from public.profiles p join auth.users u on u.id = p.id where p.role = 'pending');
end $$;

create or replace function public.superadmin_setujui_dosen(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  update public.profiles p
  set role = 'admin'
  where p.id = p_id and p.role = 'pending'
    and exists (select 1 from auth.users u where u.id = p.id and u.email_confirmed_at is not null);
  if not found then
    raise exception using errcode = 'PT422', message = 'Pengajuan dosen tidak ditemukan atau email belum dikonfirmasi.';
  end if;
  insert into public.superadmin_audit (actor_id, action, target_id) values (auth.uid(), 'setujui_dosen', p_id);
end $$;

create or replace function public.superadmin_semua_kelas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'owner_id', c.owner_id, 'owner_name', p.full_name, 'owner_email', p.email,
    'students', (select count(*) from public.enrollments e where e.class_id = c.id),
    'assignments', (select count(*) from public.assignments a where a.class_id = c.id),
    'created_at', c.created_at) order by c.name), '[]')
    from public.classes c join public.profiles p on p.id = c.owner_id);
end $$;

create or replace function public.superadmin_kelas(p_class uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare hasil jsonb;
begin
  perform app.wajib(app.is_superadmin());
  select jsonb_build_object('id', c.id, 'name', c.name, 'owner_name', p.full_name, 'owner_email', p.email,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.full_name, 'nim', s.nim, 'email', s.email) order by s.full_name), '[]')
      from public.enrollments e join public.profiles s on s.id = e.student_id where e.class_id = c.id),
    'tersedia', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.full_name, 'nim', s.nim, 'email', s.email) order by s.full_name), '[]')
      from public.profiles s where s.role = 'student' and not exists (select 1 from public.enrollments e where e.class_id = c.id and e.student_id = s.id)))
    into hasil
    from public.classes c join public.profiles p on p.id = c.owner_id where c.id = p_class;
  if hasil is null then raise exception using errcode = 'PT404', message = 'Kelas tidak ditemukan.'; end if;
  return hasil;
end $$;

create or replace function public.superadmin_tambah_anggota(p_class uuid, p_student uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  if not exists (select 1 from public.classes where id = p_class) then raise exception using errcode = 'PT404', message = 'Kelas tidak ditemukan.'; end if;
  if not exists (select 1 from public.profiles where id = p_student and role = 'student') then raise exception using errcode = 'PT422', message = 'Hanya akun mahasiswa yang dapat ditambahkan ke kelas.'; end if;
  insert into public.enrollments (class_id, student_id) values (p_class, p_student) on conflict do nothing;
end $$;

create or replace function public.superadmin_keluarkan_anggota(p_class uuid, p_student uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  delete from public.enrollments where class_id = p_class and student_id = p_student;
end $$;

create or replace function public.superadmin_daftar_soal() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'kode', q.kode, 'title', q.title, 'points', q.points,
    'assignment_id', q.assignment_id, 'assignment', a.title,
    'class_id', c.id, 'class_name', c.name,
    'owner_name', p.full_name, 'owner_email', p.email,
    'dataset_name', d.name,
    'submissions', (select count(*) from public.submissions s where s.question_id = q.id),
    'archived_at', q.archived_at, 'created_at', q.created_at) order by c.name, a.title, q.kode), '[]')
    from app.soal q join public.assignments a on a.id = q.assignment_id join public.classes c on c.id = a.class_id
      join public.profiles p on p.id = c.owner_id join public.datasets d on d.id = q.dataset_id);
end $$;

create or replace function public.superadmin_arsipkan_soal(p_question uuid, p_arsip boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_superadmin());
  update public.questions set archived_at = case when coalesce(p_arsip, true) then now() else null end where id = p_question;
  if not found then raise exception using errcode = 'PT404', message = 'Soal tidak ditemukan.'; end if;
  insert into public.superadmin_audit (actor_id, action, target_id, detail) values (auth.uid(), case when coalesce(p_arsip, true) then 'arsipkan_soal' else 'aktifkan_soal' end, p_question, jsonb_build_object('arsip', coalesce(p_arsip, true)));
end $$;

-- ============ Hak pakai fungsi ============
revoke execute on function app.is_superadmin() from public, anon;
grant execute on function app.is_superadmin() to authenticated;

do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and proname in (
    'superadmin_beranda', 'superadmin_daftar_pending', 'superadmin_setujui_dosen', 'superadmin_semua_kelas', 'superadmin_kelas',
    'superadmin_tambah_anggota', 'superadmin_keluarkan_anggota', 'superadmin_daftar_soal', 'superadmin_arsipkan_soal') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;
