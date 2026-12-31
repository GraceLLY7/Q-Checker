import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { Eye, EyeOff, Mail, User, Lock, Users, GraduationCap, Presentation } from 'lucide-react'
import logo from '../gambar/logo.svg'
import ilustrasi from '../gambar/mahasiswa.svg?raw'
import { Isian, Pesan } from '../komponen'
import { sb } from '../supabase'
import { pendaftaranTersamarkan } from '../akses'

export default function Daftar() {
  const { peran } = useParams()
  if (peran && !['mahasiswa', 'dosen'].includes(peran)) return <Navigate to="/daftar" replace />
  return <FormDaftar awal={peran ?? null} />
}

function FormDaftar({ awal }) {
  const [peran, setPeran] = useState(awal)
  const dosen = peran === 'dosen'
  const [nama, setNama] = useState(''), [nim, setNim] = useState('')
  const [email, setEmail] = useState(''), [sandi, setSandi] = useState(''), [ulang, setUlang] = useState('')
  const [lihat, setLihat] = useState(false), [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState(), [selesai, setSelesai] = useState(false)

  async function kirim(e) {
    e.preventDefault()
    if (!peran) return
    setGalat()
    if (!nama.trim() || (!dosen && !nim.trim())) return setGalat('Nama dan identitas wajib diisi.')
    if (sandi !== ulang) return setGalat('Kedua password belum sama.')
    setSibuk(true)
    try {
      const { data, error } = await sb.auth.signUp({
        email: email.trim().toLowerCase(), password: sandi,
        options: {
          emailRedirectTo: `${location.origin}/masuk`,
          data: { full_name: nama.trim(), nim: dosen ? null : nim.trim(), requested_role: dosen ? 'lecturer' : 'student' },
        },
      })
      if (error) {
        setGalat(error.code === 'weak_password' ? 'Password terlalu lemah. Gunakan password yang lebih panjang.'
          : error.status === 429 ? 'Terlalu sering mencoba. Tunggu sebentar.'
          : 'Pendaftaran belum berhasil. Periksa data dan coba lagi.')
      } else if (pendaftaranTersamarkan(data?.user)) {
        setGalat('Pendaftaran tidak dapat dibuat dengan email ini. Jika sudah punya akun, silakan masuk atau gunakan Lupa password. Untuk akun baru, gunakan email lain.')
      } else if (!data?.user) {
        setGalat('Pendaftaran belum dapat dipastikan. Periksa email atau coba masuk.')
      } else setSelesai(true)
    } catch {
      setGalat('Tidak bisa terhubung ke server. Coba lagi.')
    } finally { setSibuk(false) }
  }

  const pilihPeran = (p) => { setPeran(p); setGalat() }
  const jenis = dosen ? 'dosen' : 'mahasiswa'
  return <div className="masuk daftar">
    <main>
      <div className="merek"><img src={logo} alt="" width="40" height="40" />Q-Checker</div>
      <form className="panel" onSubmit={kirim}>
        <h1>{peran ? `Daftar ${jenis}` : 'Daftar ke Q-Checker'}</h1>
        <p className="redup">{peran ? (dosen ? 'Buat akun dan ajukan akses dosen.' : 'Buat akun untuk mengerjakan latihan SQL.') : 'Pilih jenis akun yang ingin dibuat.'}</p>
        {selesai ? <>
          <Pesan jenis="benar">Jika konfirmasi email diaktifkan, buka tautan yang dikirim ke email Anda. {dosen ? 'Akses dosen memerlukan persetujuan administrator.' : 'Setelah itu, masuk untuk melanjutkan.'}</Pesan>
          <Link className="tombol utama" to="/masuk">Ke halaman masuk</Link>
        </> : <>
          <fieldset className="pilih-peran">
            <legend className="sr">Jenis akun</legend>
            <label className="opsi-peran">
              <input type="radio" name="peran" value="mahasiswa" checked={peran === 'mahasiswa'} onChange={() => pilihPeran('mahasiswa')} />
              <span className="ikon-peran"><GraduationCap size={20} /></span>
              <span><b>Mahasiswa</b><small>Kerjakan latihan SQL</small></span>
            </label>
            <label className="opsi-peran">
              <input type="radio" name="peran" value="dosen" checked={dosen} onChange={() => pilihPeran('dosen')} />
              <span className="ikon-peran"><Presentation size={20} /></span>
              <span><b>Dosen</b><small>Kelola kelas dan tugas</small></span>
            </label>
          </fieldset>
          {peran && <>
            <Isian label="Nama lengkap" required value={nama} onChange={e => setNama(e.target.value)} autoComplete="name" ikon={<User size={18} />} />
            {!dosen && <Isian label="NIM" required value={nim} onChange={e => setNim(e.target.value)} ikon={<Users size={18} />} />}
            <Isian label="Email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" ikon={<Mail size={18} />} />
            <Isian label="Password" type={lihat ? 'text' : 'password'} minLength={8} required value={sandi} onChange={e => setSandi(e.target.value)} autoComplete="new-password"
              ikon={<button type="button" className="ikon" aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setLihat(!lihat)}>{lihat ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
            <Isian label="Ulangi password" type="password" minLength={8} required value={ulang} onChange={e => setUlang(e.target.value)} autoComplete="new-password" ikon={<Lock size={18} />} />
            {dosen && <p className="redup daftar-info">Administrator akan meninjau akses dosen Anda.</p>}
            {galat && <Pesan>{galat}</Pesan>}
            <button className="tombol utama" disabled={sibuk}>{sibuk ? 'Memproses…' : 'Daftar'}</button>
          </>}
          <div className="daftar-tautan"><span>Sudah punya akun?</span><Link to="/masuk">Masuk</Link></div>
        </>}
      </form>
    </main>
    <section><div>
      <div dangerouslySetInnerHTML={{ __html: ilustrasi }} />
      <h2>Banyak cara menulis query.<br />Yang dinilai hasilnya.</h2>
      <p>Kerjakan soal tiap minggu, lalu lihat posisi Anda di scoreboard.</p>
    </div></section>
  </div>
}
