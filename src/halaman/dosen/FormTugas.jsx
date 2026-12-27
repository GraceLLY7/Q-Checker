import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Copy, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { angka, dariInput, keInput, waktu } from '../../bantu'
import { Isian, Kembali, Konfirmasi, Muat, Pesan } from '../../komponen'

const TINGKAT = [['Status dan skor', 'Cocok untuk ujian'], ['Tambah jenis kesalahan', 'Misalnya: jumlah baris tidak sesuai'], ['Tambah detail kesalahan', 'Misalnya: 4 baris, diharapkan 5'], ['Tambah contoh baris', 'Paling banyak 5 baris, cocok untuk latihan']]

async function ambil(id, kelasId) {
  const tugas = id ? await hasil(sb.from('assignments').select('*').eq('id', id).single()) : { class_id: kelasId, title: '', description: '', open_at: null, due_at: null, max_attempts: 3, feedback_level: 3 }
  const [kelas, soal] = await Promise.all([rpc('kelas_dosen', { p_class: tugas.class_id }), id ? hasil(sb.from('questions').select('*').eq('assignment_id', id).order('created_at')) : []])
  return { tugas, kelas, soal }
}

export default function FormTugas() {
  const { id, kelasId } = useParams()
  const s = useData(() => ambil(id, kelasId), [id, kelasId])
  return <Muat s={s}>{(d) => <Formulir key={id ?? 'baru'} {...d} ulang={s.ulang} />}</Muat>
}

