import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka, waktu } from '../../bantu'
import { Badge, Isian, Muat, Penggaris, Pesan, PilihIsian, Sql, TabelData } from '../../komponen'

export default function DetailKiriman() {
  const { id } = useParams()
  const s = useData(() => rpc('detail_kiriman', { p_submission: id }), [id])
  return <Muat s={s}>{(k) => <Detail key={id} k={k} ulang={s.ulang} />}</Muat>
}

function Detail({ k, ulang }) {
  const pergi = useNavigate()
  const [nilai, setNilai] = useState(String(k.score).replace('.', ',')), [catatan, setCatatan] = useState(k.note ?? ''), [pesan, setPesan] = useState(), [sibuk, setSibuk] = useState(false)
  const beda = k.feedback.find((f) => f.expected)
  async function simpan(e) {
    e.preventDefault()
    const n = nilai.trim() === '' ? NaN : Number(nilai.replace(',', '.'))
    if (!(n >= 0 && n <= 100)) return setPesan(['salah', 'Nilai harus antara 0 dan 100.'])
    setSibuk(true)
    try { await rpc('ubah_nilai', { p_submission: k.id, p_score: n, p_note: catatan }); await ulang(); setPesan(['benar', 'Nilai disimpan.']) } catch (e) { setPesan(['salah', e.message]) }
    setSibuk(false)
  }
  return (
    <>
      <div className="kepala"><div><h1>{k.name}, soal {k.kode}</h1><p className="redup">Percobaan {k.attempt_no} dari {k.max_attempts}, dikirim {waktu(k.submitted_at)}</p></div><Link className="tombol" to={`/rekap?tugas=${k.assignment_id}`}><ChevronLeft size={18} />Kembali ke rekap</Link></div>
      <section className="panel ringkas">
        <div><Badge status={k.status} /><div className="skor"><b>{angka(k.score)}</b><span className="redup">dari 100</span></div></div>
        {k.components ? <Penggaris c={k.components} status={k.system_status} /> : <p className="redup">Query gagal dijalankan, jadi tidak ada rincian skor.</p>}
      </section>
      <div className="detail">
        <section>
          <h2>Query mahasiswa</h2>
          <div className="panel-sql"><Sql value={k.query} label="Query mahasiswa" /></div>
          <div className="dua">
            <div><h2>Hasil mahasiswa</h2>{k.result ? <TabelData columns={k.result.columns} rows={k.result.rows} beda={beda?.actual} /> : <p className="redup">Tidak ada hasil.</p>}</div>
            <div><h2>Output yang diharapkan</h2><TabelData columns={k.expected.columns} rows={k.expected.rows} beda={beda?.expected} /></div>
          </div>
          {(k.result?.total > 100 || k.expected.total > 100) && <small className="redup">Tabel menampilkan 100 baris pertama.</small>}
          {k.feedback.map((f, i) => <p key={i} className="catatan"><TriangleAlert size={18} />{f.expected ? 'Baris yang berbeda disorot, paling banyak 5 baris.' : f.message.replace('Hasil Anda', 'Hasil')}</p>)}
        </section>
        <aside>
          <form className="panel" onSubmit={simpan}>
            <h2>Ubah nilai</h2>
            <p className="redup">Skor sistem ({angka(k.system_score)}) tetap tersimpan.</p>
            <Isian label="Nilai baru" inputMode="decimal" value={nilai} onChange={(e) => setNilai(e.target.value)} />
            <Isian label="Catatan" baris={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
            <button className="tombol utama" disabled={sibuk}>Simpan nilai</button>
          </form>
          {k.attempts.length > 1 && <PilihIsian label="Lihat percobaan lain" value={k.id} onChange={(e) => pergi(`/rekap/kiriman/${e.target.value}`)}>{k.attempts.map((a) => <option key={a.id} value={a.id}>Percobaan {a.attempt_no}</option>)}</PilihIsian>}
        </aside>
      </div>
    </>
  )
}
