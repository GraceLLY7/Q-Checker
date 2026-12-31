import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { Dialog, Isian, Kembali, Konfirmasi, Muat, Pesan } from '../../komponen'
import { angka } from '../../bantu'

export function DaftarKelas() {
  const s = useData(() => rpc('superadmin_semua_kelas'), [])
  const [cari, setCari] = useState('')
  return <>
    <div className="kepala">
      <div>
        <p className="label-peran">Administrator</p>
        <h1>Kelas & Mahasiswa</h1>
        <p className="redup">Lihat semua kelas dan atur mahasiswa yang mengikuti kelas tiap dosen.</p>
      </div>
    </div>
    <Muat s={s}>{(kelas) => {
      const tampil = kelas.filter((k) => `${k.name} ${k.owner_name ?? ''} ${k.owner_email}`.toLowerCase().includes(cari.trim().toLowerCase()))
      return <>
        <div className="saring"><Isian label="Cari kelas atau dosen" placeholder="Nama kelas atau dosen" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} /></div>
        <div className="gulir">
          <table>
            <thead><tr><th>Kelas</th><th>Dosen</th><th className="kanan">Mahasiswa</th><th className="kanan">Tugas</th><th>Tindakan</th></tr></thead>
            <tbody>
              {tampil.map((k) => <tr key={k.id}>
                <td><b>{k.name}</b></td>
                <td>{k.owner_name || '—'}<br /><small className="redup">{k.owner_email}</small></td>
                <td className="kanan">{angka(k.students)}</td>
                <td className="kanan">{angka(k.assignments)}</td>
                <td><Link className="kembali" to={`/superadmin/kelas/${k.id}`} aria-label={`Kelola mahasiswa ${k.name}`}>Kelola mahasiswa<ChevronRight size={18} /></Link></td>
              </tr>)}
              {!tampil.length && <tr><td colSpan="5" className="redup">{kelas.length ? 'Tidak ada kelas yang cocok.' : 'Belum ada kelas yang dibuat dosen.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="redup">Menampilkan {tampil.length} dari {kelas.length} kelas.</p>
      </>
    }}</Muat>
  </>
}

export function Kelas() {
  const { id } = useParams()
  const s = useData(() => rpc('superadmin_kelas', { p_class: id }), [id])
  const [tambah, setTambah] = useState(false), [hapus, setHapus] = useState(), [pesan, setPesan] = useState()

  async function pilihMahasiswa(m) {
    await rpc('superadmin_tambah_anggota', { p_class: id, p_student: m.id })
    await s.ulang()
    setPesan(['benar', `${m.name || m.email} ditambahkan ke kelas.`])
  }

  return <>
    <Kembali ke="/superadmin/kelas">Semua kelas</Kembali>
    {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
    <Muat s={s}>{(k) => <>
      <div className="kepala">
        <div>
          <p className="label-peran">Administrator</p>
          <h1>{k.name}</h1>
          <p className="redup">{k.members.length} mahasiswa · Dosen: {k.owner_name || k.owner_email}</p>
        </div>
        <button className="tombol utama" disabled={!k.tersedia.length} onClick={() => setTambah(true)}><Plus size={18} />Tambah mahasiswa</button>
      </div>
      <div className="gulir">
        <table>
          <thead><tr><th>Nama</th><th>NIM</th><th>Email</th><th>Tindakan</th></tr></thead>
          <tbody>
            {k.members.map((m) => <tr key={m.id}>
              <td><b>{m.name}</b></td>
              <td>{m.nim || '—'}</td>
              <td>{m.email}</td>
              <td><button className="ikon" aria-label={`Keluarkan ${m.name}`} onClick={() => setHapus(m)}><Trash2 size={18} /></button></td>
            </tr>)}
            {!k.members.length && <tr><td colSpan="4" className="redup">Belum ada mahasiswa di kelas ini.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="redup">Menampilkan {k.members.length} mahasiswa. Perubahan anggota langsung berlaku untuk kelas ini.</p>
      {tambah && <Dialog judul={`Tambah mahasiswa ke ${k.name}`} tutup={() => setTambah(false)} lebar="min(720px, 92vw)">
        <TambahAnggota kelas={k} pilih={pilihMahasiswa} tutup={() => setTambah(false)} />
      </Dialog>}
      {hapus && <Konfirmasi judul={`Keluarkan ${hapus.name}?`} isi="Mahasiswa tidak bisa lagi membuka tugas kelas ini. Akun dan kirimannya tetap tersimpan." tombol="Keluarkan" bahaya tutup={() => setHapus()}
        aksi={async () => {
          await rpc('superadmin_keluarkan_anggota', { p_class: id, p_student: hapus.id })
          await s.ulang()
          setPesan(['benar', `${hapus.name || hapus.email} dikeluarkan dari ${k.name}.`])
          setHapus()
        }} />}
    </>}</Muat>
  </>
}

function TambahAnggota({ kelas, pilih, tutup }) {
  const [cari, setCari] = useState(''), [proses, setProses] = useState(), [galat, setGalat] = useState()
  const tampil = kelas.tersedia.filter((m) => `${m.name} ${m.nim ?? ''} ${m.email}`.toLowerCase().includes(cari.trim().toLowerCase()))
  async function tambah(m) {
    setProses(m.id); setGalat()
    try { await pilih(m) } catch (e) { setGalat(e.message) } finally { setProses() }
  }
  return <>
    <Isian label="Cari mahasiswa" placeholder="Nama, NIM, atau email" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} />
    {galat && <Pesan>{galat}</Pesan>}
    <div className="gulir tinggi">
      <table>
        <thead><tr><th>Nama</th><th>NIM</th><th>Email</th><th className="kanan">Tindakan</th></tr></thead>
        <tbody>
          {tampil.map((m) => <tr key={m.id}>
            <td><b>{m.name}</b></td>
            <td>{m.nim || '—'}</td>
            <td>{m.email}</td>
            <td className="kanan"><button className="tombol" disabled={proses === m.id} onClick={() => tambah(m)}>{proses === m.id ? 'Menambah…' : 'Tambahkan'}</button></td>
          </tr>)}
          {!tampil.length && <tr><td colSpan="4" className="redup">{kelas.tersedia.length ? 'Tidak ada mahasiswa yang cocok.' : 'Semua mahasiswa sudah ada di kelas ini.'}</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="aksi-dialog"><button className="tombol utama" onClick={tutup}>Selesai</button></div>
  </>
}
