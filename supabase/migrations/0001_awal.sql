-- Q-Checker: skema, hak akses, sandbox, dan evaluator.
-- Salin SELURUH isi berkas ini ke Supabase > SQL Editor, lalu Run sekali.
-- Semuanya satu transaksi: kalau ada yang gagal, tidak ada yang berubah.
begin;

-- ============ Role terbatas ============
-- student_runner: menjalankan query mahasiswa, hanya boleh membaca dataset.
-- dataset_loader: menjalankan skrip SQL dataset dari dosen, hanya di schema dataset itu.
do $$ begin
  if not exists (select from pg_roles where rolname = 'student_runner') then create role student_runner nologin noinherit; end if;
  if not exists (select from pg_roles where rolname = 'dataset_loader') then create role dataset_loader nologin noinherit; end if;
end $$;
grant student_runner, dataset_loader to current_user;

create schema app; -- fungsi internal, tidak dibuka lewat API

-- ============ Tabel (mengikuti ERD) ============
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  nim text unique,
  email text not null,
  role text not null default 'student' check (role in ('admin', 'student'))
);
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  owner_id uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now()
);
create index on public.classes (owner_id);
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  student_id uuid not null references public.profiles on delete cascade,
  unique (class_id, student_id)
);
create index on public.enrollments (student_id);
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  title text not null check (trim(title) <> ''),
  description text not null default '',
  open_at timestamptz, -- boleh kosong selama masih draf
  due_at timestamptz,
  max_attempts int not null default 3 check (max_attempts between 1 and 100),
  feedback_level int not null default 3 check (feedback_level between 0 and 3),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check (due_at > open_at)
);
create index on public.assignments (class_id);
create table public.datasets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles,
  name text not null check (trim(name) <> ''),
  schema_name text not null unique,
  setup_sql text,
  tables jsonb not null, -- [{name, total, columns: [{name, type}], rows: [[...]]}] untuk pratinjau
  created_at timestamptz not null default now()
);
create index on public.datasets (owner_id);
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments on delete cascade,
  dataset_id uuid not null references public.datasets,
  title text not null check (trim(title) <> ''),
  prompt text not null,
  reference_sql text,
  expected_json jsonb not null, -- {columns: [...], rows: [[...]]}
  expected_from_csv boolean not null default false,
  compare_config jsonb not null,
  points numeric not null check (points > 0),
  created_at timestamptz not null default clock_timestamp() -- menentukan urutan soal A, B, C
);
create index on public.questions (assignment_id);
create index on public.questions (dataset_id);
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions on delete cascade,
  student_id uuid not null references public.profiles on delete cascade,
  attempt_no int not null,
  query_text text not null,
  submitted_at timestamptz not null default now(),
  unique (question_id, student_id, attempt_no)
);
create index on public.submissions (student_id);
create table public.evaluation_results (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions on delete cascade,
  status text not null check (status in ('benar', 'mendekati', 'salah', 'error')),
  score numeric not null check (score between 0 and 100),
  feedback jsonb not null default '[]', -- tiap butir punya min/max tingkat umpan balik
  components jsonb,                     -- {kolom, baris, isi} masing-masing 0..1
  result_json jsonb,                    -- paling banyak 100 baris pertama, untuk audit
  compare_config jsonb not null,
  exec_ms int
);
create table public.score_overrides (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions on delete cascade,
  graded_by uuid not null references public.profiles,
  new_score numeric not null check (new_score between 0 and 100),
  note text not null default '',
  created_at timestamptz not null default clock_timestamp()
);
create index on public.score_overrides (submission_id);

-- Profil dibuat otomatis dengan peran student; dosen dijadikan admin lewat SQL (lihat README).
create function app.buat_profil() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, nim)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'nim', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger q_checker_buat_profil after insert on auth.users for each row execute function app.buat_profil();
insert into public.profiles (id, email, full_name)
select id, coalesce(email, ''), coalesce(raw_user_meta_data->>'full_name', '') from auth.users on conflict do nothing;

create function app.cek_terbit() returns trigger language plpgsql as $$
begin
  if new.published_at is not null and (new.open_at is null or new.due_at is null) then
    raise exception using errcode = 'PT422', message = 'Isi waktu dibuka dan ditutup sebelum memublikasikan tugas.';
  end if;
  if new.published_at is not null and not exists (select from public.questions where assignment_id = new.id) then
    raise exception using errcode = 'PT422', message = 'Tambahkan minimal satu soal sebelum memublikasikan tugas.';
  end if;
  return new;
end $$;
create trigger cek_terbit before insert or update on public.assignments for each row execute function app.cek_terbit();

