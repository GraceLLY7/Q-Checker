import { useState } from 'react'
import { useNavigate } from 'react-router'
import { sb } from '../supabase'
import { Isian, Kembali, Pesan } from '../komponen'
import { Atas } from '../rangka'

export default function Password() {
  const [a, setA] = useState(''), [b, setB] = useState(''), [galat, setGalat] = useState(), [selesai, setSelesai] = useState(false)
  const pergi = useNavigate()
  async function simpan(e) {
    e.preventDefault()
    setGalat()
    if (a !== b) return setGalat('Kedua password belum sama.')
    const { error } = await sb.auth.updateUser({ password: a })
    if (!error) return setSelesai(true)
    setGalat({ same_password: 'Password baru harus berbeda dengan yang lama.', weak_password: 'Password terlalu lemah. Pakai yang lebih panjang atau campur huruf dan angka.', reauthentication_needed: 'Sesi Anda sudah lama. Keluar, masuk lagi, lalu ulangi.' }[error.code] ?? 'Password belum bisa disimpan. Coba lagi.')
  }
  return (
    <Atas>
      <Kembali ke="/">Kembali</Kembali>
      <form className="panel sempit" onSubmit={simpan}>
        <h1>Ganti password</h1>
        {selesai ? <><Pesan jenis="benar">Password baru tersimpan.</Pesan><button type="button" className="tombol utama" onClick={() => pergi('/')}>Lanjut</button></> : (
          <>
            <Isian label="Password baru (minimal 8 karakter)" type="password" minLength={8} required autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
            <Isian label="Ulangi password baru" type="password" required autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
            {galat && <Pesan>{galat}</Pesan>}
            <button className="tombol utama">Simpan password</button>
          </>
        )}
      </form>
    </Atas>
  )
}
