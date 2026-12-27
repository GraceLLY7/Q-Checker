import { useRef, useState } from 'react'
import { CircleCheck, Plus, Trash2, Upload, X } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { angka, bacaCsv, namaSql, tebakJenis } from '../../bantu'
import { Isian, Konfirmasi, Muat, Pesan, PilihIsian, Sql, TabelData } from '../../komponen'

const JENIS = { bigint: 'Angka bulat', numeric: 'Angka desimal', text: 'Teks', date: 'Tanggal', boolean: 'Ya/tidak' }

export default function Dataset() {
  const s = useData(async () => {
    const [dataset, soal] = await Promise.all([hasil(sb.from('datasets').select('*').order('created_at')), hasil(sb.from('questions').select('dataset_id'))])
    return dataset.map((d) => ({ ...d, dipakai: soal.filter((q) => q.dataset_id === d.id).length }))
  }, [])
  const [pilih, setPilih] = useState(), [baru, setBaru] = useState(false), [hapus, setHapus] = useState()
  return (
    <>
      <div className="kepala"><div><h1>Dataset</h1><p className="redup">Tabel contoh yang ditanyakan di soal.</p></div>{!baru && s.data?.length > 0 && <button className="tombol utama" onClick={() => setBaru(true)}><Plus size={18} />Tambah dataset</button>}</div>
      <Muat s={s}>{(daftar) => {
        if (baru || !daftar.length) return <Tambah batal={daftar.length ? () => setBaru(false) : null} selesai={async (id) => { await s.ulang(); setPilih(id); setBaru(false) }} />
        const d = daftar.find((x) => x.id === pilih) ?? daftar[0]
        return (
          <div className="dataset">
            <nav aria-label="Daftar dataset">{daftar.map((x) => <button key={x.id} aria-current={x === d} onClick={() => setPilih(x.id)}><b>{x.name}</b><small className="redup">{x.tables.length} tabel, {x.dipakai ? `dipakai ${x.dipakai} soal` : 'belum dipakai'}</small></button>)}</nav>
            <section className="panel">
              <div className="baris"><h2>{d.name}</h2>{!d.dipakai && <button className="tautan" onClick={() => setHapus(d)}><Trash2 size={18} />Hapus</button>}</div>
              <p className="berhasil"><CircleCheck size={18} />Tabel berhasil dimuat</p>
              {d.tables.map((t) => <div key={t.name}><div className="baris"><h3>{t.name}</h3><span className="redup">{angka(t.total)} baris</span></div><TabelData columns={t.columns.map((k) => k.name)} types={t.columns.map((k) => k.type)} rows={t.rows} />{t.total > 20 && <small className="redup">Menampilkan 20 baris pertama.</small>}</div>)}
            </section>
          </div>
        )
      }}</Muat>
      {hapus && <Konfirmasi judul={`Hapus ${hapus.name}?`} isi="Semua tabel di dataset ini akan dihapus permanen." tombol="Hapus" bahaya tutup={() => setHapus()} aksi={async () => { await rpc('hapus_dataset', { p_dataset: hapus.id }); await s.ulang(); setHapus() }} />}
    </>
  )
}

const CARA = [['csv', 'Unggah CSV', 'Paling mudah. Satu berkas menjadi satu tabel, baris pertama menjadi nama kolom.'], ['skrip', 'Skrip SQL', 'CREATE TABLE dan INSERT, kalau sudah punya.']]