-- ============ Pemeriksaan peran ============
create function app.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select from public.profiles where id = auth.uid() and role = 'admin') $$;
create function app.pemilik_kelas(p_class uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select app.is_admin() and exists (select from public.classes where id = p_class and owner_id = auth.uid()) $$;
create function app.pemilik_tugas(p_assignment uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select app.pemilik_kelas(class_id) from public.assignments where id = p_assignment), false) $$;
create function app.pengajar(p_student uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select app.is_admin() and exists (select from public.enrollments e join public.classes c on c.id = e.class_id where e.student_id = p_student and c.owner_id = auth.uid()) $$;
create function app.wajib(p_boleh boolean) returns void language plpgsql as $$
begin
  if p_boleh is not true then raise exception using errcode = 'PT403', message = 'Anda tidak punya akses ke data ini.'; end if;
end $$;

-- ============ RLS ============
-- Mahasiswa tidak membaca tabel soal dan kiriman secara langsung, hanya lewat fungsi di bawah,
-- sehingga kunci jawaban tidak pernah terkirim.
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.enrollments enable row level security;
alter table public.assignments enable row level security;
alter table public.datasets enable row level security;
alter table public.questions enable row level security;
alter table public.submissions enable row level security;
alter table public.evaluation_results enable row level security;
alter table public.score_overrides enable row level security;

create policy baca on public.profiles for select to authenticated using (id = (select auth.uid()) or app.pengajar(id));
create policy dosen on public.classes for all to authenticated
  using (owner_id = (select auth.uid()) and app.is_admin()) with check (owner_id = (select auth.uid()) and app.is_admin());
create policy dosen_baca on public.enrollments for select to authenticated using (app.pemilik_kelas(class_id));
create policy dosen_hapus on public.enrollments for delete to authenticated using (app.pemilik_kelas(class_id));
create policy dosen on public.assignments for all to authenticated using (app.pemilik_kelas(class_id)) with check (app.pemilik_kelas(class_id));
create policy dosen_baca on public.datasets for select to authenticated using (owner_id = (select auth.uid()) and app.is_admin());
create policy dosen_baca on public.questions for select to authenticated using (app.pemilik_tugas(assignment_id));
create policy dosen_hapus on public.questions for delete to authenticated using (app.pemilik_tugas(assignment_id));

revoke all on public.profiles, public.classes, public.enrollments, public.assignments, public.datasets, public.questions,
  public.submissions, public.evaluation_results, public.score_overrides from anon, authenticated;
grant select on public.profiles, public.datasets to authenticated;
grant select, delete on public.enrollments, public.questions to authenticated;
grant select, insert, update, delete on public.classes, public.assignments to authenticated;
grant select on public.profiles, public.classes to service_role;
grant select, insert on public.enrollments to service_role;

-- ============ Sandbox ============
-- Buang isi string dan komentar supaya pemeriksaan kata tidak salah tangkap.
create function app.bersih(p_sql text) returns text language sql immutable as
$$ select regexp_replace(p_sql, $r$'([^']|'')*'|--[^\n]*|/\*([^*]|\*+[^*/])*\*+/$r$, ' ', 'g') $$;

-- Lapisan pertama saja; perlindungan utama adalah hak role student_runner dan transaksi read-only.
create function app.tolak_query(p_sql text) returns text language plpgsql immutable as $$
declare s text;
begin
  if trim(coalesce(p_sql, ''), E' \t\r\n') = '' then return 'Query masih kosong.'; end if;
  if length(p_sql) > 10000 then return 'Query terlalu panjang, maksimum 10.000 karakter.'; end if;
  s := lower(app.bersih(p_sql));
  if regexp_replace(s, ';\s*$', '') like '%;%' then return 'Hanya satu perintah yang diizinkan.'; end if;
  if s !~ '^[\s(]*(select|with|values)\M' then return 'Hanya satu perintah SELECT atau WITH yang diizinkan.'; end if;
  if s ~ '\m(pg_\w*|information_schema|set_config|current_setting|dblink\w*|lo_\w+|\w+_to_xml\w*|repeat|ds_[0-9a-f]{32})\M' or s like '%u&"%' then
    return 'Query memakai fungsi atau tabel sistem yang tidak diizinkan.';
  end if;
  return null;
end $$;

-- Dimiliki student_runner, jadi query berjalan dengan hak role itu.
-- Blok dalam selalu dibatalkan (QCBTL), sehingga read-only dan search_path kembali seperti semula.
create function app.jalankan(p_schema text, p_sql text) returns jsonb language plpgsql security definer as $$
declare c refcursor; r record; kol jsonb; nilai jsonb; baris jsonb[] := '{}'; besar int := 0; lebih boolean := false;
begin
  begin
    perform set_config('transaction_read_only', 'on', true);
    perform set_config('search_path', quote_ident(p_schema), true);
    -- LEFT JOIN dari satu baris: nama kolom tetap didapat walau hasilnya kosong.
    -- Cursor menolak lebih dari satu perintah.
    open c for execute format(E'select q.* from (select 1) satu left join (select *, row_number() over () as __no from (\n%s\n) isi limit 1001) q on true order by q.__no', p_sql);
    loop
      fetch c into r;
      exit when not found;
      select jsonb_agg(key order by ord), jsonb_agg(value order by ord) into kol, nilai from json_each(row_to_json(r)) with ordinality j(key, value, ord);
      exit when nilai->-1 = 'null'::jsonb;
      if cardinality(baris) = 1000 then lebih := true; exit; end if;
      besar := besar + length(nilai::text);
      if besar > 1000000 then raise exception using errcode = 'QCBSR'; end if;
      baris := baris || (nilai - (-1));
    end loop;
    raise exception using errcode = 'QCBTL';
  exception when sqlstate 'QCBTL' then null;
  end;
  return jsonb_build_object('columns', kol - (-1), 'rows', to_jsonb(baris), 'truncated', lebih);
end $$;

-- Hasil: {columns, rows, truncated, exec_ms} atau {error}. p_massal: timeout membatalkan semuanya.
-- Batas 5 detik berasal dari "set statement_timeout" pada fungsi publik, yang diterapkan PostgREST sebelum memanggilnya.
create function app.coba(p_schema text, p_sql text, p_massal boolean default false) returns jsonb language plpgsql as $$
declare mulai timestamptz := clock_timestamp(); hasil jsonb; pesan text := app.tolak_query(p_sql);
begin
  if pesan is null then
    begin
      -- Buang titik koma penutup beserta komentar sesudahnya.
      hasil := app.jalankan(p_schema, case when app.bersih(p_sql) ~ ';\s*$' then regexp_replace(p_sql, ';(\s|--[^\n]*|/\*([^*]|\*+[^*/])*\*+/)*$', '') else p_sql end);
      return hasil || jsonb_build_object('exec_ms', round(extract(epoch from clock_timestamp() - mulai) * 1000));
    exception
      when query_canceled then
        if p_massal then raise exception using errcode = 'PT422', message = 'Query berjalan terlalu lama. Perubahan dibatalkan.'; end if;
        pesan := 'Query dihentikan karena berjalan lebih dari 5 detik.';
      when insufficient_privilege then pesan := 'Query memakai tabel atau fungsi yang tidak diizinkan.';
      when read_only_sql_transaction then pesan := 'Hanya satu perintah SELECT atau WITH yang diizinkan.';
      when sqlstate 'QCBSR' then pesan := 'Hasil query terlalu besar.';
      when others then
        pesan := case when left(sqlstate, 2) in ('42', '22', '21') then sqlerrm else 'Query tidak dapat dijalankan.' end;
    end;
  end if;
  return jsonb_build_object('error', pesan, 'exec_ms', round(extract(epoch from clock_timestamp() - mulai) * 1000));
