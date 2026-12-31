// PostgreSQL sementara yang meniru Supabase: role postgres bukan superuser, ada auth.users dan auth.uid().
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'
import { readdir, readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

pg.types.setTypeParser(1700, Number)

export async function mulai(port) {
  const dir = await mkdtemp(join(tmpdir(), 'q-checker-'))
  const db = new EmbeddedPostgres({ databaseDir: dir, user: 'supabase_admin', password: 'lokal', port, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C', '--no-sync'], postgresFlags: ['-c', 'fsync=off'], onLog() {}, onError() {} })
  await db.initialise()
  await db.start()
  const konek = (user) => new pg.Pool({ host: 'localhost', port, user, password: 'lokal', database: 'qc', max: 10 })
  const awal = new pg.Client({ host: 'localhost', port, user: 'supabase_admin', password: 'lokal', database: 'postgres' })
  await awal.connect()
  await awal.query(`create role postgres login password 'lokal' createrole createdb bypassrls`)
  await awal.query('create database qc owner postgres')
  await awal.end()
  const admin = konek('supabase_admin')
  await admin.query(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role authenticator login password 'lokal' noinherit; grant anon, authenticated, service_role to authenticator;
    alter role authenticated set statement_timeout = '8s';
    create schema auth; grant usage on schema auth to postgres, anon, authenticated, service_role;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}', sandi text, email_confirmed_at timestamptz, created_at timestamptz not null default now(), last_sign_in_at timestamptz);
    grant all on auth.users to postgres;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;`)
  const postgres = konek('postgres')
  const api = konek('authenticator')
  async function berhenti() {
    await Promise.all([admin.end(), postgres.end(), api.end()])
    await db.stop()
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  }
  const folder = new URL('../supabase/migrations/', import.meta.url)
  const migrasi = (await readdir(folder)).filter((nama) => nama.endsWith('.sql')).sort()
  for (const nama of migrasi) {
    const sql = await readFile(new URL(nama, folder), 'utf8')
    await postgres.query(sql).catch(async (e) => {
      await berhenti()
      throw new Error(`${nama}: ${e.message} (baris ${sql.slice(0, e.position ?? 0).split('\n').length}) ${e.where ?? ''}`)
    })
  }

  // Jalankan SQL sebagai pengguna API, seperti PostgREST. Melempar error Postgres apa adanya.
  async function sebagai(uid, sql, params = [], batas = '8s') {
    const k = await api.connect()
    try {
      await k.query('begin')
      await k.query(`select set_config('role', $1, true), set_config('request.jwt.claim.sub', $2, true), set_config('statement_timeout', $3, true)`, [uid === 'service' ? 'service_role' : uid ? 'authenticated' : 'anon', uid === 'service' ? '' : uid ?? '', batas])
      const h = await k.query(sql, params)
      await k.query('commit')
      return h.rows
    } catch (e) { await k.query('rollback'); throw e } finally { k.release() }
  }
  // PostgREST menerapkan "set statement_timeout" milik fungsi sebelum memanggilnya.
  async function rpc(uid, nama, args = {}) {
    const { rows } = await postgres.query(`select (select split_part(c, '=', 2) from unnest(proconfig) c where c like 'statement_timeout=%') as batas from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [nama])
    const kunci = Object.keys(args).filter((k) => args[k] !== undefined)
    const isi = kunci.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))
    const [b] = await sebagai(uid, `select public.${pg.escapeIdentifier(nama)}(${kunci.map((k, i) => `${pg.escapeIdentifier(k)} => $${i + 1}`)}) as h`, isi, rows[0]?.batas ?? '8s')
    return b.h
  }
  async function akun(email, nama, nim = null, peran = 'student', sandi = null) {
    const { rows: [u] } = await postgres.query('insert into auth.users (email, raw_user_meta_data, sandi, email_confirmed_at) values ($1, $2, $3, now()) returning id', [email, { full_name: nama, nim }, sandi])
    if (peran !== 'student') await postgres.query('update public.profiles set role = $1 where id = $2', [peran, u.id])
    return u.id
  }
  return { postgres, sebagai, rpc, akun, berhenti }
}

export const TOKO = [
  { name: 'pelanggan', columns: [{ name: 'id', type: 'bigint' }, { name: 'nama', type: 'text' }, { name: 'kota', type: 'text' }],
    rows: [['1', 'Ani', 'Bekasi'], ['2', 'Budi', 'Jakarta'], ['3', 'Citra', 'Depok'], ['4', 'Dewi', 'Bekasi'], ['5', 'Eko', 'Bogor']] },
  { name: 'pesanan', columns: [{ name: 'id', type: 'bigint' }, { name: 'pelanggan_id', type: 'bigint' }, { name: 'total', type: 'bigint' }],
    rows: [['101', '1', '70000'], ['102', '1', '50000'], ['103', '2', '75000'], ['104', '3', '210000'], ['105', '5', '54000']] },
]
