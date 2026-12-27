import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Download, Search } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { angka, tulisCsv, unduh } from '../../bantu'
import { Isian, Muat, PilihIsian, STATUS } from '../../komponen'

export default function Rekap() {
  const s = useData(async () => {
    const [kelas, tugas] = await Promise.all([hasil(sb.from('classes').select('*').order('name')), hasil(sb.from('assignments').select('*').not('published_at', 'is', null).order('open_at', { ascending: false }))])
    return { kelas, tugas }
  }, [])
  const [cari, setCari] = useSearchParams()
  return (
    <Muat s={s}>{({ kelas, tugas }) => {
      const t = tugas.find((x) => x.id === cari.get('tugas')) ?? tugas[0]
      if (!t) return <><div className="kepala"><h1>Rekap nilai</h1></div><p className="redup">Belum ada tugas yang dipublikasikan.</p></>
      return <Tabel key={t.id} t={t} kelas={kelas} tugas={tugas} ganti={(id) => setCari({ tugas: id }, { replace: true })} />
    }}</Muat>
  )
}

function Tabel({ t, kelas, tugas, ganti }) {
  const s = useData(() => rpc('rekap_nilai', { p_assignment: t.id }), [t.id])
  const [status, setStatus] = useState(''), [cari, setCari] = useState('')
  const cocok = (r) => `${r.full_name} ${r.nim ?? ''}`.toLowerCase().includes(cari.trim().toLowerCase()) && (!status || r.cells.some((c) => (c ? c.status : 'belum') === status))
  const ekspor = () => unduh(`nilai ${t.title.replace(/[^\p{L}\p{N} ]/gu, '')}.csv`, tulisCsv([['nim', 'nama', ...s.data.questions.map((k) => `soal ${k}`), 'nilai'], ...s.data.rows.map((r) => [r.nim, r.full_name, ...r.cells.map((c) => c?.score ?? ''), r.total])]))
  return (
    <>
      <div className="kepala"><div><h1>Rekap nilai</h1><p className="redup">{kelas.find((k) => k.id === t.class_id)?.name}</p></div><button className="tombol" disabled={!s.data} onClick={ekspor}><Download size={18} />Ekspor CSV</button></div>
      <div className="saring">
        <PilihIsian label="Tugas" value={t.id} onChange={(e) => ganti(e.target.value)}>{kelas.map((k) => <optgroup key={k.id} label={k.name}>{tugas.filter((x) => x.class_id === k.id).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>)}</PilihIsian>
        <PilihIsian label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}<option value="belum">Belum dikerjakan</option></PilihIsian>
        <Isian label="Cari mahasiswa" placeholder="Nama atau NIM" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} />
      </div>
      <Muat s={s}>{(d) => {
        const tampil = d.rows.filter(cocok)
        return (
          <>
            <div className="gulir">
              <table>
                <thead><tr><th>Mahasiswa</th>{d.questions.map((k) => <th key={k}>Soal {k}</th>)}<th className="kanan">Nilai</th></tr></thead>
                <tbody>
                  {tampil.map((r) => <tr key={r.student_id}><td><b>{r.full_name}</b></td>{r.cells.map((c, i) => <td key={i}>{c ? <Sel c={c} soal={d.questions[i]} nama={r.full_name} /> : <span className="redup">Belum</span>}</td>)}<td className="kanan">{angka(r.total)}</td></tr>)}
                  {!tampil.length && <tr><td colSpan={d.questions.length + 2} className="redup">{d.rows.length ? 'Tidak ada yang cocok.' : 'Belum ada mahasiswa di kelas ini.'}</td></tr>}
                </tbody>
              </table>
            </div>
            <p className="redup">Menampilkan {tampil.length} dari {d.rows.length} mahasiswa. Pilih sebuah skor untuk membuka detail kirimannya.</p>
          </>
        )
      }}</Muat>
    </>
  )
}

function Sel({ c, soal, nama }) {
  const [teks, Ikon] = STATUS[c.status]
  return <Link className={`sel ${c.status}`} to={`/rekap/kiriman/${c.submission_id}`} aria-label={`${nama}, soal ${soal}: ${angka(c.score)}, ${teks}`}><Ikon size={16} /><span><b>{angka(c.score)}</b><small>{teks}{c.overridden && ', diubah'}</small></span></Link>
}