end $$;

-- ============ Evaluator (PRD 5.4) ============
create function app.konfigurasi(p jsonb) returns jsonb language plpgsql immutable as $$
declare c jsonb := '{"match_columns_by":"name","ignore_column_order":true,"ordered":false,"numeric_tolerance":0.001,"case_sensitive_values":true,"trim_whitespace":true,"partial_threshold":50}'::jsonb || coalesce(p, '{}');
begin
  if (c->>'match_columns_by' in ('name', 'position') and (c->>'numeric_tolerance')::numeric >= 0 and (c->>'partial_threshold')::numeric between 0 and 100) is not true then
    raise exception using errcode = 'PT422', message = 'Pengaturan pembanding tidak valid.';
  end if;
  return c;
end $$;

-- Ubah baris menjadi bentuk yang bisa dibandingkan. tanda: nilai persis; pola: angka diganti '#'; angka: nilai angkanya.
-- Teks yang berbentuk angka dianggap angka, supaya kunci dari CSV setara dengan hasil query.
create function app.bentuk(p_rows jsonb, p_idx int[], c jsonb) returns table (no int, tanda text, pola text, angka numeric[]) language sql immutable as $$
  select r.no::int,
    jsonb_agg(coalesce(to_jsonb(trim_scale(a.n)), s.v) order by k.ord)::text,
    jsonb_agg(case when a.n is null then s.v else '"#"' end order by k.ord)::text,
    coalesce(array_agg(a.n order by k.ord) filter (where a.n is not null), '{}')
  from jsonb_array_elements(p_rows) with ordinality r(v, no)
  cross join unnest(p_idx) with ordinality k(i, ord)
  cross join lateral (select r.v->>k.i as t) m
  cross join lateral (select case when m.t ~ '^-?(0|[1-9]\d{0,30})(\.\d{1,30})?$' then m.t::numeric end as n) a
  cross join lateral (select case when (c->>'trim_whitespace')::boolean then regexp_replace(m.t, '^\s+|\s+$', '', 'g') else m.t end as t) u
  cross join lateral (select case when m.t is null then 'null'::jsonb else to_jsonb('t' || case when (c->>'case_sensitive_values')::boolean then u.t else lower(u.t) end) end as v) s
  group by r.no
$$;

create function app.dekat(a numeric[], b numeric[], tol numeric) returns boolean language sql immutable as
$$ select coalesce(bool_and(abs(x - y) <= tol), true) from unnest(a, b) u(x, y) $$;

create function app.nilai(p_kunci jsonb, p_hasil jsonb, c jsonb) returns jsonb language plpgsql immutable as $$
declare
  kk text[]; km text[]; ik int[] := '{}'; im int[] := '{}'; irisan int; gabungan int; i int; sk record;
  nk int := jsonb_array_length(p_kunci->'rows'); nm int := jsonb_array_length(p_hasil->'rows');
  tol numeric := (c->>'numeric_tolerance')::numeric; cocok_k int[] := '{}'; cocok_m int[] := '{}';
  s_kolom numeric; s_baris numeric; s_isi numeric; skor numeric; status text; umpan jsonb := '[]'; hilang text[] := '{}'; lebih text[] := '{}';
