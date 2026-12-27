import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka } from '../../bantu'
import { Muat, PilihWeek, SisaWaktu } from '../../komponen'
import { Atas } from '../../rangka'
import { labelWeek } from './Dashboard'

export default function Scoreboard() {
  const { id } = useParams(), pergi = useNavigate()
  const s = useData(() => Promise.all([rpc('dashboard_mahasiswa'), rpc('scoreboard', { p_assignment: id })]), [id])
  return (
    <Atas>
      <Muat s={s}>{([tugas, papan]) => {
        const t = tugas.find((x) => x.id === id), n = papan.questions.length
        return (
          <>
            <div className="kepala"><div><h1>Scoreboard</h1><p className="redup">{t.class_name}</p></div><Link className="tombol" to={`/?week=${id}`}><ChevronLeft size={18} />Kembali ke dashboard</Link></div>
            <div className="pilih"><PilihWeek pilihan={labelWeek(tugas)} nilai={id} ubah={(x) => pergi(`/scoreboard/${x}`, { replace: true })} /></div>
            <SisaWaktu tutup={t.due_at} />
            <div className="gulir">
              <table>
                <thead><tr><th>Peringkat</th><th>Mahasiswa</th>{papan.questions.map((q) => <th key={q.kode} className="kanan">Soal {q.kode}</th>)}<th className="kanan">Dikerjakan</th><th className="kanan">Nilai</th></tr></thead>
                <tbody>{papan.rows.map((r, i) => (
                  <tr key={i} className={r.me ? 'saya' : ''}><td><b>{r.rank}</b></td><td>{r.name}{r.me && ' (Anda)'}</td>
                    {r.scores.map((v, k) => <td key={k} className={`kanan ${v === null ? 'redup' : ''}`}>{v === null ? 'Belum' : angka(v)}</td>)}
                    <td className="kanan">{r.done} dari {n}</td><td className="kanan">{angka(r.total)}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <p className="redup">Nilai diambil dari percobaan terbaik, dengan bobot soal {new Intl.ListFormat('id').format(papan.questions.map((q) => angka(q.points)))} poin. Query mahasiswa lain tidak ditampilkan.</p>
          </>
        )
      }}</Muat>
    </Atas>
  )
}
