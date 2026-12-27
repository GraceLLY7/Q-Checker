import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { rpc, useData } from '../../supabase'
import { angka, waktu } from '../../bantu'
import { Badge, Muat, Penggaris, Sql, UmpanBalik } from '../../komponen'
import { Atas } from '../../rangka'

export default function Riwayat() {
  const { id } = useParams(), [pilih, setPilih] = useState()
  const s = useData(() => rpc('riwayat', { p_question: id }), [id])
  return (
    <Atas jejak={s.data?.assignment}>
      <Muat s={s}>{(r) => {
        const a = r.attempts.find((x) => x.id === pilih) ?? r.attempts[0]
        return (
          <>
            <div className="kepala"><div><h1>Riwayat percobaan</h1><p className="redup">Soal {r.kode}: {r.title}</p></div><Link className="tombol" to={`/soal/${id}`}><ChevronLeft size={18} />Kembali ke soal</Link></div>
            <div className="gulir">
              <table>
                <thead><tr><th>Percobaan</th><th>Waktu kirim</th><th>Status</th><th className="kanan">Skor</th><th>Query</th></tr></thead>
                <tbody>
                  {r.attempts.map((x) => (
                    <tr key={x.id} className={x === a ? 'pilihan' : ''}>
                      <td><button className="tautan" aria-pressed={x === a} aria-label={`Buka percobaan ${x.attempt_no}`} onClick={() => setPilih(x.id)}>{x.attempt_no}</button></td>
                      <td>{waktu(x.submitted_at)}</td><td><Badge status={x.status} /></td><td className="kanan">{angka(x.score)}</td><td className="potong"><code>{x.query}</code></td>
                    </tr>
                  ))}
                  {!r.attempts.length && <tr><td colSpan="5" className="redup">Belum ada percobaan untuk soal ini.</td></tr>}
                </tbody>
              </table>
            </div>
            {a && (
              <section className="panel">
                <div className="judul-badge"><h2>Percobaan {a.attempt_no}</h2><Badge status={a.status} /></div>
                {a.components && <Penggaris c={a.components} status={a.system_status} />}
                {a.overridden && <p>Nilai diubah dosen dari {angka(a.system_score)} menjadi {angka(a.score)}.{a.note && ` Catatan ${a.grader}: ${a.note}`}</p>}
                <UmpanBalik isi={a.feedback} />
                <div className="blok-sql"><Sql value={a.query} label={`Query percobaan ${a.attempt_no}`} /></div>
              </section>
            )}
          </>
        )
      }}</Muat>
    </Atas>
  )
}
