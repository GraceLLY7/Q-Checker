import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CircleCheck, Play, Upload, X } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { angka, bacaCsv } from '../../bantu'
import { Centang, Isian, Muat, Pesan, PilihIsian, Sql, TabelData } from '../../komponen'

const BAWAAN = { match_columns_by: 'name', ignore_column_order: true, ordered: false, numeric_tolerance: 0.001, case_sensitive_values: true, trim_whitespace: true, partial_threshold: 50 }
const keAngka = (s) => (String(s).trim() === '' ? NaN : Number(String(s).replace(',', '.')))

export default function EditorSoal() {
  const { id, soalId } = useParams()
  const s = useData(async () => {
    const tugas = await hasil(sb.from('assignments').select('*').eq('id', id).single())
    const [soal, dataset, kelas] = await Promise.all([hasil(sb.from('questions').select('*').eq('assignment_id', id).order('created_at')), hasil(sb.from('datasets').select('*').order('created_at')), rpc('kelas_dosen', { p_class: tugas.class_id })])
    const ke = soalId === 'baru' ? soal.length : soal.findIndex((q) => q.id === soalId)
    if (ke < 0) throw new Error('Soal ini tidak ditemukan. Mungkin sudah dihapus.')
    return { tugas, dataset, soal: soal[ke], kode: String.fromCharCode(65 + ke), kiriman: kelas.assignments.find((a) => a.id === id).submissions }
  }, [id, soalId])
  return <Muat s={s}>{(d) => <Editor key={soalId} {...d} />}</Muat>
}

