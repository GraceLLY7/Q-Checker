import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mulai, TOKO } from './lokal.js'

let L, dosen, dosen2, rani, bagas, kelas, tugas, dataset, soal
const KUNCI = 'select nama, kota from pelanggan where kota = \'Bekasi\''
const jam = (n) => new Date(Date.now() + n * 3600e3).toISOString()
const isi = (x = {}) => ({ p: { assignment_id: tugas, dataset_id: dataset, title: 'Pelanggan Bekasi', prompt: 'Tampilkan nama dan kota.', points: 30, reference_sql: KUNCI, compare_config: {}, ...x } })
const jeda = () => L.postgres.query(`update public.submissions set submitted_at = submitted_at - interval '10 seconds'`)
const tolak = (janji, kode, pola = /./) => assert.rejects(janji, (e) => { assert.equal(e.code, kode, e.message); assert.match(e.message, pola); return true })

before(async () => {
  L = await mulai(54391)
  dosen = await L.akun('dosen@email.com', 'Hendra', null, 'admin')
  dosen2 = await L.akun('lain@email.com', 'Lain', null, 'admin')
  rani = await L.akun('rani@email.com', 'Rani Putri', '202400003')
  bagas = await L.akun('bagas@email.com', 'Bagas Pratama', '202400001')
  ;[{ id: kelas }] = await L.sebagai(dosen, `insert into public.classes (name) values ('Kelas A') returning id`)
  await L.postgres.query('insert into public.enrollments (class_id, student_id) values ($1, $2), ($1, $3)', [kelas, rani, bagas])
  ;[{ id: tugas }] = await L.sebagai(dosen, `insert into public.assignments (class_id, title, open_at, due_at, max_attempts) values ($1, 'Week 1', $2, $3, 4) returning id`, [kelas, jam(-1), jam(5)])
  dataset = await L.rpc(dosen, 'buat_dataset', { p_name: 'Toko', p_tables: TOKO })
  await tolak(L.sebagai(dosen, 'update public.assignments set published_at = now() where id = $1', [tugas]), 'PT422', /minimal satu soal/)
  soal = (await L.rpc(dosen, 'simpan_soal', isi())).id
})
after(() => L?.berhenti())

