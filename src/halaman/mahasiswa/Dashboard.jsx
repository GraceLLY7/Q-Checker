import { Link, useLocation, useSearchParams } from 'react-router'
import { ChevronRight, Trophy } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka, pendek, waktu } from '../../bantu'
import { Badge, Kosong, Muat, Pesan, PilihWeek, SisaWaktu } from '../../komponen'
import { Atas, useAkun } from '../../rangka'
import gambar from '../../gambar/kosong-tugas.svg'

// "Week 1: JOIN" cukup tampil sebagai "Week 1", kecuali ada dua tugas dengan awalan yang sama.
export function labelWeek(tugas) {
  return tugas.map((t) => ({ id: t.id, label: tugas.some((x) => x !== t && pendek(x.title) === pendek(t.title)) ? `${t.title} (${t.class_name})` : pendek(t.title) }))
}

export default function Dashboard() {
  const s = useData(() => rpc('dashboard_mahasiswa'), [])
  const { profil } = useAkun(), [cari, setCari] = useSearchParams(), { state } = useLocation()
  return (
    <Atas>
      <Muat s={s}>{(tugas) => {
        if (!tugas.length) return <Kosong gambar={gambar} judul="Belum ada tugas">Tugas muncul di sini setelah dipublikasikan dosen.</Kosong>
        const t = tugas.find((x) => x.id === cari.get('week')) ?? tugas.find((x) => !x.closed) ?? tugas[0]
        return (
          <>
            <h1 className="sr">Dashboard</h1>
            {state?.kirim && <Pesan jenis={state.kirim.status}>Soal {state.kirim.kode} terkirim: {angka(state.kirim.score)} dari 100. <Link to={`/soal/${state.kirim.id}/riwayat`}>Lihat umpan balik</Link></Pesan>}
            <div className="pilih">
              <PilihWeek pilihan={labelWeek(tugas)} nilai={t.id} ubah={(id) => setCari({ week: id }, { replace: true })} />
              <Link className="tombol" to={`/scoreboard/${t.id}`}><Trophy size={18} />Scoreboard</Link>
            </div>
            <SisaWaktu tutup={t.due_at} />
            {t.description && <p>{t.description}</p>}
            <div className="gulir">
              <table className="nilai">
                <thead><tr><th>Mahasiswa</th>{t.questions.map((q) => <th key={q.id}><Link to={`/soal/${q.id}`} title={q.title}>Soal {q.kode}<ChevronRight size={18} /></Link></th>)}</tr></thead>
                <tbody><tr><td>{[profil.full_name, profil.nim].filter(Boolean).join(' - ')}</td>{t.questions.map((q) => <td key={q.id}>{angka(q.score ?? 0)}</td>)}</tr></tbody>
              </table>
            </div>
            <h2>Hasil percobaan</h2>
            <div className="gulir">
              <table>
                <thead><tr><th>Soal</th><th>Percobaan</th><th>Waktu kirim</th><th>Status</th><th className="kanan">Nilai</th></tr></thead>
                <tbody>
                  {t.attempts.map((a) => <tr key={a.id}><td><Link to={`/soal/${a.question_id}/riwayat`}><b>Soal {a.kode}</b></Link></td><td>{a.attempt_no} dari {t.max_attempts}</td><td>{waktu(a.submitted_at)}</td><td><Badge status={a.status} /></td><td className="kanan">{angka(a.score)}</td></tr>)}
                  {!t.attempts.length && <tr><td colSpan="5" className="redup">Belum ada percobaan. Pilih soal di atas untuk mulai.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )
      }}</Muat>
    </Atas>
  )
}
