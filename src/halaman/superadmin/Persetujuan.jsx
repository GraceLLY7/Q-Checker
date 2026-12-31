import { useState } from 'react'
import { UserCheck } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { Muat, Pesan } from '../../komponen'
import { waktu } from '../../bantu'
import { StatusEmail } from './bantu'

export default function Persetujuan() {
  const s = useData(() => rpc('superadmin_daftar_pending'), [])
  const [proses, setProses] = useState(), [pesan, setPesan] = useState()

  async function setujui(d) {
    setProses(d.id); setPesan()
    try {
      await rpc('superadmin_setujui_dosen', { p_id: d.id })
      await s.ulang()
      setPesan(['benar', `Akun ${d.full_name || d.email} disetujui sebagai dosen.`])
    } catch (e) { setPesan(['salah', e.message]) } finally { setProses() }
  }

  return <>
    <div className="kepala">
      <div>
        <p className="label-peran">Administrator</p>
        <h1>Persetujuan Dosen</h1>
        <p className="redup">Setujui pengajuan dosen setelah email mereka terkonfirmasi.</p>
      </div>
    </div>
    {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
    <Muat s={s}>{(daftar) => <>
      <div className="gulir">
        <table>
          <thead><tr><th>Nama</th><th>Email</th><th>Status email</th><th>Mendaftar</th><th className="kanan">Tindakan</th></tr></thead>
          <tbody>
            {daftar.map((d) => <tr key={d.id}>
              <td><b>{d.full_name || '—'}</b></td>
              <td>{d.email}</td>
              <td><StatusEmail ok={Boolean(d.email_confirmed_at)} /></td>
              <td>{waktu(d.created_at)}</td>
              <td className="kanan"><button className="tombol utama" disabled={!d.email_confirmed_at || proses === d.id} onClick={() => setujui(d)}><UserCheck size={18} />{proses === d.id ? 'Memproses…' : 'Setujui'}</button></td>
            </tr>)}
            {!daftar.length && <tr><td colSpan="5" className="redup">Tidak ada pengajuan dosen yang menunggu persetujuan.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="redup">Setelah disetujui, dosen dapat masuk kembali untuk membuka halaman dosen. Pengajuan dengan email belum terkonfirmasi tidak dapat disetujui.</p>
    </>}</Muat>
  </>
}
