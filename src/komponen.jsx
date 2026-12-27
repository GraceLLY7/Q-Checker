import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Ban, Check, ChevronDown, ChevronLeft, CircleCheck, CircleX, Clock, Contrast, Lock, TriangleAlert } from 'lucide-react'
import { sisaWaktu, waktu } from './bantu'

export const STATUS = { benar: ['Benar', CircleCheck], mendekati: ['Mendekati', Contrast], salah: ['Salah', CircleX], error: ['Error', Ban] }

export function Badge({ status }) {
  const [teks, Ikon] = STATUS[status]
  return <span className={`badge ${status}`}><Ikon size={16} />{teks}</span>
}

const Cm = lazy(() => import('./EditorSql'))
export const Sql = (p) => <Suspense fallback={<pre className="sql-tunggu">{p.value}</pre>}><Cm {...p} /></Suspense>

const IKON_PESAN = { benar: CircleCheck, mendekati: TriangleAlert, salah: Ban, error: Ban }
export function Pesan({ jenis = 'salah', children }) {
  const Ikon = IKON_PESAN[jenis]
  return <div className={`pesan ${jenis}`} role={jenis === 'benar' ? 'status' : 'alert'}><Ikon size={18} /><div>{children}</div></div>
}

// Keadaan memuat dan gagal yang sama di semua halaman.
export function Muat({ s, children }) {
  if (s.galat) return <Pesan>{s.galat}</Pesan>
  if (s.memuat) return <p className="redup" role="status">Memuat…</p>
  return children(s.data)
}

export const Kosong = ({ gambar, judul, children }) => (
  <div className="kosong"><img src={gambar} alt="" width="210" height="150" /><strong>{judul}</strong><p>{children}</p></div>
)

export function Isian({ label, galat, children, ...p }) {
  const id = useId()
  const Tag = p.baris ? 'textarea' : 'input'
  const { baris, ikon, ...sisa } = p
  return (
    <div className="isian">
      <label htmlFor={id}>{label}</label>
      <div className="kotak"><Tag id={id} rows={baris} aria-invalid={galat ? true : undefined} aria-describedby={galat ? `${id}-g` : undefined} {...sisa} />{ikon}</div>
      {galat && <small id={`${id}-g`} className="teks-salah">{galat}</small>}
      {children}
    </div>
  )
}

export function PilihIsian({ label, children, ...p }) {
  const id = useId()
  return <div className="isian"><label htmlFor={id}>{label}</label><div className="kotak"><select id={id} {...p}>{children}</select><ChevronDown size={18} aria-hidden /></div></div>
}

export const Centang = ({ label, ...p }) => <label className="centang"><input type="checkbox" {...p} />{label}</label>

export const Kembali = ({ ke, children }) => <Link className="kembali" to={ke}><ChevronLeft size={18} />{children}</Link>

export function Dialog({ judul, tutup, children, lebar }) {
  const ref = useRef()
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={judul} style={lebar && { width: lebar }} onClose={tutup}>
      <h2>{judul}</h2>
      {children}
    </dialog>
  )
}

// Dialog ya/batal. aksi boleh gagal: pesannya tampil di dialog, dan dialog tetap terbuka.
export function Konfirmasi({ judul, isi, tombol, bahaya, aksi, tutup }) {
  const [galat, setGalat] = useState(), [sibuk, setSibuk] = useState(false)
  const jalan = async () => {
    setSibuk(true); setGalat()
    try { await aksi() } catch (e) { setGalat(e.message); setSibuk(false) }
  }
  return (
    <Dialog judul={judul} tutup={tutup}>
      <p>{isi}</p>
      {galat && <Pesan>{galat}</Pesan>}
      <div className="aksi-dialog">
        <button className="tombol" onClick={tutup} disabled={sibuk}>Batal</button>
        <button className={`tombol ${bahaya ? 'bahaya' : 'utama'}`} onClick={jalan} disabled={sibuk}>{sibuk ? 'Memproses…' : tombol}</button>
      </div>
    </Dialog>
  )
}

const teks = (v) => (v === null ? <i className="redup">NULL</i> : typeof v === 'object' ? JSON.stringify(v) : String(v))
const JENIS = { integer: 'int', bigint: 'int', 'character varying': 'varchar', 'timestamp without time zone': 'timestamp' }