function Editor({ tugas, dataset, soal, kode, kiriman }) {
  const pergi = useNavigate(), berkas = useRef()
  const [q, setQ] = useState({ title: soal?.title ?? '', prompt: soal?.prompt ?? '', dataset_id: soal?.dataset_id ?? dataset[0]?.id ?? '', points: soal?.points ?? '', reference_sql: soal?.reference_sql ?? '' })
  const [cfg, setCfg] = useState(() => { const c = { ...BAWAAN, ...soal?.compare_config }; return { ...c, numeric_tolerance: String(c.numeric_tolerance).replace('.', ',') } })
  // csv: { columns, rows } baru, atau 'lama' bila kunci tersimpan berasal dari CSV.
  const [csv, setCsv] = useState(soal?.expected_from_csv ? 'lama' : null)
  const [uji, setUji] = useState(), [galat, setGalat] = useState(), [sibuk, setSibuk] = useState(false)
  const isi = (k) => ({ value: q[k], onChange: (e) => setQ({ ...q, [k]: e.target.value }) })
  const cek = (k) => ({ checked: cfg[k], onChange: (e) => setCfg({ ...cfg, [k]: e.target.checked }) })
  const data = dataset.find((d) => d.id === q.dataset_id)
  const kunciCsv = csv === 'lama' ? soal.expected_json : csv
  // Sebelum diuji, soal lama menampilkan kunci yang tersimpan. uji null berarti query atau dataset baru diubah.
  const tampil = kunciCsv ?? (uji?.error ? null : uji) ?? (uji === undefined && soal && !soal.expected_from_csv ? soal.expected_json : null)

  async function ujiKunci() {
    setSibuk(true); setGalat()
    try { setUji(await rpc('uji_kunci', { p_dataset: q.dataset_id, p_query: q.reference_sql })) } catch (e) { setGalat(e.message) }
    setSibuk(false)
  }
  async function unggah(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setGalat()
    try { setCsv(bacaCsv(await f.text())) } catch (e) { setGalat(e.message) }
  }
  async function simpan() {
    setGalat()
    const points = keAngka(q.points), numeric_tolerance = keAngka(cfg.numeric_tolerance), partial_threshold = keAngka(cfg.partial_threshold)
    if (!(points > 0)) return setGalat('Poin harus lebih dari 0.')
    if (!(numeric_tolerance >= 0)) return setGalat('Toleransi angka harus 0 atau lebih.')
    if (!(partial_threshold >= 0 && partial_threshold <= 100)) return setGalat('Batas Mendekati harus 0 sampai 100.')
    setSibuk(true)
    try {
      const h = await rpc('simpan_soal', { p: { ...q, id: soal?.id, assignment_id: tugas.id, points, compare_config: { ...cfg, numeric_tolerance, partial_threshold }, csv: csv && csv !== 'lama' ? csv : undefined, remove_csv: !csv } })
      pergi(`/tugas/${tugas.id}`, { state: { pesan: `Soal ${kode} disimpan.${h.reevaluated ? ` ${h.reevaluated} kiriman dinilai ulang.` : ''}`, peringatan: h.warnings } })
    } catch (e) { setGalat(e.message); setSibuk(false) }
  }

  if (!dataset.length) return <><h1>Soal {kode}</h1><Pesan jenis="mendekati">Soal butuh dataset, yaitu tabel yang akan ditanyakan ke mahasiswa. <Link to="/dataset">Tambah dataset dulu</Link></Pesan></>
  return (
    <>
      <div className="kepala"><div><h1>Soal {kode}</h1><p className="redup">{tugas.title}</p></div><div className="aksi"><Link className="tombol" to={`/tugas/${tugas.id}`}>Batal</Link><button className="tombol utama" disabled={sibuk} onClick={simpan}>Simpan soal</button></div></div>
      {galat && <Pesan>{galat}</Pesan>}
      {soal && kiriman > 0 && <Pesan jenis="mendekati">Tugas ini sudah punya kiriman. Kalau kunci atau cara membandingkan diubah, semua kiriman soal ini langsung dinilai ulang.</Pesan>}
      <div className="dua-kolom rata">
        <section>
          <Isian label="Judul" {...isi('title')} placeholder="Total belanja tiap pelanggan" />
          <Isian label="Teks soal" baris={4} {...isi('prompt')} />
          <div className="dua lebar-kiri">
            <PilihIsian label="Dataset" value={q.dataset_id} onChange={(e) => { setQ({ ...q, dataset_id: e.target.value }); setUji(null) }}>{dataset.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</PilihIsian>
            <Isian label="Poin" inputMode="decimal" {...isi('points')} />
          </div>
          {data && <small className="redup">Tabel: {data.tables.map((t) => `${t.name} (${t.columns.map((k) => k.name).join(', ')})`).join('; ')}</small>}
          <div className="isian"><label>Query referensi</label><div className="kotak-sql"><Sql value={q.reference_sql} onChange={(v) => { setQ({ ...q, reference_sql: v }); setUji(null) }} label="Query referensi" /></div></div>
          <div className="aksi">
            <button className="tombol utama" disabled={sibuk || !q.reference_sql.trim()} onClick={ujiKunci}><Play size={18} />Uji kunci</button>
            <input ref={berkas} type="file" accept=".csv,text/csv" hidden onChange={unggah} />
            <button className="tombol" onClick={() => berkas.current.click()}><Upload size={18} />Unggah CSV output</button>
          </div>
          <h2>Cara membandingkan hasil</h2>
          <div className="tiga">
            <PilihIsian label="Cocokkan kolom menurut" value={cfg.match_columns_by} onChange={(e) => setCfg({ ...cfg, match_columns_by: e.target.value })}><option value="name">Nama kolom</option><option value="position">Posisi kolom</option></PilihIsian>
            <Isian label="Toleransi angka" inputMode="decimal" value={cfg.numeric_tolerance} onChange={(e) => setCfg({ ...cfg, numeric_tolerance: e.target.value })} />
            <Isian label="Batas Mendekati" inputMode="decimal" value={cfg.partial_threshold} onChange={(e) => setCfg({ ...cfg, partial_threshold: e.target.value })} />
          </div>
          <div className="dua">
            <Centang label="Abaikan urutan kolom" {...cek('ignore_column_order')} disabled={cfg.match_columns_by === 'position'} />
            <Centang label="Urutan baris harus sama" {...cek('ordered')} />
            <Centang label="Bedakan huruf besar dan kecil" {...cek('case_sensitive_values')} />
            <Centang label="Abaikan spasi di awal dan akhir" {...cek('trim_whitespace')} />
          </div>
        </section>
        <section className="panel">
          <h2>Pratinjau output kunci</h2>
          {uji?.error && <Pesan jenis="error">{uji.error}</Pesan>}
          {uji && !uji.error && <p className="berhasil"><CircleCheck size={18} />Query berjalan: {angka(uji.rows.length)} baris, {uji.columns.length} kolom</p>}
          {uji?.rows?.length === 0 && <Pesan jenis="mendekati">Query referensi tidak menghasilkan baris.</Pesan>}
          {kunciCsv && <div className="baris"><b>Kunci memakai CSV</b><button className="tautan" onClick={() => setCsv(null)}><X size={16} />Pakai hasil query saja</button></div>}
          {tampil ? (
            <>
              <TabelData columns={tampil.columns} rows={tampil.rows.slice(0, 100)} />
              <p className="redup">{tampil.rows.length > 100 && `Menampilkan 100 dari ${angka(tampil.rows.length)} baris. `}Periksa hasil ini sebelum menyimpan. Jawaban mahasiswa akan dibandingkan dengan tabel di atas.</p>
            </>
          ) : !uji?.error && <p className="redup">Tulis query referensi, lalu tekan Uji kunci.</p>}
        </section>
      </div>
    </>
  )
}