begin
  select array_agg(lower(trim(v)) order by o) into kk from jsonb_array_elements_text(p_kunci->'columns') with ordinality x(v, o);
  select array_agg(lower(trim(v)) order by o) into km from jsonb_array_elements_text(p_hasil->'columns') with ordinality x(v, o);
  if c->>'match_columns_by' = 'position' then
    irisan := least(cardinality(kk), cardinality(km)); gabungan := greatest(cardinality(kk), cardinality(km));
    ik := array(select generate_series(0, irisan - 1)); im := ik;
  else
    for sk in select n, min(o)::int as o from unnest(kk) with ordinality x(n, o) group by n order by 2 loop
      i := array_position(km, sk.n);
      if i is not null and ((c->>'ignore_column_order')::boolean or i = sk.o) then ik := ik || (sk.o - 1); im := im || (i - 1); end if;
    end loop;
    irisan := cardinality(ik);
    gabungan := (select count(distinct n) from unnest(kk) n) + (select count(distinct n) from unnest(km) n) - irisan;
    hilang := array(select distinct n from unnest(kk) n where n <> all (km));
    lebih := array(select distinct n from unnest(km) n where n <> all (kk));
  end if;

  if irisan > 0 and (c->>'ordered')::boolean then
    select coalesce(array_agg(no), '{}') into cocok_k from app.bentuk(p_kunci->'rows', ik, c) k join app.bentuk(p_hasil->'rows', im, c) m using (no)
      where k.pola = m.pola and app.dekat(k.angka, m.angka, tol);
    cocok_m := cocok_k;
  elsif irisan > 0 then
    -- Tahap 1: baris yang persis sama. Tahap 2: sisanya dibandingkan dengan toleransi angka.
    select coalesce(array_agg(k.no), '{}'), coalesce(array_agg(m.no), '{}') into cocok_k, cocok_m
      from (select no, tanda, row_number() over (partition by tanda order by no) u from app.bentuk(p_kunci->'rows', ik, c)) k
      join (select no, tanda, row_number() over (partition by tanda order by no) u from app.bentuk(p_hasil->'rows', im, c)) m using (tanda, u);
    for sk in select k.no as kn, m.no as mn from app.bentuk(p_kunci->'rows', ik, c) k
        join app.bentuk(p_hasil->'rows', im, c) m on k.pola = m.pola and abs(k.angka[1] - m.angka[1]) <= tol
        where tol > 0 and k.no <> all (cocok_k) and m.no <> all (cocok_m) and app.dekat(k.angka, m.angka, tol) order by 1, 2 loop
      if sk.kn <> all (cocok_k) and sk.mn <> all (cocok_m) then cocok_k := cocok_k || sk.kn; cocok_m := cocok_m || sk.mn; end if;
    end loop;
  end if;

  s_kolom := irisan::numeric / gabungan;
  s_baris := case when greatest(nk, nm) = 0 then 1 else 1 - abs(nm - nk)::numeric / greatest(nk, nm) end;
  s_isi := case when irisan = 0 then 0 when greatest(nk, nm) = 0 then 1 else cardinality(cocok_k)::numeric / greatest(nk, nm) end;
  skor := round(100 * (0.2 * s_kolom + 0.1 * s_baris + 0.7 * s_isi), 1);
  status := case when s_kolom = 1 and s_baris = 1 and s_isi = 1 then 'benar' when skor >= (c->>'partial_threshold')::numeric then 'mendekati' else 'salah' end;

  -- Umpan balik disusun lengkap; yang tampil disaring menurut tingkat tugas (app.saring).
  if s_kolom < 1 then
    umpan := umpan || jsonb_build_object('type', 'columns', 'min', 1, 'max', 1, 'message', 'Kolom tidak sesuai.')
      || coalesce((select jsonb_agg(jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message', format('Kolom "%s" tidak ditemukan.', n))) from unnest(hilang) n), '[]')
      || coalesce((select jsonb_agg(jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message', format('Kolom "%s" tidak diminta.', n))) from unnest(lebih) n), '[]');
    if cardinality(hilang) + cardinality(lebih) = 0 then
      umpan := umpan || jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message',
        case when cardinality(kk) = cardinality(km) then 'Urutan kolom tidak sesuai.' else format('Hasil Anda %s kolom, diharapkan %s kolom.', cardinality(km), cardinality(kk)) end);
    end if;
  end if;
  if nk <> nm then
    umpan := umpan || jsonb_build_object('type', 'row_count', 'min', 1, 'max', 1, 'message', 'Jumlah baris tidak sesuai.')
      || jsonb_build_object('type', 'row_count', 'min', 2, 'max', 3, 'message', format('Hasil Anda %s baris, diharapkan %s baris.', nm, nk));
  end if;
  if s_isi < 1 and irisan > 0 then
    umpan := umpan || jsonb_build_object('type', 'rows', 'min', 1, 'max', 2, 'message', 'Ada isi baris yang tidak cocok.')
      || jsonb_build_object('type', 'rows', 'min', 3, 'max', 3, 'message', 'Contoh baris yang tidak cocok.',
        'expected_columns', p_kunci->'columns', 'actual_columns', p_hasil->'columns',
        'expected', (select coalesce(jsonb_agg(v order by o), '[]') from (select v, o from jsonb_array_elements(p_kunci->'rows') with ordinality x(v, o) where o <> all (cocok_k) order by o limit 5) z),
        'actual', (select coalesce(jsonb_agg(v order by o), '[]') from (select v, o from jsonb_array_elements(p_hasil->'rows') with ordinality x(v, o) where o <> all (cocok_m) order by o limit 5) z));
  end if;
  return jsonb_build_object('score', skor, 'status', status, 'feedback', umpan, 'components', jsonb_build_object('kolom', s_kolom, 'baris', s_baris, 'isi', s_isi));
end $$;

create function app.evaluasi(p_question uuid, p_sql text, p_massal boolean default false) returns jsonb language plpgsql as $$
declare q record; h jsonb; pesan text;
begin
  select x.expected_json, x.compare_config, d.schema_name into q from public.questions x join public.datasets d on d.id = x.dataset_id where x.id = p_question;
  h := app.coba(q.schema_name, p_sql, p_massal);
  pesan := case when h ? 'error' then h->>'error' when (h->>'truncated')::boolean then 'Hasil query lebih dari 1.000 baris.' end;
  if pesan is not null then
    return jsonb_build_object('status', 'error', 'score', 0, 'exec_ms', h->'exec_ms', 'compare_config', q.compare_config,
      'feedback', jsonb_build_array(jsonb_build_object('type', 'error', 'min', 0, 'max', 3, 'message', pesan)));
  end if;
  return app.nilai(q.expected_json, h, q.compare_config) || jsonb_build_object('exec_ms', h->'exec_ms', 'compare_config', q.compare_config,
    'result_json', jsonb_build_object('columns', h->'columns', 'total', jsonb_array_length(h->'rows'), 'rows', jsonb_path_query_array(h->'rows', '$[0 to 99]')));
end $$;

create function app.simpan_hasil(p_submission uuid, h jsonb) returns void language sql as $$
  insert into public.evaluation_results (submission_id, status, score, feedback, components, result_json, compare_config, exec_ms)
  values (p_submission, h->>'status', (h->>'score')::numeric, h->'feedback', h->'components', h->'result_json', h->'compare_config', (h->>'exec_ms')::int)
  on conflict (submission_id) do update set status = excluded.status, score = excluded.score, feedback = excluded.feedback, components = excluded.components,
    result_json = excluded.result_json, compare_config = excluded.compare_config, exec_ms = excluded.exec_ms
$$;

create function app.saring(p_feedback jsonb, p_level int) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(f - 'min' - 'max' order by o), '[]') from jsonb_array_elements(p_feedback) with ordinality x(f, o)
  where p_level between (f->>'min')::int and (f->>'max')::int
$$;

-- Kiriman dengan nilai akhirnya: nilai dari dosen mengalahkan skor sistem.
create view app.kiriman as
select s.*, e.status as system_status, e.score as system_score, e.feedback, e.components, e.result_json, e.exec_ms,
  o.note, o.created_at as graded_at, o.grader, o.new_score is not null as overridden, coalesce(o.new_score, e.score) as score,
  case when o.new_score is null or o.new_score = e.score then e.status when o.new_score = 100 then 'benar'
    when o.new_score >= (e.compare_config->>'partial_threshold')::numeric then 'mendekati' else 'salah' end as status
from public.submissions s join public.evaluation_results e on e.submission_id = s.id
left join lateral (select v.new_score, v.note, v.created_at, p.full_name as grader from public.score_overrides v join public.profiles p on p.id = v.graded_by
  where v.submission_id = s.id order by v.created_at desc limit 1) o on true;
-- Nilai soal = percobaan terbaik.
create view app.terbaik as select distinct on (question_id, student_id) * from app.kiriman order by question_id, student_id, score desc, attempt_no desc;
create view app.soal as select q.*, chr(64 + (row_number() over (partition by assignment_id order by created_at, id))::int) as kode from public.questions q;

-- ============ API mahasiswa ============
-- Tugas yang boleh dibuka mahasiswa: kelasnya sendiri, sudah dipublikasikan, sudah dibuka.
create function app.tugas_mahasiswa() returns setof public.assignments language sql stable security definer set search_path = '' as $$
  select a.* from public.assignments a join public.enrollments e on e.class_id = a.class_id
  where e.student_id = auth.uid() and a.published_at <= now() and a.open_at <= now()
$$;

create function public.dashboard_mahasiswa() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'description', a.description, 'class_name', c.name, 'due_at', a.due_at, 'closed', a.due_at <= now(), 'max_attempts', a.max_attempts,
    'questions', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kode', q.kode, 'title', q.title, 'score', b.score) order by q.kode), '[]')
      from app.soal q left join app.terbaik b on b.question_id = q.id and b.student_id = auth.uid() where q.assignment_id = a.id),
    'attempts', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'question_id', q.id, 'kode', q.kode, 'attempt_no', k.attempt_no, 'submitted_at', k.submitted_at, 'status', k.status, 'score', k.score) order by k.submitted_at desc), '[]')
      from app.soal q join app.kiriman k on k.question_id = q.id and k.student_id = auth.uid() where q.assignment_id = a.id)
  ) order by a.open_at desc, a.created_at desc), '[]')
  from app.tugas_mahasiswa() a join public.classes c on c.id = a.class_id
