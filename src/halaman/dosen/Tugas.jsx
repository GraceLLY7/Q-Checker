import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ChevronRight, Eye, Lock, Pencil, Plus, Clock, Trash2 } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { waktuDekat } from '../../bantu'
import { Kembali, Konfirmasi, Muat, Pesan } from '../../komponen'

export function PilihKelas() {
  const s = useData(() => rpc('beranda_dosen'), [])
  return (
    <>
      <div className="kepala"><div><h1>Tugas</h1><p className="redup">Pilih kelas untuk menambah dan mengatur tugasnya. Tugas tiap kelas terpisah.</p></div></div>
      <Muat s={s}>{({ classes }) => (
        <div className="gulir">
          <table>
            <thead><tr><th>Kelas</th><th className="kanan">Mahasiswa</th><th className="kanan">Tugas terbuka</th><th className="kanan">Draf</th><th className="kanan">Batas terdekat</th><th>Tindakan</th></tr></thead>
            <tbody>
              {classes.map((k) => <tr key={k.id}><td><b>{k.name}</b></td><td className="kanan">{k.students}</td><td className="kanan">{k.open}</td><td className="kanan">{k.draft}</td><td className="kanan">{k.next_due ? waktuDekat(k.next_due) : '-'}</td><td><Link className="kembali" to={`/tugas/kelas/${k.id}`} aria-label={`Kelola tugas ${k.name}`}>Kelola tugas<ChevronRight size={18} /></Link></td></tr>)}
              {!classes.length && <tr><td colSpan="6">Belum ada kelas. <Link className="tautan" to="/kelas">Tambah kelas dulu</Link></td></tr>}
            </tbody>
          </table>
        </div>
      )}</Muat>
    </>
  )
}

function StatusTugas({ t }) {
  const kini = Date.now()
  const [teks, Ikon, jenis] = !t.published_at ? ['Draf', Pencil, 'error'] : new Date(t.open_at) > kini ? ['Terjadwal', Clock, 'mendekati'] : new Date(t.due_at) <= kini ? ['Ditutup', Lock, 'error'] : ['Terbuka', Eye, 'aktif']
  return <span className={`badge ${jenis}`}><Ikon size={16} />{teks}</span>
}

function Daftar({ tugas, hapus, kosong }) {
  return (
    <div className="gulir">
      <table className="tugas">
        <thead><tr><th>Tugas</th><th className="kanan">Soal</th><th>Status</th><th>Dibuka</th><th>Ditutup</th><th>Tindakan</th></tr></thead>
        <tbody>
          {tugas.map((t) => (
            <tr key={t.id}><td><Link to={`/tugas/${t.id}`}><b>{t.title}</b></Link></td><td className="kanan">{t.questions}</td><td><StatusTugas t={t} /></td><td>{waktuDekat(t.open_at)}</td><td>{waktuDekat(t.due_at)}</td>
              <td><Link className="ikon" to={`/tugas/${t.id}`} aria-label={`Ubah ${t.title}`}><Pencil size={18} /></Link><button className="ikon" aria-label={`Hapus ${t.title}`} onClick={() => hapus(t)}><Trash2 size={18} /></button></td></tr>
          ))}
          {!tugas.length && <tr><td colSpan="6" className="redup">{kosong}</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

export function TugasKelas() {
  const { kelasId } = useParams(), { state } = useLocation(), [hapus, setHapus] = useState()
  const s = useData(() => rpc('kelas_dosen', { p_class: kelasId }), [kelasId])
  return (
    <>
      <Kembali ke="/tugas">Semua kelas</Kembali>
      <Muat s={s}>{(k) => (
        <>
          <div className="kepala"><div><h1>{k.name}</h1><p className="redup">{k.members.length} mahasiswa</p></div><Link className="tombol utama" to={`/tugas/kelas/${kelasId}/baru`}><Plus size={18} />Tambah tugas</Link></div>
          {state?.pesan && <Pesan jenis="benar">{state.pesan}</Pesan>}
          <h2>Sudah dipublikasikan</h2>
          <Daftar tugas={k.assignments.filter((t) => t.published_at)} hapus={setHapus} kosong="Belum ada tugas yang dipublikasikan." />
          <h2>Draf <span className="redup kecil">Belum terlihat oleh mahasiswa</span></h2>
          <Daftar tugas={k.assignments.filter((t) => !t.published_at)} hapus={setHapus} kosong="Tidak ada draf." />
        </>
      )}</Muat>
      {hapus && <Konfirmasi judul={`Hapus ${hapus.title}?`} isi={hapus.submissions ? `${hapus.submissions} kiriman mahasiswa beserta nilainya ikut terhapus permanen.` : 'Tugas dan soalnya akan dihapus permanen.'} tombol="Hapus" bahaya tutup={() => setHapus()}
        aksi={async () => { await hasil(sb.from('assignments').delete().eq('id', hapus.id)); await s.ulang(); setHapus() }} />}
    </>
  )
}
