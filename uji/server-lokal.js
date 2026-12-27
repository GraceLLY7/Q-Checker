// Supabase tiruan untuk mencoba website tanpa internet: npm run dev:lokal, lalu npm run dev -- --mode lokal
// Hanya untuk pengembangan. Data hilang saat dihentikan.
import { createServer } from 'node:http'
import { createHmac, randomBytes } from 'node:crypto'
import { registerHooks } from 'node:module'
import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { mulai, TOKO } from './lokal.js'

const PORT = 54321, URL_LOKAL = `http://127.0.0.1:${PORT}`, RAHASIA = randomBytes(32).toString('hex')
const L = await mulai(54392)
for (const nama of ['0002_pendaftaran_mandiri.sql', '0003_pengajuan_dosen.sql']) {
  await L.postgres.query(await readFile(new URL('../supabase/migrations/' + nama, import.meta.url), 'utf8'))
}

/* ---- Data contoh. Password semua akun: coba-lokal ---- */
const SANDI = 'coba-lokal'
const dosen = await L.akun('dosen@email.com', 'Dr. Hendra', null, 'admin', SANDI)
const mhs = []
for (const [i, n] of ['Bagas Pratama', 'Maya Anggraini', 'Rani Putri', 'Sinta Lestari', 'Yoga Saputra'].entries()) mhs.push(await L.akun(`${n.split(' ')[0].toLowerCase()}@email.com`, n, `20240000${i + 1}`, 'student', SANDI))
const satu = async (sql, p) => (await L.sebagai(dosen, sql, p))[0].id
const kelas = await satu(`insert into public.classes (name) values ('Basis Data, kelas A') returning id`)
await satu(`insert into public.classes (name) values ('Basis Data, kelas B') returning id`)
for (const m of mhs) await L.postgres.query('insert into public.enrollments (class_id, student_id) values ($1, $2)', [kelas, m])
const toko = await L.rpc(dosen, 'buat_dataset', { p_name: 'Toko sederhana', p_tables: TOKO })
const jam = (n) => new Date(Date.now() + n * 36e5).toISOString()
const buatTugas = (judul, buka, tutup) => satu('insert into public.assignments (class_id, title, open_at, due_at) values ($1, $2, $3, $4) returning id', [kelas, judul, buka, tutup])
const LEFT = `SELECT p.nama, COALESCE(SUM(o.total), 0) AS total\nFROM pelanggan p\nLEFT JOIN pesanan o ON o.pelanggan_id = p.id\nGROUP BY p.nama;`
const JOIN = `SELECT p.nama, SUM(o.total) AS total\nFROM pelanggan p\nJOIN pesanan o ON o.pelanggan_id = p.id\nGROUP BY p.nama;`
const SOAL = [['Pelanggan dari Bekasi', 'Tampilkan nama dan kota pelanggan dari Bekasi.', 30, `SELECT nama, kota\nFROM pelanggan\nWHERE kota = 'Bekasi';`],
  ['Total belanja tiap pelanggan', 'Tampilkan nama semua pelanggan beserta total belanjanya. Pelanggan yang belum pernah memesan tetap ditampilkan dengan total 0.\n\nBeri nama kolom: nama, total.', 40, LEFT],
  ['Pesanan terbesar', 'Tampilkan id dan total dari pesanan terbesar.', 30, 'SELECT id, total\nFROM pesanan\nORDER BY total DESC\nLIMIT 1;']]