function Formulir({ tugas, kelas, soal, ulang }) {
  const { state } = useLocation(), pergi = useNavigate()
  const [t, setT] = useState({ ...tugas, open_at: keInput(tugas.open_at), due_at: keInput(tugas.due_at) })
  const [galat, setGalat] = useState(), [pesan, setPesan] = useState(state?.pesan), [sibuk, setSibuk] = useState(false), [tanya, setTanya] = useState()
  const isi = (k) => ({ value: t[k], onChange: (e) => { setT({ ...t, [k]: e.target.value }); setPesan() } })
  const terbit = Boolean(tugas.published_at), kiriman = kelas.assignments.find((a) => a.id === tugas.id)?.submissions ?? 0

  // Simpan lalu kembalikan id. tambahan dipakai untuk mempublikasikan.
  async function simpan(tambahan = {}) {
    if (!t.title.trim()) throw new Error('Judul wajib diisi.')
    const n = Number(t.max_attempts)
    if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error('Maksimum percobaan harus 1 sampai 100.')
    if (t.open_at && t.due_at && t.due_at <= t.open_at) throw new Error('Waktu ditutup harus setelah waktu dibuka.')
    if ((terbit || tambahan.published_at) && !(t.open_at && t.due_at)) throw new Error('Isi waktu dibuka dan ditutup dulu.')
    const data = { title: t.title.trim(), description: t.description.trim(), open_at: dariInput(t.open_at), due_at: dariInput(t.due_at), max_attempts: n, feedback_level: t.feedback_level, ...tambahan }
    const kueri = tugas.id ? sb.from('assignments').update(data).eq('id', tugas.id) : sb.from('assignments').insert({ ...data, class_id: tugas.class_id })
    return (await hasil(kueri.select().single())).id
  }
  async function coba(kerja) {
    setSibuk(true); setGalat(); setPesan()
    try { await kerja() } catch (e) { setGalat(e.message) }
    setSibuk(false)
  }
  const simpanSaja = () => coba(async () => {
    const id = await simpan()
    if (!tugas.id) return pergi(`/tugas/${id}`, { replace: true, state: { pesan: 'Draf disimpan.' } })
    await ulang(); setPesan(terbit ? 'Perubahan disimpan.' : 'Draf disimpan.')
  })
  // Pengaturan ikut disimpan supaya tidak hilang saat pindah ke editor soal.
  const bukaSoal = (soalId) => coba(async () => pergi(`/tugas/${await simpan()}/soal/${soalId}`))
  const gandakan = (q) => coba(async () => {
    await rpc('simpan_soal', { p: { assignment_id: tugas.id, dataset_id: q.dataset_id, title: `${q.title} (salinan)`, prompt: q.prompt, points: q.points, reference_sql: q.reference_sql, compare_config: q.compare_config, ...(q.expected_from_csv && { csv: q.expected_json }) } })
    await ulang(); setPesan('Soal digandakan.')
  })

  return (
    <>
      <Kembali ke={`/tugas/kelas/${tugas.class_id}`}>{kelas.name}</Kembali>
      <div className="kepala">
        <div><h1>{tugas.title || 'Tugas baru'}</h1><p className="redup">{terbit ? `Sudah dipublikasikan di ${kelas.name}` : `Draf untuk ${kelas.name}, belum terlihat oleh mahasiswa`}</p></div>
        <div className="aksi">
          <button className={`tombol ${terbit ? 'utama' : ''}`} disabled={sibuk} onClick={simpanSaja}>{terbit ? 'Simpan perubahan' : 'Simpan draf'}</button>
          {!terbit && <button className="tombol utama" disabled={sibuk} onClick={() => { const g = !soal.length ? 'Tambahkan minimal satu soal sebelum memublikasikan tugas.' : !(t.open_at && t.due_at) && 'Isi waktu dibuka dan ditutup dulu.'; setGalat(g); if (!g) setTanya({ terbit: true }) }}><Send size={18} />Publikasikan</button>}
        </div>
      </div>
      {galat && <Pesan>{galat}</Pesan>}
      {pesan && <Pesan jenis="benar">{pesan}</Pesan>}
      {state?.peringatan?.map((p) => <Pesan key={p} jenis="mendekati">{p}</Pesan>)}
      <div className="dua-kolom">
        <section className="panel">
          <Isian label="Judul" placeholder="Week 1: JOIN dan agregasi" {...isi('title')} />
          <Isian label="Deskripsi" baris={2} {...isi('description')} />
          <div className="dua"><Isian label="Dibuka" type="datetime-local" {...isi('open_at')} /><Isian label="Ditutup" type="datetime-local" {...isi('due_at')} /></div>
          <Isian label="Maksimum percobaan per soal" type="number" min="1" max="100" {...isi('max_attempts')} />
          <fieldset>
            <legend>Umpan balik untuk mahasiswa</legend>
            {TINGKAT.map(([a, b], i) => <label key={i} className="tingkat"><input type="radio" name="tingkat" checked={t.feedback_level === i} onChange={() => { setT({ ...t, feedback_level: i }); setPesan() }} /><span><b>{a}</b><small className="redup">{b}</small></span></label>)}
          </fieldset>
        </section>
        <section>
          <div className="baris"><h2>Soal</h2><span className="redup">Total {angka(soal.reduce((n, q) => n + Number(q.points), 0))} poin</span></div>
          <div className="gulir">
            <table>
              <thead><tr><th>Kode</th><th>Soal</th><th className="kanan">Poin</th><th>Tindakan</th></tr></thead>
              <tbody>
                {soal.map((q, i) => (
                  <tr key={q.id}><td><b>{String.fromCharCode(65 + i)}</b></td><td>{q.title}</td><td className="kanan">{angka(q.points)}</td>
                    <td className="tindakan"><button className="ikon" disabled={sibuk} aria-label={`Ubah ${q.title}`} onClick={() => bukaSoal(q.id)}><Pencil size={18} /></button><button className="ikon" disabled={sibuk} aria-label={`Gandakan ${q.title}`} onClick={() => gandakan(q)}><Copy size={18} /></button><button className="ikon" disabled={sibuk} aria-label={`Hapus ${q.title}`} onClick={() => setTanya({ hapus: q, kode: String.fromCharCode(65 + i) })}><Trash2 size={18} /></button></td></tr>
                ))}
                {!soal.length && <tr><td colSpan="4" className="redup">Belum ada soal.</td></tr>}
              </tbody>
            </table>
          </div>
          <button className="tombol" disabled={sibuk} onClick={() => bukaSoal('baru')}><Plus size={18} />Tambah soal</button>
        </section>
      </div>
      {tanya?.terbit && <Konfirmasi judul={`Publikasikan ${t.title}?`} isi={`Mahasiswa ${kelas.name} bisa mengerjakannya mulai ${waktu(dariInput(t.open_at))} sampai ${waktu(dariInput(t.due_at))}.`} tombol="Publikasikan" tutup={() => setTanya()}
        aksi={async () => { await simpan({ published_at: new Date().toISOString() }); pergi(`/tugas/kelas/${tugas.class_id}`, { state: { pesan: `${t.title} dipublikasikan.` } }) }} />}
      {tanya?.hapus && <Konfirmasi judul={`Hapus soal ${tanya.kode}?`} isi={`Soal dan kuncinya akan dihapus permanen.${kiriman ? ' Kiriman dan nilai mahasiswa untuk soal ini ikut terhapus.' : ''}`} tombol="Hapus" bahaya tutup={() => setTanya()}
        aksi={async () => { await hasil(sb.from('questions').delete().eq('id', tanya.hapus.id)); await ulang(); setTanya() }} />}
    </>
  )
}
