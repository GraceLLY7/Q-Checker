import { Link } from 'react-router'
import { ClipboardList } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka, pendek, waktuDekat } from '../../bantu'
import { Badge, Muat } from '../../komponen'

export default function Beranda() {
  const s = useData(() => rpc('beranda_dosen'), [])
  return (
    <>
      <div className="kepala"><h1>Beranda</h1><Link className="tombol utama" to="/tugas"><ClipboardList size={18} />Kelola tugas</Link></div>
      <Muat s={s}>{(d) => (
        <>
          <h2>Kelas Anda</h2>
          <div className="gulir">
            <table>
              <thead><tr><th>Kelas</th><th className="kanan">Mahasiswa</th><th className="kanan">Tugas terbuka</th><th className="kanan">Batas terdekat</th></tr></thead>
              <tbody>
                {d.classes.map((k) => <tr key={k.id}><td><Link to={`/tugas/kelas/${k.id}`}><b>{k.name}</b></Link></td><td className="kanan">{k.students}</td><td className="kanan">{k.open}</td><td className="kanan">{k.next_due ? waktuDekat(k.next_due) : '-'}</td></tr>)}
                {!d.classes.length && <tr><td colSpan="4">Belum ada kelas. <Link className="tautan" to="/kelas">Tambah kelas pertama</Link></td></tr>}
              </tbody>
            </table>
          </div>
          <div className="baris"><h2>Kiriman terbaru</h2><Link className="tautan" to="/rekap">Buka rekap nilai</Link></div>
          <div className="gulir">
            <table>
              <thead><tr><th>Mahasiswa</th><th>Tugas dan soal</th><th>Status</th><th className="kanan">Skor</th><th className="kanan">Waktu kirim</th></tr></thead>
              <tbody>
                {d.recent.map((r) => <tr key={r.id}><td><Link to={`/rekap/kiriman/${r.id}`}><b>{r.name}</b></Link></td><td>{pendek(r.assignment)}, soal {r.kode} <span className="redup">({r.class_name})</span></td><td><Badge status={r.status} /></td><td className="kanan">{angka(r.score)}</td><td className="kanan">{waktuDekat(r.submitted_at)}</td></tr>)}
                {!d.recent.length && <tr><td colSpan="5" className="redup">Belum ada kiriman.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}</Muat>
    </>
  )
}