const isiTugas = async (t, soal) => { const ids = []; for (const [title, prompt, points, reference_sql] of soal) ids.push((await L.rpc(dosen, 'simpan_soal', { p: { assignment_id: t, dataset_id: toko, title, prompt, points, reference_sql, compare_config: {} } })).id); await L.sebagai(dosen, 'update public.assignments set published_at = now() where id = $1', [t]); return ids }
const kirim = async (m, q, sql) => { await L.postgres.query(`update public.submissions set submitted_at = submitted_at - interval '4 minutes'`); return L.rpc(mhs[m], 'submit_query', { p_question: q, p_query: sql }) }
const w1 = await buatTugas('Week 1: JOIN dan agregasi', jam(-72), jam(2.25)), [A, B, C] = await isiTugas(w1, SOAL)
const w0 = await buatTugas('Week 0: Pemanasan', jam(-200), jam(1)), [D] = await isiTugas(w0, SOAL.slice(1, 2))
await kirim(2, D, JOIN)
await L.rpc(dosen, 'ubah_nilai', { p_submission: (await L.rpc(dosen, 'rekap_nilai', { p_assignment: w0 })).rows.find((r) => r.student_id === mhs[2]).cells[0].submission_id, p_score: 90, p_note: 'Logika sudah benar, hanya kurang LEFT JOIN.' })
await L.sebagai(dosen, `update public.assignments set due_at = now() where id = $1`, [w0])
for (const q of [[0, A, SOAL[0][3]], [0, B, LEFT], [0, C, 'SELECT total FROM pesanan ORDER BY total DESC LIMIT 1'], [1, A, 'SELEC nama FROM pelanggan'], [1, B, JOIN], [3, A, SOAL[0][3]], [3, B, JOIN], [3, C, SOAL[2][3]], [4, B, 'SELECT nama, 0 AS total FROM pelanggan'], [2, B, 'SELEC nama, total FROM pelanggan;'], [2, B, JOIN]]) await kirim(...q)
await satu(`insert into public.assignments (class_id, title) values ($1, 'Week 2: Subquery dan CTE') returning id`, [kelas])

/* ---- Fungsi server dijalankan dari berkas aslinya ---- */
let fungsi
registerHooks({ resolve: (s, c, lanjut) => lanjut(s.startsWith('npm:@supabase/supabase-js') ? '@supabase/supabase-js' : s, c) })
globalThis.Deno = { serve: (f) => { fungsi = f }, env: { get: (k) => ({ SUPABASE_URL: URL_LOKAL, SUPABASE_SECRET_KEYS: JSON.stringify({ default: RAHASIA }) })[k] } }
await import('../supabase/functions/kelola-mahasiswa/index.ts')