// ---- Golden set evaluator: PRD 5.4.3 dan 5.4.2 ----
const tabel = (columns, ...rows) => ({ columns, rows })
const lima = tabel(['id', 'nama', 'total'], [1, 'Ani', 10], [2, 'Budi', 20], [3, 'Citra', 30], [4, 'Dewi', 40], [5, 'Eko', 50])
const empat = tabel(lima.columns, ...lima.rows.slice(0, 4))
const golden = [
  ['persis sama', lima, lima, {}, 100, 'benar'],
  ['satu baris kurang', lima, empat, {}, 84, 'mendekati'],
  ['satu kolom kurang', lima, tabel(['id', 'nama'], ...lima.rows.map((r) => r.slice(0, 2))), {}, 93.3, 'mendekati'],
  ['WHERE terlewat', empat, tabel(lima.columns, ...empat.rows, ...[6, 7, 8, 9, 10, 11].map((i) => [i, 'x', i])), {}, 52, 'mendekati'],
  ['hanya 1 baris cocok', lima, tabel(lima.columns, lima.rows[0], ...[6, 7, 8, 9].map((i) => [i, 'x', i])), {}, 44, 'salah'],
  ['urutan kolom dan baris beda', lima, tabel(['total', 'id', 'nama'], ...lima.rows.map(([a, b, c]) => [c, a, b]).reverse()), {}, 100, 'benar'],
  ['urutan baris wajib', lima, tabel(lima.columns, ...[...lima.rows].reverse()), { ordered: true }, 44, 'salah'],
  ['urutan baris wajib dan benar', lima, lima, { ordered: true }, 100, 'benar'],
  ['urutan kolom wajib', lima, tabel(['nama', 'id', 'total'], ...lima.rows.map(([a, b, c]) => [b, a, c])), { ignore_column_order: false }, 84, 'mendekati'],
  ['alias beda, cocokkan posisi', lima, tabel(['a', 'b', 'c'], ...lima.rows), { match_columns_by: 'position' }, 100, 'benar'],
  ['alias beda, cocokkan nama', lima, tabel(['a', 'b', 'c'], ...lima.rows), {}, 10, 'salah'],
  ['kolom duplikat kunci 2 hasil 1', tabel(['a', 'a'], [1, 2]), tabel(['a'], [1]), {}, 90, 'mendekati'],
  ['kolom duplikat lengkap', tabel(['a', 'a'], [1, 2]), tabel(['a', 'a'], [1, 2]), {}, 100, 'benar'],
  ['kolom duplikat isi salah', tabel(['a', 'a'], [1, 2]), tabel(['a'], [2]), {}, 20, 'salah'],
  ['urutan kolom wajib dengan nama duplikat', tabel(['a', 'a'], [1, 2]), tabel(['a', 'a'], [1, 2]), { ignore_column_order: false }, 100, 'benar'],
  ['nama kolom beda huruf besar', lima, tabel(['ID', 'Nama', 'TOTAL'], ...lima.rows), {}, 100, 'benar'],
  ['nilai beda huruf besar', tabel(['n'], ['Ani']), tabel(['n'], ['ANI']), {}, 30, 'salah'],
  ['huruf besar diabaikan', tabel(['n'], ['Ani']), tabel(['n'], ['ANI']), { case_sensitive_values: false }, 100, 'benar'],
  ['spasi tepi', tabel(['n'], ['Ani']), tabel(['n'], [' Ani ']), {}, 100, 'benar'],
  ['spasi tepi dihitung', tabel(['n'], ['Ani']), tabel(['n'], [' Ani ']), { trim_whitespace: false }, 30, 'salah'],
  ['dalam toleransi', tabel(['x'], [1.5], [2.5]), tabel(['x'], [2.5009], [1.5]), {}, 100, 'benar'],
  ['tepat di batas toleransi', tabel(['x'], [1]), tabel(['x'], [1.001]), {}, 100, 'benar'],
  ['di luar toleransi', tabel(['x'], [1]), tabel(['x'], [1.0011]), {}, 30, 'salah'],
  ['1.50 dari CSV = 1.5', tabel(['x'], ['1.50']), tabel(['x'], [1.5]), { numeric_tolerance: 0 }, 100, 'benar'],
  ['baris kembar dihitung', tabel(['x'], ['a'], ['a'], ['b']), tabel(['x'], ['a'], ['b'], ['b']), {}, 76.7, 'mendekati'],
  ['NULL beda dengan teks kosong', tabel(['x'], [null]), tabel(['x'], ['']), {}, 30, 'salah'],
  ['NULL sama dengan NULL', tabel(['x'], [null]), tabel(['x'], [null]), {}, 100, 'benar'],
  ['keduanya kosong', tabel(['x']), tabel(['x']), {}, 100, 'benar'],
  ['hasil kosong', lima, tabel(lima.columns), {}, 20, 'salah'],
]
test('golden set evaluator', async (t) => {
  for (const [nama, kunci, hasil, cfg, skor, status] of golden) await t.test(nama, async () => {
    const { rows: [{ h }] } = await L.postgres.query('select app.nilai($1, $2, app.konfigurasi($3)) h', [kunci, hasil, cfg])
    assert.deepEqual([h.score, h.status], [skor, status])
  })
})

test('1.000 baris angka yang semuanya meleset tetap cepat dinilai', async () => {
  const k = tabel(['a', 'b'], ...Array.from({ length: 1000 }, (_, i) => [i, 1])), m = tabel(['a', 'b'], ...Array.from({ length: 1000 }, (_, i) => [i, 2]))
  const t = Date.now()
  await L.postgres.query('select app.nilai($1, $2, app.konfigurasi(null))', [k, m])
  assert.ok(Date.now() - t < 2500, `${Date.now() - t} ms`)
})

