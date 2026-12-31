import test from 'node:test'
import assert from 'node:assert/strict'
import { jenisAkses, pendaftaranTersamarkan } from '../src/akses.js'

test('akses hanya diberikan kepada role yang dikenal', () => {
  assert.equal(jenisAkses('student'), 'mahasiswa')
  assert.equal(jenisAkses('admin'), 'dosen')
  assert.equal(jenisAkses('superadmin'), 'superadmin')
  assert.equal(jenisAkses('pending'), 'menunggu')
  assert.equal(jenisAkses('dicabut'), 'dicabut')
  for (const role of [undefined, null, '', 'lecturer', 'unknown']) {
    assert.equal(jenisAkses(role), 'ditolak')
  }
})

test('respons pendaftaran dengan identities kosong tidak dianggap berhasil', () => {
  assert.equal(pendaftaranTersamarkan({ identities: [] }), true)
  assert.equal(pendaftaranTersamarkan({ identities: [{ provider: 'email' }] }), false)
  assert.equal(pendaftaranTersamarkan(undefined), false)
})