// Tabel isi database atau hasil query. types: jenis kolom di kepala. beda: baris yang disorot.
export function TabelData({ columns, rows, types, beda = [] }) {
  const tanda = new Set(beda.map((b) => JSON.stringify(b)))
  const kanan = columns.map((_, i) => !types && rows.some((r) => typeof r[i] === 'number') && rows.every((r) => r[i] === null || typeof r[i] === 'number'))
  return (
    <div className="gulir" tabIndex={0}>
      <table className="data">
        <thead><tr>{columns.map((k, i) => <th key={i} className={kanan[i] ? 'kanan' : ''}>{k}{types && ` ${JENIS[types[i]] ?? types[i]}`}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, n) => <tr key={n} className={tanda.has(JSON.stringify(r)) ? 'beda' : ''}>{r.map((v, i) => <td key={i} className={kanan[i] ? 'kanan' : ''}>{teks(v)}</td>)}</tr>)}
          {rows.length === 0 && <tr><td colSpan={columns.length} className="redup">Tidak ada baris</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

// Lebar segmen mengikuti bobot PRD: kolom 20, jumlah baris 10, isi 70.
export function Penggaris({ c, status }) {
  return (
    <div className={`penggaris ${status}`}>
      {[['Kolom', c.kolom, 20], ['Baris', c.baris, 10], ['Isi', c.isi, 70]].map(([n, v, b]) => (
        <div key={n} style={{ flex: b }}><div className="rel"><div style={{ width: `${v * 100}%` }} /></div><b>{n}</b><span>{(v * b).toLocaleString('id-ID', { maximumFractionDigits: 1 })}/{b}</span></div>
      ))}
    </div>
  )
}

export function UmpanBalik({ isi }) {
  return isi.map((f, i) => (
    <div key={i} className="umpan">
      <strong>{f.message}</strong>
      {f.expected && (
        <div className="dua">
          <div><h4>Diharapkan</h4><TabelData columns={f.expected_columns} rows={f.expected} /></div>
          <div><h4>Hasil Anda</h4><TabelData columns={f.actual_columns} rows={f.actual} /></div>
        </div>
      )}
    </div>
  ))
}

export function useKini() {
  const [kini, set] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => set(Date.now()), 10000); return () => clearInterval(t) }, [])
  return kini
}
export function SisaWaktu({ tutup }) {
  const sisa = sisaWaktu(tutup, useKini())
  return sisa ? <span className="sisa"><Clock size={18} />Sisa waktu {sisa}</span> : <span className="sisa ditutup"><Lock size={18} />Ditutup {waktu(tutup)}</span>
}

// Dropdown week sesuai desain 11b. pilihan: [{ id, label }]
export function PilihWeek({ pilihan, nilai, ubah }) {
  const [buka, setBuka] = useState(false), [sorot, setSorot] = useState(0), ref = useRef(), id = useId()
  const aktif = pilihan.findIndex((p) => p.id === nilai)
  const pilih = (i) => { setBuka(false); if (pilihan[i].id !== nilai) ubah(pilihan[i].id) }
  const tombol = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') return setBuka(false)
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return
    e.preventDefault()
    if (!buka) { setSorot(aktif); setBuka(true) }
    else if (e.key === 'ArrowDown') setSorot(Math.min(sorot + 1, pilihan.length - 1))
    else if (e.key === 'ArrowUp') setSorot(Math.max(sorot - 1, 0))
    else pilih(sorot)
  }
  return (
    <div className={`week ${buka ? 'buka' : ''}`} ref={ref} onBlur={(e) => !ref.current.contains(e.relatedTarget) && setBuka(false)}>
      <button type="button" role="combobox" aria-label="Pilih tugas" aria-expanded={buka} aria-controls={id} aria-activedescendant={buka ? `${id}-${sorot}` : undefined}
        onClick={() => { setSorot(aktif); setBuka(!buka) }} onKeyDown={tombol}><span>{pilihan[aktif]?.label}</span><ChevronDown size={18} /></button>
      {buka && (
        <ul role="listbox" id={id}>
          {pilihan.map((p, i) => (
            <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === aktif} className={i === sorot ? 'sorot' : ''} onMouseEnter={() => setSorot(i)} onMouseDown={(e) => { e.preventDefault(); pilih(i) }}>
              <span>{p.label}</span>{i === aktif && <Check size={18} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
