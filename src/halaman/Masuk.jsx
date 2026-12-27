import { useState } from 'react'
import { Link } from 'react-router'
import { Eye, EyeOff, Mail } from 'lucide-react'
import logo from '../gambar/logo.svg'
import mahasiswa from '../gambar/mahasiswa.svg?raw'
import { ingat, sb } from '../supabase'
import { Centang, Isian, Pesan } from '../komponen'

export default function Masuk() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [lihat, setLihat] = useState(false), [tetap, setTetap] = useState(true)
  const [pesan, setPesan] = useState(), [sibuk, setSibuk] = useState(false), [lupa, setLupa] = useState(false)

  async function kirim(e) {
    e.preventDefault()
    setSibuk(true); setPesan()
    if (lupa) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/password` })
      setPesan(error ? ['salah', 'Email belum bisa dikirim. Coba lagi nanti, atau minta password baru ke dosen Anda.'] : ['benar', 'Kalau email itu terdaftar, tautan untuk mengatur ulang password sudah dikirim.'])
    } else {
      ingat(tetap)
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setPesan(['salah', error.code === 'invalid_credentials' ? 'Email atau password salah.' : error.status === 429 ? 'Terlalu sering mencoba. Tunggu sebentar.' : 'Tidak bisa masuk. Periksa koneksi internet Anda, lalu coba lagi.'])
    }
    setSibuk(false)
  }
  const gantiMode = () => { setLupa(!lupa); setPesan() }

  return (
    <div className="masuk">
      <main>
        <div className="merek"><img src={logo} alt="" width="40" height="40" />Q-Checker</div>
        <form className="panel" onSubmit={kirim}>
          <h1>{lupa ? 'Lupa password' : 'Masuk ke Q-Checker'}</h1>
          <p className="redup">{lupa ? 'Tautan untuk mengatur ulang akan dikirim ke email Anda.' : 'Masuk dengan email dan password Anda.'}</p>
          <Isian label="Email" type="email" placeholder="nama@email.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} ikon={<Mail size={18} />} />
          {!lupa && (
            <>
              <Isian label="Password" type={lihat ? 'text' : 'password'} placeholder="Password Anda" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)}
                ikon={<button type="button" className="ikon" aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setLihat(!lihat)}>{lihat ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
              <div className="baris"><Centang label="Ingat saya" checked={tetap} onChange={(e) => setTetap(e.target.checked)} /><button type="button" className="tautan" onClick={gantiMode}>Lupa password?</button></div>
            </>
          )}
          {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
          <button className="tombol utama" disabled={sibuk}>{sibuk ? 'Memproses…' : lupa ? 'Kirim tautan' : 'Masuk'}</button>
          {lupa && <button type="button" className="tautan" onClick={gantiMode}>Kembali ke halaman masuk</button>}
          {!lupa && <div className="daftar-tautan"><span>Belum punya akun?</span>
            <Link to="/daftar/mahasiswa">Daftar mahasiswa</Link>
            <Link to="/daftar/dosen">Daftar dosen</Link>
          </div>}
        </form>
      </main>
      <section>
        <div>
          <div dangerouslySetInnerHTML={{ __html: mahasiswa }} />
          <h2>Banyak cara menulis query.<br />Yang dinilai hasilnya.</h2>
          <p>Kerjakan soal tiap minggu, lalu lihat posisi Anda di scoreboard.</p>
        </div>
      </section>
    </div>
  )
}
