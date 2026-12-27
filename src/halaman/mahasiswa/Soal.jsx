import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Database, History, Lock, Play, Send } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka, pendek, sisaWaktu, waktu } from '../../bantu'
import { Badge, Kembali, Konfirmasi, Kosong, Muat, Pesan, SisaWaktu, Sql, TabelData, UmpanBalik, useKini } from '../../komponen'
import { Atas, useAkun } from '../../rangka'
import kosong from '../../gambar/kosong-hasil.svg'
import gagal from '../../gambar/query-error.svg'

export default function Soal() {
  const { id } = useParams()
  const s = useData(() => rpc('soal_mahasiswa', { p_question: id }), [id])
  const q = s.data
  return (
    <Atas penuh jejak={q && `${pendek(q.assignment)}, soal ${q.kode}`} kanan={q && (q.closed ? <span className="redup sisa ditutup"><Lock size={18} />Tugas sudah ditutup</span> : <SisaWaktu tutup={q.due_at} />)}>
      <Muat s={s}>{(q) => (
        <div className="kerja">
          <section className="panel-soal">
            <div className="baris"><Kembali ke={`/?week=${q.assignment_id}`}>Kembali ke dashboard</Kembali><span className="redup">{angka(q.points)} poin</span></div>
            <h1>{q.title}</h1>
            <p className="teks-soal">{q.prompt}</p>
            <hr />
            <h2><Database size={18} />Tabel yang tersedia</h2>
            {q.tables.map((t) => <div key={t.name}><h3>{t.name}</h3><TabelData columns={t.columns.map((k) => k.name)} types={t.columns.map((k) => k.type)} rows={t.rows} /></div>)}
            <small className="redup">Menampilkan 3 baris pertama tiap tabel.</small>
          </section>
          {q.finished ? <Jawaban q={q} /> : <Pengerjaan key={q.id} q={q} />}
        </div>
      )}</Muat>
    </Atas>
  )
}

const TautanRiwayat = ({ id }) => <Link className="kembali" to={`/soal/${id}/riwayat`}><History size={18} />Riwayat percobaan</Link>

function Pengerjaan({ q }) {
  const { profil } = useAkun(), pergi = useNavigate()
  const kunci = `qc-draf:${profil.id}:${q.id}` // draf disimpan di browser ini, jadi aman saat sesi habis
  const [query, setQuery] = useState(() => localStorage.getItem(kunci) ?? q.last_query ?? '')
  const [hasil, setHasil] = useState(), [sibuk, setSibuk] = useState(false), [tanya, setTanya] = useState(false)
  const tutup = !sisaWaktu(q.due_at, useKini())
  const ubah = (v) => { setQuery(v); localStorage.setItem(kunci, v) }

  async function jalankan() {
    setSibuk(true)
    setHasil(await rpc('run_query', { p_question: q.id, p_query: query }).catch((e) => ({ error: e.message })))
    setSibuk(false)
  }
  async function kirim() {
    const h = await rpc('submit_query', { p_question: q.id, p_query: query })
    pergi(`/?week=${q.assignment_id}`, { state: { kirim: { id: q.id, kode: q.kode, status: h.status, score: h.score } } })
  }
  return (
    <section className="area">
      <div className="editor"><Sql value={query} onChange={ubah} label={`Query untuk soal ${q.kode}`} tinggi="100%" /></div>
      <div className="bilah">
        <span className="redup">{query ? 'Draf tersimpan' : 'Tulis query di atas'}</span>
        <span className="dorong">Sisa {q.max_attempts - q.used} dari {q.max_attempts} percobaan</span>
        <button className="tombol" onClick={jalankan} disabled={sibuk || tutup || !query.trim()}><Play size={18} />{sibuk ? 'Berjalan…' : 'Jalankan'}</button>
        <button className="tombol utama" onClick={() => setTanya(true)} disabled={tutup || !query.trim()}><Send size={18} />Kirim</button>
      </div>
      <div className="hasil" aria-live="polite">
        <div className="baris"><h2>Hasil query</h2><TautanRiwayat id={q.id} /></div>
        {tutup && <Pesan>Waktu habis. Jawaban tidak bisa dikirim lagi.</Pesan>}
        {!hasil ? <Kosong gambar={kosong} judul="Belum ada hasil">Tulis query, lalu tekan Jalankan untuk melihat hasilnya.</Kosong>
          : hasil.error ? <Kosong gambar={gagal} judul="Query gagal dijalankan">{hasil.error}</Kosong>
          : <><p className="redup">{hasil.truncated ? '1.000 baris pertama' : `${angka(hasil.rows.length)} baris`}, selesai dalam {angka(hasil.exec_ms)} ms. Uji coba ini tidak dinilai.</p><TabelData columns={hasil.columns} rows={hasil.rows} /></>}
      </div>
      {tanya && <Konfirmasi judul={`Kirim jawaban soal ${q.kode}?`} isi={`Sisa percobaan Anda akan menjadi ${q.max_attempts - q.used - 1} dari ${q.max_attempts}.`} tombol="Kirim" aksi={kirim} tutup={() => setTanya(false)} />}
    </section>
  )
}

// Desain 12b: setelah tugas ditutup atau jatah habis, soal hanya bisa dibaca.
function Jawaban({ q }) {
  const a = q.answer
  if (!a) return <section className="area"><div className="hasil"><Pesan jenis="error">Anda tidak mengirim jawaban untuk soal ini, jadi nilainya 0.</Pesan></div></section>
  return (
    <section className="area">
      <div className="editor"><Sql value={a.query} label="Jawaban Anda" tinggi="100%" /></div>
      <div className="bilah"><b>Jawaban Anda</b><span className="redup">Percobaan {a.attempt_no} dari {q.max_attempts}, dikirim {waktu(a.submitted_at)}</span><span className="dorong" /><TautanRiwayat id={q.id} /></div>
      <div className="hasil">
        <div className="panel belah">
          <div>
            <h2>Nilai</h2>
            <div className="skor"><b>{angka(a.score)}</b><span className="redup">dari 100</span><Badge status={a.status} /></div>
            <small className="redup">{a.overridden ? `Skor sistem ${angka(a.system_score)}, diubah oleh dosen` : 'Skor dari sistem'}</small>
          </div>
          <div>
            <h2>Catatan dosen</h2>
            {a.note ? <p className="teks-soal">{a.note}</p> : <p className="redup">Belum ada catatan.</p>}
            {a.overridden && <small className="redup">{a.grader}, {waktu(a.graded_at)}</small>}
          </div>
        </div>
        <UmpanBalik isi={a.feedback} />
        {a.result && <div className="pas"><div className="baris"><h2>Hasil query Anda</h2><span className="redup">{angka(a.result.total)} baris</span></div><TabelData columns={a.result.columns} rows={a.result.rows} />{a.result.total > 100 && <small className="redup">Menampilkan 100 baris pertama.</small>}</div>}
      </div>
    </section>
  )
}
