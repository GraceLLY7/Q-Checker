import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import '@fontsource/schibsted-grotesk/400.css'
import '@fontsource/schibsted-grotesk/500.css'
import '@fontsource/schibsted-grotesk/600.css'
import '@fontsource/schibsted-grotesk/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './tokens.css'
import './gaya.css'
import { Akun, MENU_SUPERADMIN, Samping } from './rangka'
import { hasil, sb, siap } from './supabase'
import { Pesan } from './komponen'
import { jenisAkses } from './akses'
import Masuk from './halaman/Masuk'
import Daftar from './halaman/Daftar'
import Password from './halaman/Password'
import Dashboard from './halaman/mahasiswa/Dashboard'
import Soal from './halaman/mahasiswa/Soal'
import Riwayat from './halaman/mahasiswa/Riwayat'
import Scoreboard from './halaman/mahasiswa/Scoreboard'
import Beranda from './halaman/dosen/Beranda'
import { DaftarKelas, Kelas } from './halaman/dosen/Kelas'
import { PilihKelas, TugasKelas } from './halaman/dosen/Tugas'
import FormTugas from './halaman/dosen/FormTugas'
import EditorSoal from './halaman/dosen/EditorSoal'
import Dataset from './halaman/dosen/Dataset'
import Rekap from './halaman/dosen/Rekap'
import DetailKiriman from './halaman/dosen/DetailKiriman'
import BerandaSuperadmin from './halaman/superadmin/Beranda'
import Persetujuan from './halaman/superadmin/Persetujuan'
import { DaftarKelas as DaftarKelasSuperadmin, Kelas as KelasSuperadmin } from './halaman/superadmin/Kelas'
import AuditSoal from './halaman/superadmin/AuditSoal'
import KelolaDosen from './halaman/superadmin/Dosen'

function Aplikasi() {
  const [sesi, setSesi] = useState(), [profil, setProfil] = useState(), [galat, setGalat] = useState()
  const pergi = useNavigate(), lokasi = useLocation(), uid = sesi?.user.id
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((peristiwa, s) => {
      setSesi(s)
      if (peristiwa === 'PASSWORD_RECOVERY') pergi('/password')
    })
    return () => data.subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    setProfil(); setGalat()
    if (uid) hasil(sb.from('profiles').select('*').eq('id', uid).single()).then(setProfil, (e) => setGalat(e.message))
  }, [uid])

  if (sesi === undefined) return null
  if (!sesi) return <Routes>
    <Route path="/daftar" element={<Daftar />} />
    <Route path="/daftar/:peran" element={<Daftar />} />
    <Route path="/masuk" element={<Masuk />} />
    <Route path="*" element={<Navigate to="/masuk" replace />} />
  </Routes>
  if (galat) return <main className="tengah"><Pesan>{galat}</Pesan><button className="tombol" onClick={() => sb.auth.signOut({ scope: 'local' })}>Keluar</button></main>
  if (profil?.id !== uid) return null
  if (lokasi.pathname === '/daftar' || lokasi.pathname.startsWith('/daftar/')) return <main className="tengah">
    <Pesan jenis="mendekati">Anda sudah masuk. Keluar terlebih dahulu untuk mendaftarkan akun lain.</Pesan>
    <button className="tombol" onClick={() => sb.auth.signOut()}>Keluar untuk mendaftar</button>
  </main>
  const akses = jenisAkses(profil.role)
  if (akses === 'ditolak') return <main className="tengah">
    <Pesan>Peran akun belum dikenali. Hubungi administrator.</Pesan>
    <button className="tombol" onClick={() => sb.auth.signOut()}>Keluar</button>
  </main>
  if (akses === 'menunggu') return <main className="tengah">
    <Pesan jenis="mendekati">Pendaftaran dosen Anda menunggu persetujuan administrator.</Pesan>
    <button className="tombol" onClick={() => sb.auth.signOut()}>Keluar</button>
  </main>
  if (akses === 'dicabut') return <main className="tengah">
    <Pesan>Akses dosen Anda telah dicabut oleh administrator. Hubungi administrator bila Anda merasa ini keliru.</Pesan>
    <button className="tombol" onClick={() => sb.auth.signOut()}>Keluar</button>
  </main>
  return (
    <Akun.Provider value={{ profil }}>
      <Routes>
        <Route path="/password" element={<Password />} />
        {akses === 'dosen' ? (
          <Route element={<Samping />}>
            <Route index element={<Beranda />} />
            <Route path="/kelas" element={<DaftarKelas />} />
            <Route path="/kelas/:id" element={<Kelas />} />
            <Route path="/tugas" element={<PilihKelas />} />
            <Route path="/tugas/kelas/:kelasId" element={<TugasKelas />} />
            <Route path="/tugas/kelas/:kelasId/baru" element={<FormTugas />} />
            <Route path="/tugas/:id" element={<FormTugas />} />
            <Route path="/tugas/:id/soal/:soalId" element={<EditorSoal />} />
            <Route path="/dataset" element={<Dataset />} />
            <Route path="/rekap" element={<Rekap />} />
            <Route path="/rekap/kiriman/:id" element={<DetailKiriman />} />
          </Route>
        ) : akses === 'superadmin' ? (
          <Route element={<Samping menu={MENU_SUPERADMIN} />}>
            <Route index element={<Navigate to="/superadmin" replace />} />
            <Route path="/superadmin" element={<BerandaSuperadmin />} />
            <Route path="/superadmin/persetujuan" element={<Persetujuan />} />
            <Route path="/superadmin/dosen" element={<KelolaDosen />} />
            <Route path="/superadmin/kelas" element={<DaftarKelasSuperadmin />} />
            <Route path="/superadmin/kelas/:id" element={<KelasSuperadmin />} />
            <Route path="/superadmin/soal" element={<AuditSoal />} />
          </Route>
        ) : (
          <>
            <Route index element={<Dashboard />} />
            <Route path="/soal/:id" element={<Soal />} />
            <Route path="/soal/:id/riwayat" element={<Riwayat />} />
            <Route path="/scoreboard/:id" element={<Scoreboard />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Akun.Provider>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {siap ? <BrowserRouter><Aplikasi /></BrowserRouter> : <main className="tengah"><Pesan>Supabase belum diatur. Salin .env.example menjadi .env.local, isi nilainya, lalu jalankan ulang npm run dev.</Pesan></main>}
  </StrictMode>,
)