/* ---- Auth ---- */
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
const tanda = (s) => createHmac('sha256', RAHASIA).update(s).digest('base64url')
const token = (id) => { const s = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}`; return `${s}.${tanda(s)}` }
const idDari = (t = '') => { const [a, b, c] = t.split('.'); return c && tanda(`${a}.${b}`) === c ? JSON.parse(Buffer.from(b, 'base64url')).sub : null }
const pengguna = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {} })
const cariUser = async (kolom, v) => (await L.postgres.query(`select * from auth.users where ${kolom} = $1`, [v])).rows[0]
const sesi = (u) => ({ access_token: token(u.id), refresh_token: token(u.id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: pengguna(u) })
const galat = (status, code, message) => Object.assign(new Error(message), { status, code })

async function auth(jalur, req, isi, uid, q) {
  if (jalur === 'signup') {
    const email = String(isi.email ?? '').trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(email) || String(isi.password ?? '').length < 8) {
      throw galat(422, 'validation_failed', 'Email atau password tidak valid.')
    }
    if (await cariUser('email', email)) throw galat(422, 'user_already_exists', 'Email sudah terdaftar.')
    const { rows: [u] } = await L.postgres.query(
      'insert into auth.users(email, raw_user_meta_data, sandi) values ($1, $2, $3) returning *',
      [email, isi.data ?? {}, isi.password],
    )
    return sesi(u)
  }
  if (jalur === 'token') {
    const u = q.get('grant_type') === 'password' ? await cariUser('email', isi.email) : await cariUser('id', idDari(isi.refresh_token))
    if (!u || (isi.password !== undefined && u.sandi !== isi.password)) throw galat(400, 'invalid_credentials', 'Invalid login credentials')
    return sesi(u)
  }
  if (jalur === 'logout' || jalur === 'recover') return {}
  if (jalur.startsWith('admin/users')) {
    if (uid !== 'service') throw galat(403, 'not_admin', 'Dilarang')
    if (req.method === 'POST') return pengguna(await cariUser('id', await L.akun(isi.email, isi.user_metadata.full_name, isi.user_metadata.nim, 'student', isi.password)))
    uid = jalur.split('/')[2]
  }
  if (!uid) throw galat(401, 'no_authorization', 'Belum masuk')
  if (isi?.password) await L.postgres.query('update auth.users set sandi = $1 where id = $2', [isi.password, uid])
  return pengguna(await cariUser('id', uid))
}

/* ---- PostgREST, hanya bagian yang dipakai website ---- */
const K = pg.escapeIdentifier
async function tabel(nama, req, isi, uid, q) {
  const p = [], par = (v) => `$${p.push(v)}`
  const syarat = [...q].filter(([k]) => !['select', 'order', 'limit', 'columns'].includes(k)).map(([k, v]) => (v === 'not.is.null' ? `${K(k)} is not null` : `${K(k)} = ${par(v.replace(/^eq\./, ''))}`))
  const di = () => (syarat.length ? ` where ${syarat.join(' and ')}` : ''), T = `public.${K(nama)}`, kembali = /representation/.test(req.headers.prefer ?? '') ? ' returning *' : ''
  const urut = q.get('order') ? ` order by ${q.get('order').split('.').map((x, i) => (i ? (x === 'desc' ? 'desc' : 'asc') : K(x))).join(' ')}` : ''
  let sql
  if (req.method === 'GET') sql = `select ${q.get('select').split(',').map((k) => (k === '*' ? k : K(k.trim()))).join(', ')} from ${T}${di()}${urut}`
  if (req.method === 'POST') sql = `insert into ${T} (${Object.keys(isi).map(K)}) values (${Object.values(isi).map(par)})${kembali}`
  if (req.method === 'PATCH') sql = `update ${T} set ${Object.entries(isi).map(([k, v]) => `${K(k)} = ${par(v)}`)}${di()}${kembali}`
  if (req.method === 'DELETE') sql = `delete from ${T}${di()}${kembali}`
  const baris = await L.sebagai(uid, sql, p)
  if (!/pgrst\.object/.test(req.headers.accept ?? '')) return baris
  if (baris.length !== 1) throw galat(406, 'PGRST116', `${baris.length} baris`)
  return baris[0]
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, authorization', 'Access-Control-Allow-Methods': '*' }
createServer(async (req, res) => {
  const u = new URL(req.url, URL_LOKAL), [, layanan, , ...sisa] = u.pathname.split('/'), jalur = sisa.join('/')
  if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end()
  let teks = ''
  for await (const c of req) teks += c
  const bawa = (req.headers.authorization ?? '').replace('Bearer ', ''), uid = [bawa, req.headers.apikey].includes(RAHASIA) && !idDari(bawa) ? 'service' : idDari(bawa)
  const jawab = (s, x) => res.writeHead(s, { ...CORS, 'Content-Type': 'application/json' }).end(JSON.stringify(x))
  try {
    if (layanan === 'functions') { const r = await fungsi(new Request(u, { method: req.method, headers: req.headers, body: teks })); return res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text()) }
    const isi = teks ? JSON.parse(teks) : undefined
    jawab(200, layanan === 'auth' ? await auth(jalur, req, isi, uid, u.searchParams) : jalur.startsWith('rpc/') ? await L.rpc(uid, jalur.slice(4), isi) : await tabel(jalur, req, isi, uid, u.searchParams))
  } catch (e) {
    jawab(e.status ?? (Number(e.code?.match(/^PT(\d{3})$/)?.[1]) || 400), { code: e.code, error_code: e.code, message: e.message, msg: e.message })
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Supabase lokal siap di ${URL_LOKAL}. Masuk sebagai dosen@email.com atau rani@email.com.`))
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await L.berhenti(); process.exit() })
