import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mulai } from './lokal.js'

test('pendaftaran mandiri dan keanggotaan kelas', async () => {
  const l = await mulai(54397)
  try {
    for (const nama of ['0002_pendaftaran_mandiri.sql', '0003_pengajuan_dosen.sql']) {
      await l.postgres.query(await readFile(new URL('../supabase/migrations/' + nama, import.meta.url), 'utf8'))
    }
    const dosen = await l.akun('dosen@example.com', 'Dosen', null, 'admin')
    const [kelas] = await l.sebagai(dosen, "insert into public.classes(name) values ('Kelas A') returning id")
    const buat = async (email, metadata) => (await l.postgres.query(
      'insert into auth.users(email, raw_user_meta_data) values ($1, $2) returning id', [email, metadata],
    )).rows[0].id
    const m = await buat('m@example.com', { full_name: 'Mahasiswa', nim: '123', role: 'admin' })
    const d = await buat('baru@example.com', { full_name: 'Calon Dosen', requested_role: 'lecturer' })
    const profil = async id => (await l.postgres.query('select role, nim from public.profiles where id = $1', [id])).rows[0]
    assert.deepEqual(await profil(m), { role: 'student', nim: '123' })
    assert.equal((await profil(d)).role, 'pending')
    const tambah = (uid, email) => l.rpc(uid, 'tambah_mahasiswa_terdaftar', { p_class: kelas.id, p_email: email })
    assert.equal(await tambah(dosen, ' M@example.com '), 'ditambahkan')
    assert.equal(await tambah(dosen, 'm@example.com'), 'ada')
    await assert.rejects(tambah(m, 'm@example.com'), { code: 'PT403' })
    await assert.rejects(tambah(dosen, 'baru@example.com'), { code: 'PT403' })
    await assert.rejects(tambah(dosen, 'missing@example.com'), { code: 'PT404' })
  } finally { await l.berhenti() }
})
