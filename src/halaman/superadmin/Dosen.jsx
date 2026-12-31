import { useState } from 'react'
import { Ban, CircleCheck, Presentation, RotateCcw, Search } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { Isian, Konfirmasi, Muat, Pesan, PilihIsian } from '../../komponen'
import { angka, waktu } from '../../bantu'

export default function Dosen() {
  const s = useData(() => rpc('superadmin_daftar_dosen'), [])
  const [cari, setCari] = useState(''), [status, setStatus] = useState('')
  const [tanya, setTanya] = useState(), [proses, setProses] = useState(), [pesan, setPesan] = useState()

  async function pulihkan(d) {
    setProses(d.id); setPesan()
    try {
      await rpc('superadmin_pulihkan_dosen', { p_id: d.id })
      await s.ulang()
      setPesan(['benar', `Akses ${d.full_name || d.email} dipulihkan.`])
    } catch (e) { setPesan(['salah', e.message]) } finally { setProses() }
  }

  return <>
    <div className="kepala">
      <div>
        <p className="label-peran">Administrator</p>
        <h1>Kelola Dosen</h1>
        <p className="redup">Lihat dosen yang sudah memiliki akses, lalu cabut atau pulihkan aksesnya.</p>
      </div>
    </div>
    {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
    <Muat s={s}>{(daftar) => {
      const aktif = daftar.filter((d) => d.role === 'admin'), dicabut = daftar.filter((d) => d.role === 'dicabut')
      const tampil = daftar.filter((d) => {
        const cocokStatus = !status || (status === 'aktif' ? d.role === 'admin' : d.role === 'dicabut')
        return cocokStatus && `${d.full_name ?? ''} ${d.email}`.toLowerCase().includes(cari.trim().toLowerCase())
      })
      return <>
        <div className="statistik">
          <div className="kartu-stat"><span className="atas-kartu">Dosen aktif<span className="ikon-stat"><Presentation size={18} /></span></span><strong>{angka(aktif.length)}</strong><small>Memiliki akses halaman dosen</small></div>
          <div className="kartu-stat"><span className="atas-kartu">Akses dicabut<span className="ikon-stat"><Ban size={18} /></span></span><strong>{angka(dicabut.length)}</strong><small>Tidak dapat membuka halaman dosen</small></div>
        </div>
        <div className="saring">
          <Isian label="Cari dosen" placeholder="Nama atau email" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} />
          <PilihIsian label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option><option value="aktif">Aktif</option><option value="dicabut">Dicabut</option>
          </PilihIsian>
        </div>
        <div className="gulir">
          <table>
            <thead><tr><th>Nama</th><th>Email</th><th>Status</th><th className="kanan">Kelas</th><th className="kanan">Mahasiswa</th><th className="kanan">Tugas</th><th>Terakhir masuk</th><th className="kanan">Tindakan</th></tr></thead>
            <tbody>
              {tampil.map((d) => <tr key={d.id}>
                <td><b>{d.full_name || '—'}</b></td>
                <td>{d.email}</td>
                <td>{d.role === 'admin' ? <span className="badge benar"><CircleCheck size={16} />Aktif</span> : <span className="badge salah"><Ban size={16} />Dicabut</span>}</td>
                <td className="kanan">{angka(d.classes)}</td>
                <td className="kanan">{angka(d.students)}</td>
                <td className="kanan">{angka(d.assignments)}</td>
                <td>{d.last_sign_in_at ? waktu(d.last_sign_in_at) : 'Belum pernah'}</td>
                <td className="kanan">{d.role === 'admin'
                  ? <button className="tombol bahaya" onClick={() => setTanya(d)}><Ban size={18} />Cabut akses</button>
                  : <button className="tombol" disabled={proses === d.id} onClick={() => pulihkan(d)}><RotateCcw size={18} />{proses === d.id ? 'Memproses…' : 'Pulihkan'}</button>}</td>
              </tr>)}
              {!tampil.length && <tr><td colSpan="8" className="redup">{daftar.length ? 'Tidak ada dosen yang cocok.' : 'Belum ada dosen yang memiliki akses.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="redup">Mencabut akses tidak menghapus kelas, tugas, atau nilai dosen. Dosen yang dicabut tidak bisa membuka halaman dosen sampai aksesnya dipulihkan.</p>
        {tanya && <Konfirmasi
          judul={`Cabut akses ${tanya.full_name || tanya.email}?`}
          isi={`Dosen tidak akan bisa membuka halaman dosen. ${tanya.classes ? `Kelas, tugas, dan nilai yang sudah ada tetap tersimpan.` : 'Akun tetap tersedia dan dapat dipulihkan nanti.'}`}
          tombol="Cabut akses" bahaya tutup={() => setTanya()}
          aksi={async () => {
            await rpc('superadmin_cabut_dosen', { p_id: tanya.id })
            await s.ulang()
            setPesan(['benar', `Akses ${tanya.full_name || tanya.email} dicabut.`])
            setTanya()
          }} />}
      </>
    }}</Muat>
  </>
}
