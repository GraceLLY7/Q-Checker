import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronRight, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { hasil, rpc, sb, useData } from '../../supabase'
import { bacaCsv } from '../../bantu'
import { Dialog, Isian, Kembali, Konfirmasi, Muat, Pesan } from '../../komponen'

// Dialog berisi satu formulir; simpan(nilai) boleh gagal.
function DialogForm({ judul, tombol, isian, simpan, tutup, children }) {
  const [nilai, setNilai] = useState(Object.fromEntries(isian.map((i) => [i.nama, i.awal ?? '']))), [galat, setGalat] = useState(), [sibuk, setSibuk] = useState(false)
  const kirim = async (e) => {
    e.preventDefault(); setSibuk(true); setGalat()
    try { await simpan(nilai) } catch (e) { setGalat(e.message); setSibuk(false) }
  }
  return (
    <Dialog judul={judul} tutup={tutup}>
      <form onSubmit={kirim}>
        {isian.map(({ nama, awal, ...p }) => <Isian key={nama} {...p} value={nilai[nama]} onChange={(e) => setNilai({ ...nilai, [nama]: e.target.value })} />)}
        {children}
        {galat && <Pesan>{galat}</Pesan>}
        <div className="aksi-dialog"><button type="button" className="tombol" onClick={tutup}>Batal</button><button className="tombol utama" disabled={sibuk}>{sibuk ? 'Memproses…' : tombol}</button></div>
      </form>
    </Dialog>
  )
}

export function DaftarKelas() {
  const s = useData(() => rpc('beranda_dosen'), []), [dialog, setDialog] = useState()
  const tutup = () => setDialog()
  const beres = async (janji) => { await hasil(janji); await s.ulang(); tutup() }
  return (
    <>
      <div className="kepala"><div><h1>Kelas</h1><p className="redup">Pilih kelas untuk mengatur mahasiswanya.</p></div><button className="tombol utama" onClick={() => setDialog({ baru: true })}><Plus size={18} />Tambah kelas</button></div>
      <Muat s={s}>{({ classes }) => (
        <div className="gulir">
          <table>
            <thead><tr><th>Kelas</th><th className="kanan">Mahasiswa</th><th></th><th>Tindakan</th></tr></thead>
            <tbody>
              {classes.map((k) => (
                <tr key={k.id}><td><b>{k.name}</b></td><td className="kanan">{k.students}</td><td><Link className="kembali" to={`/kelas/${k.id}`}>Kelola mahasiswa<ChevronRight size={18} /></Link></td>
                  <td><button className="ikon" aria-label={`Ubah nama ${k.name}`} onClick={() => setDialog({ ubah: k })}><Pencil size={18} /></button><button className="ikon" aria-label={`Hapus ${k.name}`} onClick={() => setDialog({ hapus: k })}><Trash2 size={18} /></button></td></tr>
              ))}
              {!classes.length && <tr><td colSpan="4" className="redup">Belum ada kelas. Tambah kelas untuk mulai.</td></tr>}
            </tbody>
          </table>
        </div>
      )}</Muat>
      {dialog?.baru && <DialogForm judul="Tambah kelas" tombol="Tambah" tutup={tutup} isian={[{ nama: 'name', label: 'Nama kelas', required: true }]} simpan={(v) => beres(sb.from('classes').insert(v))} />}
      {dialog?.ubah && <DialogForm judul="Ubah nama kelas" tombol="Simpan" tutup={tutup} isian={[{ nama: 'name', label: 'Nama kelas', required: true, awal: dialog.ubah.name }]} simpan={(v) => beres(sb.from('classes').update(v).eq('id', dialog.ubah.id))} />}
      {dialog?.hapus && <Konfirmasi judul={`Hapus ${dialog.hapus.name}?`} isi={`Semua tugas (${dialog.hapus.published + dialog.hapus.draft}), kiriman, dan nilai di kelas ini ikut terhapus permanen. Akun mahasiswa tetap ada.`} tombol="Hapus" bahaya tutup={tutup} aksi={() => beres(sb.from('classes').delete().eq('id', dialog.hapus.id))} />}
    </>
  )
}

