import { Link } from 'react-router'
import { BookOpenCheck, ClipboardList, GraduationCap, Presentation, School, UserCheck } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { Muat } from '../../komponen'
import { angka, waktu } from '../../bantu'
import { StatusEmail } from './bantu'

function KartuStat({ ikon, label, nilai, catatan, ke }) {
  const isi = <>
    <span className="atas-kartu">{label}<span className="ikon-stat">{ikon}</span></span>
    <strong>{angka(nilai)}</strong>
    {catatan && <small>{catatan}</small>}
  </>
  return ke ? <Link className="kartu-stat" to={ke}>{isi}</Link> : <div className="kartu-stat">{isi}</div>
}

export default function Beranda() {
  const s = useData(() => rpc('superadmin_beranda'), [])
  return <>
    <div className="kepala">
      <div>
        <p className="label-peran">Administrator</p>
        <h1>Beranda</h1>
        <p className="redup">Pantau dosen, mahasiswa, kelas, dan kualitas soal dari satu tempat.</p>
      </div>
      <Link className="tombol utama" to="/superadmin/persetujuan"><UserCheck size={18} />Persetujuan dosen</Link>
    </div>
    <Muat s={s}>{(d) => <>
      <div className="statistik">
        <KartuStat ikon={<Presentation size={18} />} label="Dosen" nilai={d.dosen} catatan="Akun dosen aktif" />
        <KartuStat ikon={<GraduationCap size={18} />} label="Mahasiswa" nilai={d.mahasiswa} catatan="Akun mahasiswa terdaftar" />
        <KartuStat ikon={<UserCheck size={18} />} label="Menunggu persetujuan" nilai={d.pending} catatan="Pengajuan dosen baru" ke="/superadmin/persetujuan" />
        <KartuStat ikon={<School size={18} />} label="Kelas" nilai={d.kelas} catatan="Kelas aktif semua dosen" ke="/superadmin/kelas" />
        <KartuStat ikon={<ClipboardList size={18} />} label="Tugas" nilai={d.tugas} catatan="Tugas yang dibuat dosen" />
        <KartuStat ikon={<BookOpenCheck size={18} />} label="Soal aktif" nilai={d.soal} catatan={d.soal_ditarik ? `${angka(d.soal_ditarik)} soal ditarik` : 'Soal yang dapat dikerjakan'} ke="/superadmin/soal" />
      </div>
      {d.pending_terbaru.length > 0 && <>
        <div className="baris"><h2>Pengajuan dosen terbaru</h2><Link className="tautan" to="/superadmin/persetujuan">Lihat semua</Link></div>
        <div className="gulir">
          <table>
            <thead><tr><th>Nama</th><th>Email</th><th>Status email</th><th>Mendaftar</th></tr></thead>
            <tbody>
              {d.pending_terbaru.map((p) => <tr key={p.id}><td><b>{p.full_name || '—'}</b></td><td>{p.email}</td><td><StatusEmail ok={Boolean(p.email_confirmed_at)} /></td><td>{waktu(p.created_at)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </>}
    </>}</Muat>
  </>
}