$$;

create function public.soal_mahasiswa(p_question uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a record; q record; terpakai int; selesai boolean;
begin
  select * into q from app.soal where id = p_question;
  select * into a from app.tugas_mahasiswa() t where t.id = q.assignment_id;
  perform app.wajib(a.id is not null);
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

-- shortcut: Jalankan tidak dibatasi lajunya, hanya 5 detik per query. Tambah batas bila server terasa berat saat ujian.
create function public.run_query(p_question uuid, p_query text) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $$
declare a record; q record;
begin
  select x.assignment_id, d.schema_name into q from public.questions x join public.datasets d on d.id = x.dataset_id where x.id = p_question;
  select * into a from app.tugas_mahasiswa() t where t.id = q.assignment_id;
  perform app.wajib(a.id is not null);
  if a.due_at <= now() then raise exception using errcode = 'PT409', message = 'Tugas sudah ditutup.'; end if;
  return app.coba(q.schema_name, p_query);
end $$;

create function public.submit_query(p_question uuid, p_query text) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $$
declare a record; terpakai int; terakhir timestamptz; h jsonb; id_baru uuid;
begin
  select t.* into a from app.tugas_mahasiswa() t join public.questions x on x.assignment_id = t.id where x.id = p_question;
  perform app.wajib(a.id is not null);
  if trim(coalesce(p_query, ''), E' \t\r\n') = '' then raise exception using errcode = 'PT422', message = 'Query masih kosong.'; end if;
  if length(p_query) > 10000 then raise exception using errcode = 'PT422', message = 'Query terlalu panjang, maksimum 10.000 karakter.'; end if;
  -- Satu kiriman pada satu waktu per mahasiswa dan soal, supaya jatah tidak terlewati.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_question::text, 0));
  -- Tunggu bila dosen sedang mengubah kunci soal ini.
  perform from public.questions where id = p_question for share;
  if a.due_at <= clock_timestamp() then raise exception using errcode = 'PT409', message = 'Tugas sudah ditutup. Jawaban tidak bisa dikirim.'; end if;
  select count(*), max(submitted_at) into terpakai, terakhir from public.submissions where question_id = p_question and student_id = auth.uid();
  if terpakai >= a.max_attempts then raise exception using errcode = 'PT409', message = 'Jatah percobaan soal ini sudah habis.'; end if;
  if terakhir > clock_timestamp() - interval '3 seconds' then raise exception using errcode = 'PT429', message = 'Terlalu cepat mengirim. Tunggu beberapa detik.'; end if;
  h := app.evaluasi(p_question, p_query);
  insert into public.submissions (question_id, student_id, attempt_no, query_text, submitted_at) values (p_question, auth.uid(), terpakai + 1, p_query, clock_timestamp()) returning id into id_baru;
  perform app.simpan_hasil(id_baru, h);
  return jsonb_build_object('submission_id', id_baru, 'status', h->'status', 'score', h->'score', 'feedback', app.saring(h->'feedback', a.feedback_level), 'exec_ms', h->'exec_ms', 'attempts_left', a.max_attempts - terpakai - 1);
end $$;

