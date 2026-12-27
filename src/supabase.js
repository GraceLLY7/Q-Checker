import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

const url = import.meta.env.VITE_SUPABASE_URL, kunci = import.meta.env.VITE_SUPABASE_KEY
export const siap = Boolean(url && kunci)

// "Ingat saya" mati: sesi disimpan di sessionStorage, jadi hilang saat browser ditutup.
export const ingat = (ya) => localStorage.setItem('qc-ingat', ya ? '1' : '0')
const tempat = () => (localStorage.getItem('qc-ingat') === '0' ? sessionStorage : localStorage)
const storage = {
  getItem: (k) => tempat().getItem(k),
  setItem: (k, v) => tempat().setItem(k, v),
  removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k) },
}
export const sb = siap ? createClient(url, kunci, { auth: { storage } }) : null

function pesan(e) {
  if (e.code?.startsWith('PT')) return e.message
  if (e.code === '57014') return 'Server terlalu lama memproses. Coba lagi.'
  if (/fetch/i.test(e.message ?? '')) return 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.'
  console.error(e)
  return 'Terjadi kesalahan pada sistem. Coba lagi.'
}
export async function hasil(janji) {
  const { data, error } = await janji
  if (error) throw new Error(pesan(error))
  return data
}
export const rpc = (nama, args) => hasil(sb.rpc(nama, args))

export async function kelolaMahasiswa(body) {
  const { data, error } = await sb.functions.invoke('kelola-mahasiswa', { body })
  if (!error) return data
  const isi = await error.context?.json?.().catch(() => null)
  throw new Error(isi?.error ?? 'Fungsi kelola-mahasiswa belum bisa dihubungi. Pastikan sudah dipasang di Supabase (lihat README).')
}

// Ambil data untuk satu halaman. ulang() memuat lagi tanpa mengosongkan tampilan.
export function useData(ambil, deps) {
  const [s, set] = useState({ memuat: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ulang = useCallback(() => ambil().then((data) => set({ data }), (e) => set({ galat: e.message })), deps)
  useEffect(() => {
    let aktif = true
    set({ memuat: true })
    ambil().then((data) => aktif && set({ data }), (e) => aktif && set({ galat: e.message }))
    return () => { aktif = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ...s, ulang }
}
