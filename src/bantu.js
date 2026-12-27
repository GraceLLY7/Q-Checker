const JAM = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
const TGL = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export const jam = (d) => JAM.format(new Date(d)).replace(':', '.')
export const waktu = (d) => (d ? `${TGL.format(new Date(d))}, ${jam(d)}` : 'Belum diatur')
export const waktuDekat = (d, kini = new Date()) => (d && new Date(d).toDateString() === kini.toDateString() ? `Hari ini, ${jam(d)}` : waktu(d))
export const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 })
export const pendek = (judul) => judul.split(':')[0].trim()

export function sisaWaktu(tutup, kini = Date.now()) {
  const menit = Math.ceil((new Date(tutup) - kini) / 60000)
  if (menit <= 0) return null
  const h = Math.floor(menit / 1440), j = Math.floor((menit % 1440) / 60), m = menit % 60
  return h ? `${h} hari${j ? ` ${j} jam` : ''}` : j ? `${j} jam${m ? ` ${m} menit` : ''}` : `${m} menit`
}

// Isi <input type="datetime-local"> memakai waktu setempat tanpa zona.
export const keInput = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
export const dariInput = (s) => (s ? new Date(s).toISOString() : null)

// CSV dengan tanda kutip; pemisah koma, titik koma, atau tab dikenali dari baris judul.
export function bacaCsv(teks) {
  teks = teks.replace(/^\uFEFF/, '')
  const judul = teks.split(/\r?\n/, 1)[0]
  const pisah = [',', ';', '\t'].sort((a, b) => judul.split(b).length - judul.split(a).length)[0]
  const baris = []
  let sel = '', kolom = [], kutip = false
  const tutupBaris = () => { kolom.push(sel); sel = ''; if (kolom.length > 1 || kolom[0].trim()) baris.push(kolom); kolom = [] }
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i]
    if (kutip) { if (c !== '"') sel += c; else if (teks[i + 1] === '"') { sel += c; i++ } else kutip = false }
    else if (c === '"' && !sel) kutip = true
    else if (c === pisah) { kolom.push(sel); sel = '' }
    else if (c === '\n') tutupBaris()
    else if (c !== '\r') sel += c
  }
  tutupBaris()
  if (baris.length === 0) throw new Error('Berkas CSV kosong.')
  const [kepala, ...isi] = baris
  const salah = isi.findIndex((b) => b.length !== kepala.length)
  if (salah >= 0) throw new Error(`Baris ${salah + 2} punya ${isi[salah].length} kolom, seharusnya ${kepala.length}.`)
  // Excel berbahasa Indonesia memakai ; sebagai pemisah dan koma untuk desimal: 80,5 menjadi 80.5.
  const rapi = (v) => (v === '' ? null : pisah === ';' && /^-?\d+,\d+$/.test(v) ? v.replace(',', '.') : v)
  return { columns: kepala.map((k) => k.trim()), rows: isi.map((b) => b.map(rapi)) }
}

export function tulisCsv(baris) {
  // Awalan ' mencegah Excel menjalankan teks yang diawali = + - @ sebagai rumus.
  const sel = (v) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",;\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  return '\uFEFF' + baris.map((b) => b.map(sel).join(',')).join('\r\n')
}

export function unduh(nama, isi) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' }))
  a.download = nama
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const namaSql = (s) => s.toLowerCase().trim().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, '_$1').slice(0, 50) || 'kolom'

export function tebakJenis(nilai) {
  const isi = nilai.filter((v) => v !== null)
  const semua = (re) => isi.length > 0 && isi.every((v) => re.test(v.trim()))
  if (semua(/^-?(0|[1-9]\d{0,17})$/)) return 'bigint'
  if (semua(/^-?(0|[1-9]\d{0,17})(\.\d+)?$/)) return 'numeric'
  if (semua(/^\d{4}-\d{2}-\d{2}$/)) return 'date'
  if (semua(/^(true|false)$/i)) return 'boolean'
  return 'text' // termasuk kode berawalan nol, misalnya 007
}