create function public.riwayat(p_question uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a record; q record;
begin
  select * into q from app.soal where id = p_question;
  select * into a from app.tugas_mahasiswa() t where t.id = q.assignment_id;
  perform app.wajib(a.id is not null);
  return jsonb_build_object('kode', q.kode, 'title', q.title, 'assignment', a.title, 'max_attempts', a.max_attempts, 'attempts', (select coalesce(jsonb_agg(jsonb_build_object(
    'id', k.id, 'attempt_no', k.attempt_no, 'submitted_at', k.submitted_at, 'status', k.status, 'score', k.score, 'system_score', k.system_score, 'system_status', k.system_status, 'overridden', k.overridden, 'query', k.query_text,
    'feedback', app.saring(k.feedback, a.feedback_level), 'components', case when a.feedback_level >= 2 then k.components end,
    'note', k.note, 'grader', k.grader) order by k.attempt_no desc), '[]') from app.kiriman k where k.question_id = q.id and k.student_id = auth.uid()));
end $$;

-- Nilai semua mahasiswa pada satu tugas, dipakai scoreboard dan rekap.
create function app.rekap(p_assignment uuid) returns table (student_id uuid, full_name text, nim text, cells jsonb, done int, total numeric) language sql stable set search_path = '' as $$
  select p.id, p.full_name, p.nim,
    coalesce(jsonb_agg(case when b.id is not null then jsonb_build_object('submission_id', b.id, 'score', b.score, 'status', b.status, 'overridden', b.overridden) end order by q.kode) filter (where q.id is not null), '[]'),
    count(b.id)::int, round(coalesce(sum(coalesce(b.score, 0) * q.points) / nullif(sum(q.points), 0), 0), 1)
  from public.assignments a join public.enrollments e on e.class_id = a.class_id join public.profiles p on p.id = e.student_id
  left join app.soal q on q.assignment_id = a.id left join app.terbaik b on b.question_id = q.id and b.student_id = p.id
  where a.id = p_assignment group by p.id
$$;

create function public.scoreboard(p_assignment uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(exists (select from app.tugas_mahasiswa() t where t.id = p_assignment) or app.pemilik_tugas(p_assignment));
  -- Hanya nama dan nilai: tanpa NIM, email, atau query.
  return jsonb_build_object('questions', (select coalesce(jsonb_agg(jsonb_build_object('kode', kode, 'points', points) order by kode), '[]') from app.soal where assignment_id = p_assignment),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', full_name, 'me', student_id = auth.uid(), 'scores', (select coalesce(jsonb_agg(c->'score' order by o), '[]') from jsonb_array_elements(cells) with ordinality x(c, o)), 'done', done, 'total', total) order by rank, full_name), '[]')
      from (select *, rank() over (order by total desc) from app.rekap(p_assignment)) r));
end $$;

-- ============ API dosen ============
create function public.beranda_dosen() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.is_admin());
  return jsonb_build_object(
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
        'students', (select count(*) from public.enrollments where class_id = c.id),
        'open', (select count(*) from public.assignments where class_id = c.id and published_at is not null and now() between open_at and due_at),
        'published', (select count(*) from public.assignments where class_id = c.id and published_at is not null),
        'draft', (select count(*) from public.assignments where class_id = c.id and published_at is null),
        'next_due', (select min(due_at) from public.assignments where class_id = c.id and published_at is not null and now() between open_at and due_at)) order by c.name), '[]')
      from public.classes c where c.owner_id = auth.uid()),
    'recent', (select coalesce(jsonb_agg(to_jsonb(r) order by r.submitted_at desc), '[]') from (
      select k.id, p.full_name as name, c.name as class_name, a.title as assignment, q.kode, k.status, k.score, k.submitted_at
      from app.kiriman k join app.soal q on q.id = k.question_id join public.assignments a on a.id = q.assignment_id join public.classes c on c.id = a.class_id join public.profiles p on p.id = k.student_id
      where c.owner_id = auth.uid() order by k.submitted_at desc limit 5) r));
end $$;

create function public.kelas_dosen(p_class uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.pemilik_kelas(p_class));
  return (select jsonb_build_object('id', c.id, 'name', c.name,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'nim', p.nim, 'email', p.email) order by p.full_name), '[]') from public.enrollments e join public.profiles p on p.id = e.student_id where e.class_id = c.id),
    'assignments', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'open_at', a.open_at, 'due_at', a.due_at, 'published_at', a.published_at,
        'questions', (select count(*) from public.questions where assignment_id = a.id),
        'submissions', (select count(*) from public.submissions s join public.questions q on q.id = s.question_id where q.assignment_id = a.id)) order by a.open_at, a.created_at), '[]') from public.assignments a where a.class_id = c.id))
    from public.classes c where c.id = p_class);
end $$;

