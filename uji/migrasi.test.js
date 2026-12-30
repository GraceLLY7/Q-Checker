import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mulai } from './lokal.js'

test('rerun 0002 setelah 0003 tidak menurunkan peran dosen', async () => {
  const l = await mulai(54398)
  try {
    const baca = (nama) => readFile(new URL('../supabase/migrations/' + nama, import.meta.url), 'utf8')
    const sql0002 = await baca('0002_pendaftaran_mandiri.sql')
    const sql0003 = await baca('0003_pengajuan_dosen.sql')
    await l.postgres.query(sql0002)
    await l.postgres.query(sql0003)

    const buat = async (email, meta) => (await l.postgres.query(
      'insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [email, meta],
    )).rows[0].id
    const profil = async (id) => (await l.postgres.query(
      'select email, full_name, nim, role from public.profiles where id = $1', [id],
    )).rows[0]

    const admin = await buat('admin@example.com', { full_name: 'Admin' })
    await l.postgres.query("update public.profiles set role = 'admin' where id = $1", [admin])
    const dosenLama = await buat('dosen-lama@example.com', { full_name: 'Dosen Lama', requested_role: 'lecturer' })
    const mhsLama = await buat('mhs-lama@example.com', { full_name: 'Mahasiswa Lama', nim: '111' })
    const sebelum = { admin: await profil(admin), pending: await profil(dosenLama), student: await profil(mhsLama) }
    assert.deepEqual(Object.values(sebelum).map((p) => p.role), ['admin', 'pending', 'student'])

    await l.postgres.query(sql0002) // rerun setelah 0003

    const dosenBaru = await buat('dosen-baru@example.com', { full_name: 'Dosen Baru', requested_role: 'lecturer' })
    const mhsBaru = await buat('mhs-baru@example.com', { full_name: 'Mahasiswa Baru', nim: '222' })
    assert.deepEqual(await profil(dosenBaru), { email: 'dosen-baru@example.com', full_name: 'Dosen Baru', nim: null, role: 'pending' })
    assert.deepEqual(await profil(mhsBaru), { email: 'mhs-baru@example.com', full_name: 'Mahasiswa Baru', nim: '222', role: 'student' })
    assert.deepEqual(await profil(admin), sebelum.admin)
    assert.deepEqual(await profil(dosenLama), sebelum.pending)
    assert.deepEqual(await profil(mhsLama), sebelum.student)
  } finally { await l.berhenti() }
})