test('umpan balik mengikuti tingkat', async () => {
  const { rows: [{ h }] } = await L.postgres.query('select app.nilai($1, $2, app.konfigurasi(null)) h', [lima, empat])
  const saring = async (n) => (await L.postgres.query('select app.saring($1, $2) s', [JSON.stringify(h.feedback), n])).rows[0].s
  assert.deepEqual(await saring(0), [])
  assert.equal((await saring(1))[0].message, 'Jumlah baris tidak sesuai.')
  assert.equal((await saring(2))[0].message, 'Hasil Anda 4 baris, diharapkan 5 baris.')
  assert.equal((await saring(2)).some((f) => f.expected), false)
  assert.deepEqual((await saring(3)).find((f) => f.expected).expected, [[5, 'Eko', 50]])
})

// ---- Sandbox: PRD 7.3 ----
test('sandbox menolak semua jalan keluar', async (t) => {
  const uji = (sql) => L.rpc(dosen, 'uji_kunci', { p_dataset: dataset, p_query: sql })
  const langsung = async (sql) => (await L.postgres.query('select app.jalankan(schema_name, $2) h from public.datasets where id = $1', [dataset, sql])).rows[0].h
  for (const sql of ['drop table pelanggan', 'delete from pelanggan', 'select 1; drop table pelanggan', `update pelanggan set nama = 'x'`, `with x as (delete from pelanggan returning *) select * from x`,
    'select * from public.questions', 'select * from auth.users', 'select * from app.kiriman', 'select pg_sleep(1)', `select set_config('a.b','c',false)`, 'select * from pg_roles', 'select * from pg_catalog.pg_class',
    'select * from U&"\\0070g_roles"', `select query_to_xml('select 1',true,true,'')`, 'select * from information_schema.tables', 'select nama into baru from pelanggan', 'selec 1', '', '  \n ', 'copy pelanggan to stdout'])
    await t.test(sql || '(kosong)', async () => { const h = await uji(sql); assert.ok(h.error, JSON.stringify(h)) })
  // Tanpa lapisan pemeriksaan kata, hak role dan read-only tetap menahan.
  for (const sql of ['select * from public.questions', 'select * from auth.users', 'select app.is_admin()', '1) x; drop table pelanggan; --', `select set_config('role','postgres',true)`, 'select 1) isi) q on true; delete from pelanggan; --'])
    await t.test('langsung: ' + sql, () => assert.rejects(langsung(sql)))
  assert.equal((await uji('select count(*) n from pelanggan')).rows[0][0], 5)
})

test('query sah berjalan', async () => {
  const uji = (sql) => L.rpc(dosen, 'uji_kunci', { p_dataset: dataset, p_query: sql })
  assert.deepEqual((await uji('select nama from pelanggan where id > 99')).columns, ['nama'])
  assert.deepEqual((await uji('select nama from pelanggan where id > 99')).rows, [])
  assert.deepEqual((await uji('select nama from pelanggan order by nama desc limit 2; -- selesai')).rows, [['Eko'], ['Dewi']])
  assert.deepEqual((await uji(`select ';--' as x`)).rows, [[';--']])
  assert.deepEqual((await uji(`with t as (select sum(total) s from pesanan) select s from t`)).rows, [[459000]])
  assert.deepEqual((await uji('select a.id, b.id from pelanggan a join pesanan b on b.pelanggan_id = a.id order by b.id limit 1')).columns, ['id', 'id'])
  const banyak = await uji('select generate_series(1, 5000) n')
  assert.deepEqual([banyak.rows.length, banyak.truncated], [1000, true])
  assert.match((await uji('select nma from pelanggan')).error, /column "nma" does not exist/)
})