export function Kelas() {
  const { id } = useParams()
  const s = useData(() => rpc('kelas_dosen', { p_class: id }), [id])
  const [cari, setCari] = useState(''), [dialog, setDialog] = useState(), [hasilTambah, setHasil] = useState(), [galat, setGalat] = useState(), [proses, setProses] = useState()
  const berkas = useRef()
  const tutup = () => setDialog()

  async function tambah(daftar) {
    const semua = []
    try {
      for (const [i, email] of daftar.entries()) {
        setProses(`Menambahkan ${i + 1} dari ${daftar.length} mahasiswa…`)
        try {
          const status = await rpc('tambah_mahasiswa_terdaftar', { p_class: id, p_email: email })
          semua.push({ email, pesan: status === 'ada' ? 'Sudah di kelas ini' : 'Ditambahkan' })
        } catch (e) { semua.push({ email, pesan: e.message }) }
      }
    } finally {
      setProses()
      if (semua.length) setHasil(semua)
      s.ulang()
    }
  }
  async function unggah(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setGalat()
    try {
      const { columns, rows } = bacaCsv(await f.text()), k = columns.map((c) => c.toLowerCase())
      const email = k.indexOf('email')
      if (email < 0) throw new Error('Baris pertama CSV harus memuat kolom email.')
      await tambah(rows.map((r) => r[email]).filter(Boolean))
    } catch (e) { setGalat(e.message) }
  }
  return (
    <Muat s={s}>{(kelas) => {
      const tampil = kelas.members.filter((m) => `${m.name} ${m.nim ?? ''}`.toLowerCase().includes(cari.trim().toLowerCase()))
      return (
        <>
          <Kembali ke="/kelas">Semua kelas</Kembali>
          <div className="kepala">
            <div><h1>{kelas.name}</h1><p className="redup">{kelas.members.length} mahasiswa</p></div>
            <div className="aksi">
              <input ref={berkas} type="file" accept=".csv,text/csv" hidden onChange={unggah} />
              <button className="tombol" disabled={proses} onClick={() => berkas.current.click()}><Upload size={18} />Unggah CSV</button>
              <button className="tombol utama" disabled={proses} onClick={() => setDialog({ baru: true })}><Plus size={18} />Tambah mahasiswa</button>
            </div>
          </div>
          {proses && <p role="status">{proses}</p>}
          {galat && <Pesan>{galat}</Pesan>}
          <div className="saring"><Isian label="Cari mahasiswa" placeholder="Nama atau NIM" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} /></div>
          <div className="gulir">
            <table>
              <thead><tr><th>Nama</th><th>NIM</th><th>Email</th><th>Tindakan</th></tr></thead>
              <tbody>
                {tampil.map((m) => (
                  <tr key={m.id}><td><b>{m.name}</b></td><td>{m.nim}</td><td>{m.email}</td>
                    <td><button className="ikon" aria-label={`Keluarkan ${m.name}`} onClick={() => setDialog({ hapus: m })}><Trash2 size={18} /></button></td></tr>
                ))}
                {!tampil.length && <tr><td colSpan="4" className="redup">{kelas.members.length ? 'Tidak ada yang cocok.' : 'Belum ada mahasiswa.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="redup">Menampilkan {tampil.length} dari {kelas.members.length} mahasiswa. CSV perlu kolom email.</p>

          {dialog?.baru && <DialogForm judul="Tambah mahasiswa terdaftar" tombol="Tambah" tutup={tutup} isian={[{ nama: 'email', label: 'Email mahasiswa', type: 'email', required: true }]} simpan={async (v) => { tutup(); await tambah([v.email]) }} />}
          {dialog?.hapus && <Konfirmasi judul={`Keluarkan ${dialog.hapus.name}?`} isi="Mahasiswa tidak bisa lagi membuka tugas kelas ini. Akun dan kirimannya tetap tersimpan." tombol="Keluarkan" bahaya tutup={tutup}
            aksi={async () => { await hasil(sb.from('enrollments').delete().eq('class_id', id).eq('student_id', dialog.hapus.id)); await s.ulang(); tutup() }} />}
          {hasilTambah && <HasilAkun daftar={hasilTambah} tutup={() => setHasil()} />}
        </>
      )
    }}</Muat>
  )
}

function HasilAkun({ daftar, tutup }) {
  return (
    <Dialog judul="Hasil penambahan mahasiswa" tutup={tutup} lebar="min(720px, 92vw)">
      <div className="gulir tinggi">
        <table>
          <thead><tr><th>Email</th><th>Hasil</th></tr></thead>
          <tbody>{daftar.map((d, i) => <tr key={i}><td>{d.email}</td><td>{d.pesan}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="aksi-dialog">
        <button className="tombol utama" onClick={tutup}>Selesai</button>
      </div>
    </Dialog>
  )
}