function Tambah({ batal, selesai }) {
  const [cara, setCara] = useState('csv'), [nama, setNama] = useState(''), [tabel, setTabel] = useState([]), [skrip, setSkrip] = useState('')
  const [galat, setGalat] = useState(), [sibuk, setSibuk] = useState(false), berkas = useRef()
  const ubahTabel = (i, x) => setTabel(tabel.map((t, n) => (n === i ? { ...t, ...x } : t)))

  async function unggah(e) {
    const files = [...e.target.files]
    e.target.value = ''
    setGalat()
    try {
      const baru = []
      for (const f of files) {
        const teks = await f.text()
        if (cara === 'skrip') return setSkrip(teks)
        let c
        try { c = bacaCsv(teks) } catch (e) { throw new Error(`${f.name}: ${e.message}`) }
        baru.push({ name: namaSql(f.name.replace(/\.[^.]*$/, '')), columns: c.columns.map((k, i) => ({ name: namaSql(k), type: tebakJenis(c.rows.map((r) => r[i])) })), rows: c.rows })
      }
      setTabel([...tabel, ...baru])
    } catch (e) { setGalat(e.message) }
  }
  async function simpan(e) {
    e.preventDefault()
    setSibuk(true); setGalat()
    try { await selesai(await rpc('buat_dataset', cara === 'csv' ? { p_name: nama, p_tables: tabel } : { p_name: nama, p_script: skrip })) } catch (e) { setGalat(e.message); setSibuk(false) }
  }
  return (
    <form className="panel" onSubmit={simpan}>
      <h2>Dataset baru</h2>
      <Isian label="Nama dataset" required placeholder="Toko sederhana" value={nama} onChange={(e) => setNama(e.target.value)} />
      <div className="pilihan-cara" role="radiogroup" aria-label="Cara mengisi">
        {CARA.map(([k, a, b]) => <label key={k} className="tingkat"><input type="radio" name="cara" checked={cara === k} onChange={() => setCara(k)} /><span><b>{a}</b><small className="redup">{b}</small></span></label>)}
      </div>
      <input ref={berkas} type="file" hidden multiple={cara === 'csv'} accept={cara === 'csv' ? '.csv,text/csv' : '.sql,.txt'} onChange={unggah} />
      <button type="button" className="tombol" onClick={() => berkas.current.click()}><Upload size={18} />{cara === 'csv' ? 'Pilih berkas CSV' : 'Pilih berkas SQL'}</button>
      {cara === 'csv' && <small className="redup">Dari Excel: pilih File, Save As, lalu jenis CSV UTF-8. Satu sheet menjadi satu berkas.</small>}
      {cara === 'skrip' && <div className="kotak-sql"><Sql value={skrip} onChange={setSkrip} label="Skrip SQL dataset" /></div>}
      {cara === 'csv' && tabel.map((t, i) => (
        <div key={i} className="tabel-baru">
          <div className="baris"><Isian label="Nama tabel" value={t.name} onChange={(e) => ubahTabel(i, { name: e.target.value })} /><button type="button" className="tautan" onClick={() => setTabel(tabel.filter((_, n) => n !== i))}><X size={18} />Buang tabel</button></div>
          <div className="kolom-baru">{t.columns.map((k, n) => {
            const ubah = (x) => ubahTabel(i, { columns: t.columns.map((c, m) => (m === n ? { ...c, ...x } : c)) })
            return <div key={n}><Isian label={`Kolom ${n + 1}`} value={k.name} onChange={(e) => ubah({ name: e.target.value })} /><PilihIsian label="Jenis" value={k.type} onChange={(e) => ubah({ type: e.target.value })}>{Object.entries(JENIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</PilihIsian></div>
          })}</div>
          <TabelData columns={t.columns.map((k) => k.name)} rows={t.rows.slice(0, 5)} />
          <small className="redup">Menampilkan {Math.min(5, t.rows.length)} dari {angka(t.rows.length)} baris.</small>
        </div>
      ))}
      {galat && <Pesan>{galat}</Pesan>}
      <div className="aksi-dialog">{batal && <button type="button" className="tombol" onClick={batal}>Batal</button>}<button className="tombol utama" disabled={sibuk || (cara === 'csv' ? !tabel.length : !skrip.trim())}>{sibuk ? 'Memuat…' : 'Simpan dataset'}</button></div>
    </form>
  )
}