create function public.ubah_mahasiswa(p_student uuid, p_name text, p_nim text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib(app.pengajar(p_student) and exists (select from public.profiles where id = p_student and role = 'student'));
  if trim(coalesce(p_name, '')) = '' then raise exception using errcode = 'PT422', message = 'Nama wajib diisi.'; end if;
  update public.profiles set full_name = trim(p_name), nim = nullif(trim(p_nim), '') where id = p_student;
exception when unique_violation then raise exception using errcode = 'PT409', message = 'NIM itu sudah dipakai mahasiswa lain.';
end $$;

-- ---- Dataset ----
create function app.muat_skrip(p_schema text, p_script text) returns void language plpgsql security definer as $$
begin
  perform set_config('search_path', quote_ident(p_schema), true);
  execute p_script;
  execute format('grant select on all tables in schema %I to student_runner', p_schema);
  perform set_config('search_path', '', true);
end $$;

-- p_tables: [{name, columns: [{name, type}], rows: [[teks|null]]}] dari CSV, atau p_script: CREATE TABLE dan INSERT.
create function public.buat_dataset(p_name text, p_tables jsonb default null, p_script text default null) returns uuid language plpgsql security definer set search_path = '' set statement_timeout = '30s' as $$
declare s text := 'ds_' || replace(gen_random_uuid()::text, '-', ''); t jsonb; k record; info jsonb := '[]'; kolom jsonb; baris jsonb; total int; id_baru uuid; perintah text;
begin
  perform app.wajib(app.is_admin());
  if trim(coalesce(p_name, '')) = '' then raise exception using errcode = 'PT422', message = 'Nama dataset wajib diisi.'; end if;
  execute format('create schema %I', s);
  execute format('grant usage on schema %I to student_runner', s);
  if p_script is not null then
    if p_script like '%\\%' or p_script ~ '\$\w*\$' then raise exception using errcode = 'PT422', message = 'Skrip tidak boleh memuat garis miring terbalik atau tanda dolar ganda.'; end if;
    foreach perintah in array string_to_array(app.bersih(p_script), ';') loop
      if trim(perintah, E' \t\r\n') <> '' and lower(perintah) !~ '^\s*(create\s+table|insert\s+into)\M' then
        raise exception using errcode = 'PT422', message = 'Skrip hanya boleh berisi CREATE TABLE dan INSERT INTO.';
      end if;
    end loop;
    execute format('grant usage, create on schema %I to dataset_loader', s);
    perform app.muat_skrip(s, p_script);
    execute format('revoke all on schema %I from dataset_loader', s);
  else
    if coalesce(jsonb_array_length(p_tables), 0) not between 1 and 20 then raise exception using errcode = 'PT422', message = 'Unggah 1 sampai 20 tabel.'; end if;
    for t in select * from jsonb_array_elements(p_tables) loop
      if t->>'name' !~ '^[a-z_][a-z0-9_]{0,50}$' or exists (select from jsonb_array_elements(t->'columns') c where c->>'name' !~ '^[a-z_][a-z0-9_]{0,50}$') then
        raise exception using errcode = 'PT422', message = 'Nama tabel dan kolom hanya boleh huruf kecil, angka, dan garis bawah.';
      end if;
      if exists (select from jsonb_array_elements(t->'columns') c where (c->>'type' in ('bigint', 'numeric', 'text', 'date', 'boolean')) is not true) then raise exception using errcode = 'PT422', message = 'Jenis kolom tidak dikenal.'; end if;
      if jsonb_array_length(t->'rows') > 5000 then raise exception using errcode = 'PT422', message = 'Maksimum 5.000 baris per tabel.'; end if;
      execute (select format('create table %I.%I (%s)', s, t->>'name', string_agg(format('%I %s', c->>'name', c->>'type'), ', ' order by o)) from jsonb_array_elements(t->'columns') with ordinality x(c, o));
      execute (select format('insert into %I.%I select %s from jsonb_array_elements($1) with ordinality x(e, o) order by o', s, t->>'name', string_agg(format('(e->>%s)::%s', o - 1, c->>'type'), ', ' order by o)) from jsonb_array_elements(t->'columns') with ordinality x(c, o)) using t->'rows';
    end loop;
    execute format('grant select on all tables in schema %I to student_runner', s);
  end if;
  for k in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = s and c.relkind = 'r' order by c.oid loop
    select jsonb_agg(jsonb_build_object('name', attname, 'type', case when atttypid = 'bigint'::regtype then 'integer' else format_type(atttypid, null) end) order by attnum) into kolom from pg_attribute where attrelid = k.oid and attnum > 0 and not attisdropped;
    execute format('select count(*) from %I.%I', s, k.relname) into total;
    execute format('select coalesce(jsonb_agg(v), ''[]'') from (select (select jsonb_agg(value order by ord) from json_each(row_to_json(z)) with ordinality j(key, value, ord)) v from (select * from %I.%I limit 20) z) y', s, k.relname) into baris;
    info := info || jsonb_build_object('name', k.relname, 'total', total, 'columns', kolom, 'rows', baris);
  end loop;
  if info = '[]' then raise exception using errcode = 'PT422', message = 'Skrip tidak membuat tabel apa pun.'; end if;
  insert into public.datasets (owner_id, name, schema_name, setup_sql, tables) values (auth.uid(), trim(p_name), s, p_script, info) returning id into id_baru;
  return id_baru;
exception
  when sqlstate 'PT403' or sqlstate 'PT422' then raise;
  when query_canceled then raise exception using errcode = 'PT422', message = 'Dataset terlalu besar untuk dimuat.';
  when others then raise exception using errcode = 'PT422', message = 'Dataset gagal dimuat: ' || sqlerrm;
end $$;

create function public.hapus_dataset(p_dataset uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d record;
begin
  select * into d from public.datasets where id = p_dataset and owner_id = auth.uid();
  perform app.wajib(app.is_admin() and d.id is not null);
  if exists (select from public.questions where dataset_id = d.id) then raise exception using errcode = 'PT409', message = 'Dataset masih dipakai soal, jadi tidak bisa dihapus.'; end if;
  delete from public.datasets where id = d.id;
  execute format('drop schema %I cascade', d.schema_name);
end $$;

-- ---- Soal ----
create function public.uji_kunci(p_dataset uuid, p_query text) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $$
declare d record;
begin
  select * into d from public.datasets where id = p_dataset and owner_id = auth.uid();
  perform app.wajib(app.is_admin() and d.id is not null);
  return app.coba(d.schema_name, p_query);
end $$;

-- p: {id?, assignment_id, dataset_id, title, prompt, points, reference_sql?, compare_config, csv?: {columns, rows}, remove_csv?}
-- Bila kunci berubah dan sudah ada kiriman, semua kiriman soal itu dinilai ulang.
create function public.simpan_soal(p jsonb) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare lama public.questions; d record; kunci jsonb; dari_csv boolean := false; hasil jsonb; cfg jsonb := app.konfigurasi(p->'compare_config'); peringatan jsonb := '[]';
  ref text := nullif(trim(coalesce(p->>'reference_sql', '')), ''); id_soal uuid; s record; ulang int := 0;
begin
  perform app.wajib(app.pemilik_tugas((p->>'assignment_id')::uuid));
  select * into d from public.datasets where id = (p->>'dataset_id')::uuid and owner_id = auth.uid();
  if d.id is null then raise exception using errcode = 'PT422', message = 'Pilih dataset lebih dulu.'; end if;
  if trim(coalesce(p->>'title', '')) = '' or trim(coalesce(p->>'prompt', '')) = '' then raise exception using errcode = 'PT422', message = 'Judul dan teks soal wajib diisi.'; end if;
  if coalesce((p->>'points')::numeric, 0) <= 0 then raise exception using errcode = 'PT422', message = 'Poin harus lebih dari 0.'; end if;
  if p ? 'id' then
    select * into lama from public.questions where id = (p->>'id')::uuid and assignment_id = (p->>'assignment_id')::uuid for update;
    perform app.wajib(lama.id is not null);
  end if;
  if jsonb_typeof(p->'csv') = 'object' then kunci := p->'csv'; dari_csv := true;
  elsif lama.expected_from_csv and not coalesce((p->>'remove_csv')::boolean, false) then kunci := lama.expected_json; dari_csv := true; end if;
  if dari_csv and (jsonb_typeof(kunci->'rows') = 'array' and jsonb_typeof(kunci->'columns') = 'array' and jsonb_array_length(kunci->'columns') > 0 and jsonb_array_length(kunci->'rows') <= 1000) is not true then
    raise exception using errcode = 'PT422', message = 'CSV harus punya baris judul dan paling banyak 1.000 baris.';
  end if;
  if ref is not null then
    hasil := app.coba(d.schema_name, ref, true);
    if hasil ? 'error' then raise exception using errcode = 'PT422', message = 'Query referensi gagal: ' || (hasil->>'error'); end if;
    if (hasil->>'truncated')::boolean then raise exception using errcode = 'PT422', message = 'Hasil query referensi lebih dari 1.000 baris.'; end if;
    hasil := jsonb_build_object('columns', hasil->'columns', 'rows', hasil->'rows');
    if not dari_csv then kunci := hasil;
    elsif app.nilai(kunci, hasil, cfg)->>'status' <> 'benar' then peringatan := peringatan || '"Hasil query referensi berbeda dengan CSV. CSV yang dipakai sebagai kunci."'::jsonb; end if;
  end if;
  if kunci is null then raise exception using errcode = 'PT422', message = 'Isi query referensi atau unggah CSV output.'; end if;
  if jsonb_array_length(kunci->'rows') = 0 then peringatan := peringatan || '"Kunci jawaban tidak memiliki baris."'::jsonb; end if;

  insert into public.questions as q (id, assignment_id, dataset_id, title, prompt, reference_sql, expected_json, expected_from_csv, compare_config, points)
  values (coalesce(lama.id, gen_random_uuid()), (p->>'assignment_id')::uuid, d.id, trim(p->>'title'), p->>'prompt', ref, kunci, dari_csv, cfg, (p->>'points')::numeric)
  on conflict (id) do update set dataset_id = excluded.dataset_id, title = excluded.title, prompt = excluded.prompt, reference_sql = excluded.reference_sql,
    expected_json = excluded.expected_json, expected_from_csv = excluded.expected_from_csv, compare_config = excluded.compare_config, points = excluded.points
  returning q.id into id_soal;
  if lama.id is not null and (lama.expected_json, lama.compare_config, lama.dataset_id) is distinct from (kunci, cfg, d.id) then
    -- Kiriman yang dulu kena batas 5 detik dilewati: hasilnya tetap error.
    for s in select x.id, x.query_text from public.submissions x join public.evaluation_results e on e.submission_id = x.id where x.question_id = id_soal and e.exec_ms < 4900 loop
      perform app.simpan_hasil(s.id, app.evaluasi(id_soal, s.query_text, true)); ulang := ulang + 1;
    end loop;
  end if;
  return jsonb_build_object('id', id_soal, 'warnings', peringatan, 'reevaluated', ulang);
end $$;

-- ---- Nilai ----
create function public.rekap_nilai(p_assignment uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.wajib(app.pemilik_tugas(p_assignment));
  return jsonb_build_object('questions', (select coalesce(jsonb_agg(kode order by kode), '[]') from app.soal where assignment_id = p_assignment),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) order by r.full_name), '[]') from app.rekap(p_assignment) r));
