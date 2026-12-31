import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mulai, TOKO } from './lokal.js'

let L, superadmin, dosen, rani, pendingBelum, pendingSiap, kelas, tugas, dataset, soal
const KUNCI = "select nama, kota from pelanggan where kota = 'Bekasi'"
const jam = (n) => new Date(Date.now() + n * 3600e3).toISOString()
const tolak = (janji, kode, pola = /./) => assert.rejects(janji, (e) => { assert.equal(e.code, kode, e.message); assert.match(e.message, pola); return true })

before(async () => {
  L = await mulai(54394)
  superadmin = await L.akun('superadmin@email.com', 'Super Admin', null, 'superadmin')
  dosen = await L.akun('dosen@email.com', 'Dr. Hendra', null, 'admin')
  rani = await L.akun('rani@email.com', 'Rani Putri', '202400003')
  const buatPending = async (email, nama, siap) => (await L.postgres.query(
    'insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3) returning id',
    [email, { full_name: nama, requested_role: 'lecturer' }, siap ? new Date() : null],
  )).rows[0].id
  pendingBelum = await buatPending('belum@email.com', 'Dosen Belum Verifikasi', false)
  pendingSiap = await buatPending('siap@email.com', 'Dosen Siap', true)
  ;[{ id: kelas }] = await L.sebagai(dosen, `insert into public.classes (name) values ('Basis Data A') returning id`)
  dataset = await L.rpc(dosen, 'buat_dataset', { p_name: 'Toko', p_tables: TOKO })
  ;[{ id: tugas }] = await L.sebagai(dosen, `insert into public.assignments (class_id, title, open_at, due_at) values ($1, 'Week 1', $2, $3) returning id`, [kelas, jam(-1), jam(3)])
  soal = (await L.rpc(dosen, 'simpan_soal', { p: { assignment_id: tugas, dataset_id: dataset, title: 'Pelanggan Bekasi', prompt: 'Tampilkan nama dan kota pelanggan Bekasi.', points: 30, reference_sql: KUNCI, compare_config: {} } })).id
  await L.sebagai(dosen, 'update public.assignments set published_at = now() where id = $1', [tugas])
})
after(() => L?.berhenti())

test('hanya superadmin yang bisa memakai API dan melihat semua kelas', async () => {
  const b = await L.rpc(superadmin, 'superadmin_beranda')
  assert.equal(b.pending, 2)
  assert.equal(b.kelas, 1)
  assert.equal(b.soal, 1)
  for (const uid of [dosen, rani]) {
    for (const [f, a] of [
      ['superadmin_beranda', {}],
      ['superadmin_daftar_pending', {}],
      ['superadmin_setujui_dosen', { p_id: pendingSiap }],
      ['superadmin_semua_kelas', {}],
      ['superadmin_kelas', { p_class: kelas }],
      ['superadmin_daftar_soal', {}],
      ['superadmin_arsipkan_soal', { p_question: soal, p_arsip: true }],
    ]) await tolak(L.rpc(uid, f, a), 'PT403')
  }
  await assert.rejects(L.sebagai(null, 'select public.superadmin_beranda()'), (e) => ['42501', 'PT403'].includes(e.code))
  assert.equal((await L.sebagai(superadmin, 'select * from public.classes')).length, 1)
  assert.equal((await L.sebagai(rani, 'select * from public.classes')).length, 0)
})

test('persetujuan dosen hanya setelah email terkonfirmasi', async () => {
  const daftar = await L.rpc(superadmin, 'superadmin_daftar_pending')
  assert.deepEqual(daftar.map((x) => x.email).sort(), ['belum@email.com', 'siap@email.com'])
  assert.equal(daftar.find((x) => x.email === 'belum@email.com').email_confirmed_at, null)
  await tolak(L.rpc(superadmin, 'superadmin_setujui_dosen', { p_id: pendingBelum }), 'PT422', /belum dikonfirmasi/)
  assert.equal((await L.postgres.query('select role from public.profiles where id = $1', [pendingBelum])).rows[0].role, 'pending')
  await L.rpc(superadmin, 'superadmin_setujui_dosen', { p_id: pendingSiap })
  assert.equal((await L.postgres.query('select role from public.profiles where id = $1', [pendingSiap])).rows[0].role, 'admin')
  await tolak(L.rpc(superadmin, 'superadmin_setujui_dosen', { p_id: pendingSiap }), 'PT422')
  assert.equal((await L.postgres.query("select count(*)::int n from public.superadmin_audit where action = 'setujui_dosen' and target_id = $1", [pendingSiap])).rows[0].n, 1)
})

