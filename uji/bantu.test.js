import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bacaCsv, tulisCsv, tebakJenis, namaSql, sisaWaktu, keInput, dariInput } from '../src/bantu.js'

test('baca CSV: kutip, pemisah, BOM, kosong', () => {
  assert.deepEqual(bacaCsv('\uFEFFnim,nama\r\n1,"Putri, Rani"\r\n2,"a ""b"""\r\n'), { columns: ['nim', 'nama'], rows: [['1', 'Putri, Rani'], ['2', 'a "b"']] })
  assert.deepEqual(bacaCsv('a;b\n1,5;\n1,2,3;x\n').rows, [['1.5', null], ['1,2,3', 'x']])
  assert.deepEqual(bacaCsv('a\tb\n1\t2').rows, [['1', '2']])
  assert.deepEqual(bacaCsv('a,b\n"baris\nbaru",2\n\n').rows, [['baris\nbaru', '2']])
  assert.throws(() => bacaCsv('a,b\n1,2\n1'), /Baris 3 punya 1 kolom/)
  assert.throws(() => bacaCsv('  \n'), /kosong/)
})
test('tulis CSV bisa dibaca lagi dan menahan rumus', () => {
  assert.deepEqual(bacaCsv(tulisCsv([['n', 'x'], ['a,"b"', 93.3]])).rows, [['a,"b"', '93.3']])
  assert.match(tulisCsv([['=1+1', -5]]), /'=1\+1,-5/)
})
test('tebak jenis kolom', () => {
  assert.deepEqual([['1', null, '-2'], ['1.5', '2'], ['2027-01-11'], ['true', 'false'], ['007'], [null], ['1', 'x']].map(tebakJenis), ['bigint', 'numeric', 'date', 'boolean', 'text', 'text', 'text'])
  assert.deepEqual(['Nama Pelanggan', '2 total', '***'].map(namaSql), ['nama_pelanggan', '_2_total', 'kolom'])
})
test('sisa waktu dan tanggal', () => {
  const dari = (menit) => sisaWaktu(menit * 60000, 0)
  assert.deepEqual([134, 60, 59, 1, 0, -5, 1440, 1500].map(dari), ['2 jam 14 menit', '1 jam', '59 menit', '1 menit', null, null, '1 hari', '1 hari 1 jam'])
  assert.equal(dariInput(keInput('2027-01-12T01:00:00.000Z')), '2027-01-12T01:00:00.000Z')
})