end $$;

create function public.detail_kiriman(p_submission uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k record; q record; a record;
begin
  select * into k from app.kiriman where id = p_submission;
  select * into q from app.soal where id = k.question_id;
  select * into a from public.assignments where id = q.assignment_id;
  perform app.wajib(app.pemilik_tugas(a.id));
  return jsonb_build_object('id', k.id, 'name', (select full_name from public.profiles where id = k.student_id), 'nim', (select nim from public.profiles where id = k.student_id),
    'kode', q.kode, 'title', q.title, 'assignment_id', a.id, 'class_id', a.class_id, 'assignment', a.title,
    'attempt_no', k.attempt_no, 'max_attempts', a.max_attempts, 'submitted_at', k.submitted_at, 'exec_ms', k.exec_ms, 'query', k.query_text, 'score', k.score, 'status', k.status, 'system_score', k.system_score, 'system_status', k.system_status,
    'overridden', k.overridden, 'note', k.note, 'grader', k.grader, 'components', k.components, 'feedback', app.saring(k.feedback, 3), 'result', k.result_json,
    'expected', jsonb_build_object('columns', q.expected_json->'columns', 'total', jsonb_array_length(q.expected_json->'rows'), 'rows', jsonb_path_query_array(q.expected_json->'rows', '$[0 to 99]')),
    'attempts', (select jsonb_agg(jsonb_build_object('id', id, 'attempt_no', attempt_no) order by attempt_no) from public.submissions where question_id = k.question_id and student_id = k.student_id));
end $$;

create function public.ubah_nilai(p_submission uuid, p_score numeric, p_note text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.wajib((select app.pemilik_tugas(q.assignment_id) from public.submissions s join public.questions q on q.id = s.question_id where s.id = p_submission));
  if (p_score between 0 and 100) is not true then raise exception using errcode = 'PT422', message = 'Nilai harus antara 0 dan 100.'; end if;
  insert into public.score_overrides (submission_id, graded_by, new_score, note) values (p_submission, auth.uid(), p_score, trim(coalesce(p_note, '')));
end $$;

-- ============ Hak pakai fungsi ============
revoke execute on all functions in schema app from public;
grant usage, create on schema app to student_runner, dataset_loader; -- syarat pindah pemilik, dicabut lagi di bawah
alter function app.jalankan(text, text) owner to student_runner;
alter function app.muat_skrip(text, text) owner to dataset_loader;
revoke all on schema app from student_runner, dataset_loader;
grant usage on schema app to authenticated;
grant execute on function app.is_admin(), app.pemilik_kelas(uuid), app.pemilik_tugas(uuid), app.pengajar(uuid) to authenticated;
do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and proname in ('dashboard_mahasiswa', 'soal_mahasiswa', 'run_query', 'submit_query', 'riwayat', 'scoreboard',
    'beranda_dosen', 'kelas_dosen', 'ubah_mahasiswa', 'buat_dataset', 'hapus_dataset', 'uji_kunci', 'simpan_soal', 'rekap_nilai', 'detail_kiriman', 'ubah_nilai') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;
