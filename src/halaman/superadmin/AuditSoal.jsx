import { useState } from 'react'
import { Archive, ArchiveRestore, Ban, CircleCheck, Search } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { Isian, Konfirmasi, Muat, Pesan, PilihIsian } from '../../komponen'
import { angka } from '../../bantu'

export default function AuditSoal() {
  const s = useData(() => rpc('superadmin_daftar_soal'), [])
  const [cari, setCari] = useState(''), [status, setStatus] = useState('')
  const [tanya, setTanya] = useState(), [pesan, setPesan] = useState()
  return <>
    <div className="kepala">
      <div>
        <p className="label-peran">Administrator</p>
        <h1>Audit Soal</h1>
        <p className="redup">Tinjau soal dari semua dosen. Tarik soal bermasalah tanpa menghapus riwayat kiriman.</p>
      </div>
    </div>
    {pesan && <Pesan jenis={pesan[0]}>{pesan[1]}</Pesan>}
    <Muat s={s}>{(daftar) => {
      const tampil = daftar.filter((q) => {
        const cocokStatus = !status || (status === 'aktif' ? !q.archived_at : Boolean(q.archived_at))
        const teks = `${q.title} ${q.assignment} ${q.class_name} ${q.owner_name ?? ''} ${q.owner_email}`.toLowerCase()
        return cocokStatus && teks.includes(cari.trim().toLowerCase())
      })
      return <>
        <div className="saring">
          <Isian label="Cari soal" placeholder="Judul, tugas, kelas, atau dosen" value={cari} onChange={(e) => setCari(e.target.value)} ikon={<Search size={18} />} />
          <PilihIsian label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option><option value="aktif">Aktif</option><option value="ditarik">Ditarik</option>
          </PilihIsian>
        </div>
        <div className="gulir">
          <table>
            <thead><tr><th>Soal</th><th>Kelas & dosen</th><th>Dataset</th><th className="kanan">Poin</th><th className="kanan">Kiriman</th><th>Status</th><th className="kanan">Tindakan</th></tr></thead>
            <tbody>
              {tampil.map((q) => <tr key={q.id}>
                <td><b>Soal {q.kode} · {q.title}</b><br /><small className="redup">{q.assignment}</small></td>
                <td>{q.class_name}<br /><small className="redup">{q.owner_name || q.owner_email}</small></td>
                <td>{q.dataset_name}</td>
                <td className="kanan">{angka(q.points)}</td>
                <td className="kanan">{angka(q.submissions)}</td>
                <td>{q.archived_at ? <span className="badge salah"><Ban size={16} />Ditarik</span> : <span className="badge benar"><CircleCheck size={16} />Aktif</span>}</td>
                <td className="kanan">{q.archived_at
                  ? <button className="tombol" onClick={() => setTanya({ q, arsip: false })}><ArchiveRestore size={18} />Aktifkan</button>
                  : <button className="tombol bahaya" onClick={() => setTanya({ q, arsip: true })}><Archive size={18} />Tarik</button>}</td>
              </tr>)}
              {!tampil.length && <tr><td colSpan="7" className="redup">{daftar.length ? 'Tidak ada soal yang cocok.' : 'Belum ada soal dari dosen mana pun.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="redup">Menampilkan {tampil.length} dari {daftar.length} soal. Soal yang ditarik tidak terlihat mahasiswa, tetapi kiriman dan nilai lama tetap tersimpan.</p>
        {tanya && <Konfirmasi
          judul={tanya.arsip ? `Tarik soal ${tanya.q.kode}?` : `Aktifkan kembali soal ${tanya.q.kode}?`}
          isi={tanya.arsip
            ? `Soal "${tanya.q.title}" dari ${tanya.q.class_name} tidak akan muncul untuk mahasiswa. ${tanya.q.submissions ? `${tanya.q.submissions} kiriman dan nilainya tetap tersimpan.` : 'Belum ada kiriman untuk soal ini.'}`
            : `Soal "${tanya.q.title}" akan muncul kembali di dashboard mahasiswa.`}
          tombol={tanya.arsip ? 'Tarik soal' : 'Aktifkan'} bahaya={tanya.arsip} tutup={() => setTanya()}
          aksi={async () => {
            await rpc('superadmin_arsipkan_soal', { p_question: tanya.q.id, p_arsip: tanya.arsip })
            await s.ulang()
            setPesan(['benar', tanya.arsip ? `Soal ${tanya.q.kode} ditarik.` : `Soal ${tanya.q.kode} diaktifkan kembali.`])
            setTanya()
          }} />}
      </>
    }}</Muat>
  </>
}