test('superadmin mengatur anggota kelas lintas dosen', async () => {
  const semua = await L.rpc(superadmin, 'superadmin_semua_kelas')
  assert.equal(semua.length, 1)
  assert.equal(semua[0].owner_email, 'dosen@email.com')
  let detail = await L.rpc(superadmin, 'superadmin_kelas', { p_class: kelas })
  assert.deepEqual(detail.members, [])
  assert.deepEqual(detail.tersedia.map((x) => x.email), ['rani@email.com'])
  await L.rpc(superadmin, 'superadmin_tambah_anggota', { p_class: kelas, p_student: rani })
  await L.rpc(superadmin, 'superadmin_tambah_anggota', { p_class: kelas, p_student: rani })
  detail = await L.rpc(superadmin, 'superadmin_kelas', { p_class: kelas })
  assert.deepEqual(detail.members.map((x) => x.email), ['rani@email.com'])
  assert.deepEqual(detail.tersedia, [])
  await tolak(L.rpc(superadmin, 'superadmin_tambah_anggota', { p_class: kelas, p_student: dosen }), 'PT422', /Hanya akun mahasiswa/)
  await tolak(L.rpc(superadmin, 'superadmin_tambah_anggota', { p_class: '00000000-0000-0000-0000-000000000000', p_student: rani }), 'PT404')
  await L.rpc(superadmin, 'superadmin_keluarkan_anggota', { p_class: kelas, p_student: rani })
  detail = await L.rpc(superadmin, 'superadmin_kelas', { p_class: kelas })
  assert.deepEqual(detail.members, [])
  await tolak(L.rpc(dosen, 'superadmin_tambah_anggota', { p_class: kelas, p_student: rani }), 'PT403')
})

test('superadmin melihat, mencabut, dan memulihkan akses dosen', async () => {
  const dosenDua = await L.akun('dosen2@email.com', 'Dosen Dua', null, 'admin')
  await L.sebagai(dosenDua, `insert into public.classes (name) values ('Kelas Dua')`)
  await L.postgres.query("update auth.users set last_sign_in_at = now() where id = $1", [dosenDua])
  let daftar = await L.rpc(superadmin, 'superadmin_daftar_dosen')
  let item = daftar.find((x) => x.id === dosenDua)
  assert.deepEqual([item.role, item.classes, item.students, item.assignments], ['admin', 1, 0, 0])
  assert.ok(item.last_sign_in_at)
  for (const [f, a] of [['superadmin_daftar_dosen', {}], ['superadmin_cabut_dosen', { p_id: dosenDua }], ['superadmin_pulihkan_dosen', { p_id: dosenDua }]])
    await tolak(L.rpc(dosenDua, f, a), 'PT403')
  await L.rpc(superadmin, 'superadmin_cabut_dosen', { p_id: dosenDua })
  assert.equal((await L.postgres.query('select role from public.profiles where id = $1', [dosenDua])).rows[0].role, 'dicabut')
  await tolak(L.rpc(dosenDua, 'beranda_dosen'), 'PT403')
  daftar = await L.rpc(superadmin, 'superadmin_daftar_dosen')
  assert.equal(daftar.find((x) => x.id === dosenDua).role, 'dicabut')
  await tolak(L.rpc(superadmin, 'superadmin_cabut_dosen', { p_id: dosenDua }), 'PT404')
  await L.rpc(superadmin, 'superadmin_pulihkan_dosen', { p_id: dosenDua })
  assert.equal((await L.postgres.query('select role from public.profiles where id = $1', [dosenDua])).rows[0].role, 'admin')
  assert.ok((await L.rpc(dosenDua, 'beranda_dosen')).classes.some((x) => x.name === 'Kelas Dua'))
  assert.equal((await L.postgres.query("select count(*)::int n from public.superadmin_audit where action in ('cabut_dosen','pulihkan_dosen') and target_id = $1", [dosenDua])).rows[0].n, 2)
  await tolak(L.rpc(superadmin, 'superadmin_pulihkan_dosen', { p_id: dosenDua }), 'PT422')
})

test('superadmin menarik dan mengaktifkan kembali soal tanpa menghapus kiriman', async () => {
  await L.rpc(superadmin, 'superadmin_tambah_anggota', { p_class: kelas, p_student: rani })
  assert.equal((await L.rpc(rani, 'dashboard_mahasiswa'))[0].questions.length, 1)
  assert.equal((await L.rpc(rani, 'run_query', { p_question: soal, p_query: KUNCI })).rows.length, 2)
  await L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI })
  await tolak(L.rpc(dosen, 'superadmin_arsipkan_soal', { p_question: soal, p_arsip: true }), 'PT403')
  await L.rpc(superadmin, 'superadmin_arsipkan_soal', { p_question: soal, p_arsip: true })
  const daftar = await L.rpc(superadmin, 'superadmin_daftar_soal')
  assert.ok(daftar[0].archived_at)
  assert.equal(daftar[0].submissions, 1)
  assert.equal((await L.rpc(rani, 'dashboard_mahasiswa'))[0].questions.length, 0)
  await tolak(L.rpc(rani, 'soal_mahasiswa', { p_question: soal }), 'PT409', /ditarik/)
  await tolak(L.rpc(rani, 'run_query', { p_question: soal, p_query: KUNCI }), 'PT409', /ditarik/)
  await tolak(L.rpc(rani, 'submit_query', { p_question: soal, p_query: KUNCI }), 'PT409', /ditarik/)
  const rekap = await L.rpc(dosen, 'rekap_nilai', { p_assignment: tugas })
  assert.deepEqual(rekap.questions, [])
  assert.equal((await L.postgres.query('select count(*)::int n from public.submissions where question_id = $1', [soal])).rows[0].n, 1)
  await L.rpc(superadmin, 'superadmin_arsipkan_soal', { p_question: soal, p_arsip: false })
  assert.equal((await L.rpc(rani, 'dashboard_mahasiswa'))[0].questions.length, 1)
  assert.equal((await L.rpc(rani, 'run_query', { p_question: soal, p_query: KUNCI })).rows.length, 2)
})