// ---- Alur kiriman ----
test('alur mahasiswa: jalankan, kirim, jatah, tutup', async () => {
  await tolak(L.rpc(rani, 'soal_mahasiswa', { p_question: soal }), 'PT403')
  assert.deepEqual(await L.rpc(rani, 'dashboard_mahasiswa'), [])
  await L.sebagai(dosen, 'update public.assignments set published_at = now() where id = $1', [tugas])
  const s = await L.rpc(rani, 'soal_mahasiswa', { p_question: soal })
  assert.equal(s.used, 0); assert.equal(s.tables.length, 2); assert.equal(s.tables[0].rows.length, 3)
  for (const rahasia of ['reference_sql', 'expected_json']) assert.equal(JSON.stringify(s).includes(rahasia), false)

  assert.equal((await L.rpc(rani, 'run_query', { p_question: soal, p_query: KUNCI })).rows.length, 2)
  assert.equal((await L.rpc(rani, 'soal_mahasiswa', { p_question: soal })).used, 0)

  const h1 = await L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI.replace('nama, kota', 'kota, nama') })
  assert.deepEqual([h1.status, h1.score, h1.attempts_left], ['benar', 100, 3])
  await tolak(L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI }), 'PT429')
  await jeda()
  const h2 = await L.rpc(rani, 'submit_query', { p_question: soal, p_query: 'drop table pelanggan' })
  assert.deepEqual([h2.status, h2.score, h2.attempts_left], ['error', 0, 2])
  await jeda()
  // Dua tab mengirim bersamaan: hanya satu yang masuk.
  const balapan = await Promise.allSettled([1, 2, 3].map(() => L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI + ' limit 1' })))
  assert.equal(balapan.filter((x) => x.status === 'fulfilled').length, 1)
  await jeda()
  await L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI })
  await jeda()
  await tolak(L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI }), 'PT409', /habis/)
  assert.equal((await L.rpc(rani, 'soal_mahasiswa', { p_question: soal })).answer.score, 100)
  assert.equal((await L.rpc(rani, 'riwayat', { p_question: soal })).attempts.length, 4)
})

test('query lebih dari 5 detik dihentikan dan tercatat Error', async () => {
  const t = Date.now()
  const h = await L.rpc(bagas, 'submit_query', { p_question: soal, p_query: 'select count(*) from generate_series(1,100000) a, generate_series(1,100000) b' })
  assert.equal(h.status, 'error'); assert.match(h.feedback[0].message, /5 detik/)
  assert.ok(Date.now() - t < 7000)
})

test('kunci berubah: kiriman dinilai ulang', async () => {
  const h = await L.rpc(dosen, 'simpan_soal', isi({ id: soal, reference_sql: KUNCI + ' and id = 1' }))
  assert.equal(h.reevaluated, 4)
  assert.equal((await L.rpc(rani, 'riwayat', { p_question: soal })).attempts.at(-1).status, 'mendekati')
  await L.rpc(dosen, 'simpan_soal', isi({ id: soal }))
  assert.equal((await L.rpc(dosen, 'simpan_soal', isi({ id: soal }))).reevaluated, 0)
  await tolak(L.rpc(dosen, 'simpan_soal', isi({ id: soal, reference_sql: 'select x from pelanggan' })), 'PT422', /Query referensi gagal/)
  const csv = await L.rpc(dosen, 'simpan_soal', isi({ title: 'CSV', csv: { columns: ['nama', 'kota'], rows: [['Ani', 'Bekasi']] } }))
  assert.match(csv.warnings[0], /berbeda dengan CSV/)
  await L.sebagai(dosen, 'delete from public.questions where id = $1', [csv.id])
})

test('nilai diubah dosen dan scoreboard', async () => {
  const r = await L.rpc(dosen, 'rekap_nilai', { p_assignment: tugas })
  const b = r.rows.find((x) => x.nim === '202400001')
  await tolak(L.rpc(dosen, 'ubah_nilai', { p_submission: b.cells[0].submission_id, p_score: 101, p_note: '' }), 'PT422')
  await L.rpc(dosen, 'ubah_nilai', { p_submission: b.cells[0].submission_id, p_score: 60, p_note: 'Logika benar.' })
  const d = await L.rpc(dosen, 'detail_kiriman', { p_submission: b.cells[0].submission_id })
  assert.deepEqual([d.score, d.status, d.system_score], [60, 'mendekati', 0])
  const papan = await L.rpc(bagas, 'scoreboard', { p_assignment: tugas })
  assert.deepEqual(papan.rows.map((x) => [x.rank, x.name, x.me, x.total]), [[1, 'Rani Putri', false, 100], [2, 'Bagas Pratama', true, 60]])
  assert.equal(JSON.stringify(papan).includes('2024'), false)
})

test('setelah ditutup: kirim ditolak, jawaban tampil', async () => {
  await L.sebagai(dosen, 'update public.assignments set due_at = now() where id = $1', [tugas])
  await jeda()
  await tolak(L.rpc(bagas, 'submit_query', { p_question: soal, p_query: KUNCI }), 'PT409', /ditutup/)
  assert.equal((await L.rpc(bagas, 'soal_mahasiswa', { p_question: soal })).answer.note, 'Logika benar.')
})

