import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const balas = (isi: unknown, status = 200) => new Response(JSON.stringify(isi), {
  status, headers: { ...CORS, 'Content-Type': 'application/json' },
})

// Akun dan password dibuat sendiri oleh mahasiswa.
// RPC memeriksa hak dosen atas kelas dengan JWT pemanggil.
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return balas({ error: 'Metode tidak diizinkan.' }, 405)
  const authorization = req.headers.get('Authorization')
  if (!authorization) return balas({ error: 'Anda belum masuk.' }, 401)
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: { user }, error } = await sb.auth.getUser()
    if (error || !user) return balas({ error: 'Anda belum masuk.' }, 401)
    const { class_id, students, reset } = await req.json()
    if (reset) return balas({ error: 'Gunakan fitur lupa password pada halaman masuk.' }, 410)
    if (!class_id || !Array.isArray(students) || students.length < 1 || students.length > 20) {
      return balas({ error: 'Kirim kelas dan 1 sampai 20 email mahasiswa.' }, 422)
    }
    const results = []
    for (const s of students) {
      const email = String(s?.email ?? '').trim()
      const { data, error: gagal } = await sb.rpc('tambah_mahasiswa_terdaftar', {
        p_class: class_id, p_email: email,
      })
      results.push({ email, status: gagal ? 'gagal' : data, ...(gagal ? { pesan: gagal.code?.startsWith('PT') ? gagal.message : 'Gagal menambahkan mahasiswa.' } : {}) })
    }
    return balas({ results })
  } catch {
    return balas({ error: 'Permintaan belum berhasil diproses.' }, 500)
  }
})