test('ubah data mahasiswa', async () => {
  await L.rpc(dosen, 'ubah_mahasiswa', { p_student: bagas, p_name: 'Bagas P', p_nim: '202400009' })
  await tolak(L.rpc(dosen, 'ubah_mahasiswa', { p_student: bagas, p_name: 'Bagas', p_nim: '202400003' }), 'PT409', /NIM/)
  await tolak(L.rpc(dosen2, 'ubah_mahasiswa', { p_student: bagas, p_name: 'X', p_nim: null }), 'PT403')
  await tolak(L.rpc(rani, 'ubah_mahasiswa', { p_student: rani, p_name: 'X', p_nim: null }), 'PT403')
})

// ---- Uji akses silang ----
test('mahasiswa dan dosen lain tidak bisa membaca atau mengubah', async (t) => {
  for (const [nama, uid] of [['mahasiswa', rani], ['dosen lain', dosen2], ['tanpa login', null]]) await t.test(nama, async () => {
    for (const x of ['questions', 'datasets', 'assignments', 'classes', 'enrollments', 'submissions', 'evaluation_results', 'score_overrides']) {
      const baris = await L.sebagai(uid, `select * from public.${x}`).catch((e) => { assert.equal(e.code, '42501'); return [] })
      assert.equal(baris.length, 0, x)
    }
    for (const [f, a] of [['rekap_nilai', { p_assignment: tugas }], ['kelas_dosen', { p_class: kelas }], ['simpan_soal', isi()], ['uji_kunci', { p_dataset: dataset, p_query: 'select 1' }], ['hapus_dataset', { p_dataset: dataset }]])
      await assert.rejects(L.rpc(uid, f, a), (e) => ['PT403', '42501'].includes(e.code), f)
  })
  await assert.rejects(L.sebagai(rani, `update public.profiles set role = 'admin' where id = $1`, [rani]))
  assert.equal((await L.sebagai(rani, 'select * from public.profiles')).length, 1)
  await assert.rejects(L.sebagai(rani, `insert into public.classes (name) values ('x')`))
  await assert.rejects(L.sebagai(rani, `select app.evaluasi($1, 'select 1')`, [soal]), { code: '42501' })
  await assert.rejects(L.sebagai(dosen, `insert into public.enrollments (class_id, student_id) values ($1, $2)`, [kelas, dosen2]), { code: '42501' })
  // Dosen tidak bisa memindahkan tugasnya ke kelas dosen lain.
  const [k2] = await L.sebagai(dosen2, `insert into public.classes (name) values ('B') returning id`)
  await assert.rejects(L.sebagai(dosen, 'update public.assignments set class_id = $1 where id = $2', [k2.id, tugas]), { code: '42501' })
})

test('dataset dari skrip SQL', async () => {
  const buat = (s) => L.rpc(dosen, 'buat_dataset', { p_name: 'Skrip', p_script: s })
  const id = await buat(`create table buku (id int primary key, judul varchar(50)); -- catatan; dengan titik koma\ninsert into buku values (1, 'A; B'), (2, 'It''s');`)
  const [d] = await L.sebagai(dosen, 'select * from public.datasets where id = $1', [id])
  assert.deepEqual(d.tables[0].rows, [[1, 'A; B'], [2, "It's"]])
  assert.equal((await L.rpc(dosen, 'uji_kunci', { p_dataset: id, p_query: 'select * from buku' })).rows.length, 2)
  await tolak(buat('drop table x'), 'PT422', /hanya boleh/)
  await tolak(buat('create table x as select * from public.profiles'), 'PT422', /permission denied/)
  const { rows: [lain] } = await L.postgres.query('select schema_name from public.datasets where id = $1', [id])
  await tolak(buat(`insert into ${lain.schema_name}.buku values (3, 'x')`), 'PT422', /permission denied/)
  await L.rpc(dosen, 'hapus_dataset', { p_dataset: id })
  await tolak(L.rpc(dosen, 'hapus_dataset', { p_dataset: dataset }), 'PT409', /masih dipakai/)
})
