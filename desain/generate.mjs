// Sumber tunggal desain: `node generate.mjs` menulis ulang semua SVG, tokens.css, dan galeri.
import { mkdirSync, writeFileSync } from 'node:fs';

const C = {
  ink: '#241A29', muted: '#665D6B', line: '#D9D6DC', canvas: '#F3F3F6', surface: '#FFFFFF',
  primary: '#5B2A5E', primaryDark: '#3A1A3D', primarySoft: '#F1E8F2',
  benar: '#1B7A4B', benarSoft: '#E1F3E8', mendekati: '#865700', mendekatiSoft: '#FDEFC8',
  salah: '#B52F2F', salahSoft: '#FBE4E2', error: '#58606B', errorSoft: '#E8EAED', accent: '#F0B43C',
  border: '#8F8794', subtle: '#E6E3E9', navActive: '#6E3A71', navText: '#D8C6DA',
};
const SANS = 'Schibsted Grotesk', MONO = 'JetBrains Mono';

/* ---------- Ikon: nama dan bentuk mengikuti Lucide (lisensi ISC); di kode pakai lucide-react ---------- */
const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const p = (...ds) => ds.map(d => `<path d="${d}"/>`).join('');
const rc = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const ring = circle(12, 12, 10);
const ICON = {
  play: p('M6 3l14 9-14 9z'),
  send: p('m22 2-7 20-4-9-9-4Z', 'M22 2 11 13'),
  check: p('M20 6 9 17l-5-5'),
  x: p('M18 6 6 18', 'm6 6 12 12'),
  'circle-check': ring + p('m9 12 2 2 4-4'),
  'circle-x': ring + p('m15 9-6 6', 'm9 9 6 6'),
  contrast: ring + p('M12 18a6 6 0 0 0 0-12v12z'),
  ban: ring + p('m4.9 4.9 14.2 14.2'),
  'triangle-alert': p('m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'),
  info: ring + p('M12 16v-4', 'M12 8h.01'),
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/>' + p('M3 5V19A9 3 0 0 0 21 19V5', 'M3 12A9 3 0 0 0 21 12'),
  table: rc(3, 3, 18, 18, 2) + p('M12 3v18', 'M3 9h18', 'M3 15h18'),
  clock: ring + p('M12 6v6l4 2'),
  calendar: rc(3, 4, 18, 18, 2) + p('M8 2v4', 'M16 2v4', 'M3 10h18'),
  history: p('M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M12 7v5l4 2'),
  users: p('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75') + circle(9, 7, 4),
  user: p('M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2') + circle(12, 7, 4),
  'layout-dashboard': rc(3, 3, 7, 9, 1) + rc(14, 3, 7, 5, 1) + rc(14, 12, 7, 9, 1) + rc(3, 16, 7, 5, 1),
  'clipboard-list': rc(8, 2, 8, 4, 1) + p('M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2', 'M12 11h4', 'M12 16h4', 'M8 11h.01', 'M8 16h.01'),
  upload: p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5', 'M12 3v12'),
  download: p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'),
  plus: p('M5 12h14', 'M12 5v14'),
  pencil: p('M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'),
  'trash-2': p('M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2', 'M10 11v6', 'M14 11v6'),
  copy: rc(8, 8, 14, 14, 2) + p('M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'),
  search: circle(11, 11, 8) + p('m21 21-4.3-4.3'),
  funnel: p('M22 3H2l8 9.46V19l4 2v-8.54z'),
  'rotate-cw': p('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', 'M21 3v5h-5'),
  'chevron-down': p('m6 9 6 6 6-6'),
  'chevron-right': p('m9 18 6-6-6-6'),
  'chevron-left': p('m15 18-6-6 6-6'),
  'log-out': p('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'),
  eye: p('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0') + circle(12, 12, 3),
  lock: rc(3, 11, 18, 11, 2) + p('M7 11V7a5 5 0 0 1 10 0v4'),
  trophy: p('M6 9H4.5a2.5 2.5 0 0 1 0-5H6', 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18', 'M4 22h16', 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22', 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22', 'M18 2H6v7a6 6 0 0 0 12 0V2Z'),
  mail: rc(2, 4, 20, 16, 2) + p('m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'),
  'user-check': p('m16 11 2 2 4-4', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2') + circle(9, 7, 4),
  school: p('M14 21v-3a2 2 0 0 0-4 0v3', 'M18 4.933V21', 'm4 6 7.106-3.79a2 2 0 0 1 1.788 0L20 6', 'm6 11-3.52 2.147a1 1 0 0 0-.48.854V19a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a1 1 0 0 0-.48-.853L18 11', 'M6 4.933V21') + circle(12, 9, 2),
  'file-search': p('M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z', 'M14 2v5a1 1 0 0 0 1 1h5', 'M13.3 16.3 15 18') + circle(11.5, 14.5, 2.5),
  archive: rc(2, 3, 20, 5, 1) + p('M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8', 'M10 12h4'),
  'archive-restore': p('M12 13v8', 'M20 8v11a2 2 0 0 1-2 2h-2', 'M4 8v11a2 2 0 0 0 2 2h2', 'm9 16 3-3 3 3') + rc(2, 3, 20, 5, 1),
  presentation: p('M2 3h20', 'M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3', 'm7 21 5-5 5 5'),
};
const STATUS = { benar: ['Benar', 'circle-check'], mendekati: ['Mendekati', 'contrast'], salah: ['Salah', 'circle-x'], error: ['Error', 'ban'] };

/* ---------- Bentuk dasar ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const G = (id, s) => `<g id="${esc(id)}">${s}</g>`;
const T = (x, y, t, { s = 14, w = 400, c = C.ink, f = SANS, a = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${f}" font-size="${s}" font-weight="${w}" fill="${c}" text-anchor="${a}" xml:space="preserve">${esc(t)}</text>`;
const M = (x, y, t, o = {}) => T(x, y, t, { s: 13, f: MONO, ...o });
const R = (x, y, w, h, f = C.surface, r = 0, s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${s ? ` stroke="${s}"` : ''}/>`;
const L = (x1, y1, x2, y2, c = C.line) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}"/>`;
const I = (n, x, y, s = 18, c = C.ink) => {
  if (!ICON[n]) throw new Error('ikon tidak ada: ' + n);
  return `<g id="ikon/${n}" transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</g>`;
};

/* ---------- Komponen ---------- */
const BTN = {
  primary: [C.primary, '#FFFFFF'], secondary: [C.surface, C.ink, C.border], danger: [C.salah, '#FFFFFF'],
  disabled: [C.subtle, C.muted], ghost: ['none', C.primary],
};
const btn = (x, y, w, label, kind = 'primary', icon) => {
  const [bg, fg, st] = BTN[kind], x0 = x + (w - label.length * 7.9 - 25) / 2;
  return G('tombol/' + label, R(x, y, w, 40, bg, 6, st) + (icon
    ? I(icon, x0, y + 11, 18, fg) + T(x0 + 25, y + 25, label, { w: 600, c: fg })
    : T(x + w / 2, y + 25, label, { w: 600, c: fg, a: 'middle' })));
};
const pil = (x, y, l, ic, c, bg) => G('status/' + l, R(x, y, l.length * 7.4 + 38, 26, bg, 4) + I(ic, x + 8, y + 5, 16, c) + T(x + 29, y + 18, l, { s: 13, w: 600, c }));
const badge = (x, y, st) => pil(x, y, ...STATUS[st], C[st], C[st + 'Soft']);
const field = (x, y, w, label, val, { icon, h = 42, ph, focus, err } = {}) => G('isian/' + label,
  T(x, y, label, { w: 600, s: 13 }) + R(x, y + 10, w, h, C.surface, 6, err ? C.salah : focus ? C.primary : C.border) +
  (focus ? `<rect x="${x - 3}" y="${y + 7}" width="${w + 6}" height="${h + 6}" rx="9" fill="none" stroke="${C.primary}" stroke-opacity="0.3" stroke-width="3"/>` : '') +
  [].concat(val).map((v, i) => T(x + 14, y + 36 + i * 22, v, { c: ph ? C.muted : C.ink })).join('') +
  (icon ? I(icon, x + w - 32, y + 22, 18, C.muted) : '') + (err ? T(x, y + h + 28, err, { s: 13, c: C.salah }) : ''));
// cols: [judul, lebar, 'r' bila rata kanan]; sel berupa teks atau {svg: (x, yTengah) => string}
const table = (x, y, cols, rows, { rh = 44, mono, hl = [], name = 'tabel' } = {}) => {
  const W = cols.reduce((a, c) => a + c[1], 0), f = mono ? MONO : SANS;
  const cell = (cx, by, v, [, w, al], o) => T(al ? cx + w - 14 : cx + 14, by, v, { f, s: mono ? 13 : 14, a: al ? 'end' : 'start', ...o });
  let o = R(x, y, W, 36, C.subtle), cx = x;
  for (const col of cols) { o += cell(cx, y + 23, col[0], col, { s: 13, w: 600 }); cx += col[1]; }
  rows.forEach((r, i) => {
    const ry = y + 36 + i * rh, g = hl[i];
    let s = R(x, ry, W, rh, g ? C[g + 'Soft'] : C.surface) + L(x, ry + rh, x + W, ry + rh);
    cx = x;
    r.forEach((v, j) => {
      s += v.svg ? v.svg(cx + 14, ry + rh / 2) : cell(cx, ry + rh / 2 + 5, v, cols[j], { w: j === 0 && !mono ? 600 : 400, c: g ? C[g] : C.ink });
      cx += cols[j][1];
    });
    o += G('baris ' + (i + 1), s);
  });
  return G(name, o + `<rect x="${x}" y="${y}" width="${W}" height="${36 + rows.length * rh}" fill="none" stroke="${C.line}"/>`);
};
const B = st => ({ svg: (x, y) => badge(x, y - 13, st) });
const A = (...acts) => ({ svg: (x, y) => acts.map((a, i) => I(a, x + i * 34, y - 9, 18, C.primary)).join('') });
// Elemen khas: lebar segmen = bobot 20/10/70, isi segmen = nilai komponen.
const ruler = (x, y, w, vals, st) => {
  const u = (w - 8) / 100;
  let cx = x, o = '';
  [['Kolom', 20], ['Baris', 10], ['Isi', 70]].forEach(([n, wt], i) => {
    const v = vals[i], got = String(Math.round(wt * v * 10) / 10).replace('.', ',');
    o += R(cx, y, wt * u, 14, C.subtle, 2) + (v ? R(cx, y, wt * u * v, 14, C[st], 2) : '') +
      T(cx, y + 34, n, { s: 13, w: 600 }) + T(cx, y + 52, `${got}/${wt}`, { s: 13, c: C.muted });
    cx += wt * u + 4;
  });
  return G('penggaris skor', o);
};
const logo = (x, y, s = 32, bg = C.primary) => G('logo', `<g transform="translate(${x} ${y}) scale(${s / 32})">` + R(0, 0, 32, 32, bg, 6) +
  R(6, 6, 9, 5, '#FFFFFF', 1) + R(17, 6, 9, 5, '#FFFFFF', 1) + R(6, 13.5, 9, 5, '#FFFFFF', 1) + R(6, 21, 5, 5, '#FFFFFF', 1) +
  `<path d="M14 21.5l3.500 3.500 8.500-10" fill="none" stroke="${C.accent}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>`);
const KW = /\b(SELECT|FROM|LEFT JOIN|JOIN|ON|GROUP BY|AS|SUM|COALESCE)\b/g;
const sql = (x, y, lines) => lines.map((l, i) => M(x - 18, y + i * 24, i + 1, { c: C.muted, a: 'end' }) +
  `<text x="${x}" y="${y + i * 24}" font-family="${MONO}" font-size="14" fill="${C.ink}" xml:space="preserve">${esc(l).replace(KW, `<tspan fill="${C.primary}" font-weight="700">$1</tspan>`)}</text>`).join('');
const opt = (x, y, on, label) => G('pilihan/' + label, R(x, y, 20, 20, on ? C.primary : C.surface, 4, on ? C.primary : C.border) + (on ? I('check', x + 3, y + 3, 14, '#FFFFFF') : '') + T(x + 30, y + 15, label));
const svg = (w, h, name, body, bg = C.canvas) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${G(name, (bg ? R(0, 0, w, h, bg) : '') + body)}</svg>\n`;
const title = (x, y, t, sub) => T(x, y, t, { s: 28, w: 700 }) + (sub ? T(x, y + 27, sub, { s: 15, c: C.muted }) : '');
const panel = (x, y, w, h) => R(x, y, w, h, C.surface, 8, C.line);

const topbar = (crumb, right = '') => G('bilah atas', R(0, 0, 1440, 60) + L(0, 60, 1440, 60) + logo(24, 14) + T(68, 36, 'Q-Checker', { s: 16, w: 700 }) +
  (crumb ? L(168, 18, 168, 42) + T(188, 36, crumb, { c: C.muted }) : '') + right + I('user', 1268, 21, 18, C.muted) + T(1294, 36, 'Rani Putri') + I('log-out', 1392, 21, 18, C.muted));
const menuSamping = (active, items, nama) => G('menu samping', R(0, 0, 224, 900, C.primaryDark) + logo(20, 20) + T(62, 42, 'Q-Checker', { w: 700, s: 15, c: '#FFFFFF' }) +
  items.map(([l, ic], i) => {
    const y = 88 + i * 46, on = l === active, c = on ? '#FFFFFF' : C.navText;
    return G('menu/' + l, (on ? R(12, y, 200, 40, C.navActive, 6) : '') + I(ic, 24, y + 11, 18, c) + T(54, y + 25, l, { w: on ? 700 : 500, c }));
  }).join('') + I('user', 24, 850, 18, C.navText) + T(54, 864, nama, { c: '#FFFFFF' }) + I('log-out', 182, 850, 18, C.navText));
const side = active => menuSamping(active, [['Beranda', 'layout-dashboard'], ['Kelas', 'users'], ['Tugas', 'clipboard-list'], ['Dataset', 'database'], ['Rekap nilai', 'table']], 'Dr. Hendra');
const sideAdmin = active => menuSamping(active, [['Beranda', 'layout-dashboard'], ['Persetujuan dosen', 'user-check'], ['Kelola dosen', 'presentation'], ['Kelas & mahasiswa', 'school'], ['Audit soal', 'file-search']], 'Gabriel Siregar');

/* ---------- Data contoh (fiktif) ---------- */
const KUNCI = [['Ani', '120000'], ['Budi', '75000'], ['Citra', '210000'], ['Dewi', '0'], ['Eko', '54000']];
const JAWAB = KUNCI.filter(r => r[0] !== 'Dewi');
const QUERY = ['SELECT p.nama, SUM(o.total) AS total', 'FROM pelanggan p', 'JOIN pesanan o ON o.pelanggan_id = p.id', 'GROUP BY p.nama;'];
const KUNCISQL = ['SELECT p.nama, COALESCE(SUM(o.total), 0) AS total', 'FROM pelanggan p', 'LEFT JOIN pesanan o ON o.pelanggan_id = p.id', 'GROUP BY p.nama;'];
const PELANGGAN = [['1', 'Ani', 'Bekasi'], ['2', 'Budi', 'Jakarta'], ['3', 'Citra', 'Depok'], ['4', 'Dewi', 'Bekasi'], ['5', 'Eko', 'Bogor']];
const PESANAN = [['101', '1', '70000'], ['102', '1', '50000'], ['103', '2', '75000'], ['104', '3', '210000'], ['105', '5', '54000']];
const SKOR84 = [1, .8, .8];

/* ---------- Halaman ---------- */
// Tiga mahasiswa, tiga cara menulis query; semuanya benar.
const bentuk = (d, fill = 'none') => `<path d="${d}" fill="${fill}" stroke="${C.primary}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const wajah = (rx, ry) => `<ellipse cx="80" cy="82" rx="${rx}" ry="${ry}" fill="#FFFFFF" stroke="${C.primary}" stroke-width="2.5"/><circle cx="69" cy="82" r="2.5" fill="${C.primary}"/><circle cx="91" cy="82" r="2.5" fill="${C.primary}"/>` + bentuk('M72 98C76 103 84 103 88 98') + bentuk('M80 87L78 92H82');
const badan = fill => bentuk('M8 190C8 156 34 148 64 140H96C126 148 152 156 152 190Z', fill);
const leher = bentuk('M67 112V142C72 152 88 152 93 142V112', '#FFFFFF');
const ORANG = [
  ['JOIN', badan(C.navText) + leher + bentuk('M67 138L58 148L72 166L80 152L88 166L102 148L93 138', '#FFFFFF') + wajah(32, 38) + bentuk('M47 80C38 44 56 30 82 31C110 30 122 48 113 80C110 66 104 60 94 60C76 62 60 56 47 80Z', C.primary)],
  ['WITH', badan('#FFFFFF') + bentuk('M80 24C46 24 36 52 38 86C40 116 32 134 22 152C44 172 116 172 138 152C128 134 120 116 122 86C124 52 114 24 80 24Z', C.navText) + wajah(28, 34) + bentuk('M56 116C70 136 96 142 116 134')],
  ['IN', bentuk('M80 26C44 26 38 58 40 92C41 120 38 138 30 152H130C122 138 119 120 120 92C122 58 116 26 80 26Z', C.primary) + badan(C.surface) + leher + bentuk('M64 141C66 164 94 164 96 141') + wajah(31, 38) + bentuk('M49 76C50 52 66 44 84 46C100 46 110 56 111 76C100 72 92 64 88 56C80 68 64 74 49 76Z', C.primary) +
    `<g fill="none" stroke="${C.primary}" stroke-width="2.5"><circle cx="69" cy="82" r="9"/><circle cx="91" cy="82" r="9"/></g>` + bentuk('M78 81H82')],
];
const login = svg(1440, 900, 'Masuk', R(0, 0, 620, 900) + logo(64, 56, 40) + T(118, 83, 'Q-Checker', { s: 20, w: 700 }) +
  G('form masuk', panel(90, 240, 440, 412) + title(114, 296, 'Masuk ke Q-Checker', 'Gunakan akun yang didaftarkan dosen Anda.') +
    field(114, 370, 392, 'Email', 'nama@email.com', { icon: 'mail', ph: true }) + field(114, 456, 392, 'Password', 'Password Anda', { icon: 'eye', ph: true }) +
    opt(114, 530, false, 'Ingat saya') + T(506, 545, 'Lupa password?', { a: 'end', w: 600, c: C.primary }) + btn(114, 580, 392, 'Masuk')) +
  R(620, 0, 820, 900, C.primarySoft) +
  '<g id="pesan" transform="translate(0 42)">' + G('ilustrasi', ORANG.map(([kata, orang], i) => { const x = 760 + i * 190; return G('mahasiswa ' + (i + 1), bentuk(`M${x + 26} 190H${x + 134}A8 8 0 0 1 ${x + 142} 198V230A8 8 0 0 1 ${x + 134} 238H${x + 90}L${x + 80} 250L${x + 70} 238H${x + 26}A8 8 0 0 1 ${x + 18} 230V198A8 8 0 0 1 ${x + 26} 190Z`, '#FFFFFF') +
    M(x + 34, 219, kata, { s: 16, w: 700, c: C.primary }) + I('circle-check', x + 108, 204, 20, C.benar) + `<g transform="translate(${x} 252)">${orang}</g>`); }).join('')) +
  T(760, 530, 'Banyak cara menulis query.', { s: 40, w: 700 }) + T(760, 580, 'Yang dinilai hasilnya.', { s: 40, w: 700 }) +
  T(760, 626, 'Kerjakan soal tiap minggu, lalu lihat posisi Anda di scoreboard.', { s: 15 }) + '</g>');

// Pendaftaran memakai ilustrasi dan tata letak halaman masuk.
const daftar = (dosen) => {
  const labels = dosen
    ? [['Nama lengkap', 'Nama Anda', 'user'], ['Email', 'nama@email.com', 'mail'], ['Password', 'Minimal 8 karakter', 'eye'], ['Ulangi password', 'Ulangi password', 'lock']]
    : [['Nama lengkap', 'Nama Anda', 'user'], ['NIM', 'Nomor induk mahasiswa', 'users'], ['Email', 'nama@email.com', 'mail'], ['Password', 'Minimal 8 karakter', 'eye'], ['Ulangi password', 'Ulangi password', 'lock']];
  const y = dosen ? 155 : 120;
  const fields = labels.map(([label, ph, icon], i) => field(114, y + 108 + i * 76, 392, label, ph, { icon, ph: true })).join('');
  const end = y + 108 + labels.length * 76;
  const form = panel(90, y, 440, end - y + 100) +
    title(114, y + 48, dosen ? 'Daftar dosen' : 'Daftar mahasiswa', dosen ? 'Buat akun dan ajukan akses dosen.' : 'Buat akun untuk mengerjakan latihan SQL.') +
    fields + (dosen ? T(114, end + 9, 'Akses dosen memerlukan persetujuan administrator.', { s: 13, c: C.muted }) : '') +
    btn(114, end + 18, 392, 'Daftar') + T(310, end + 82, 'Sudah punya akun? Masuk', { a: 'middle', c: C.primary, w: 600 });
  const right = login.slice(login.indexOf(R(620, 0, 820, 900, C.primarySoft)), login.lastIndexOf('</g></svg>'));
  return svg(1440, 900, dosen ? 'Daftar dosen' : 'Daftar mahasiswa',
    R(0, 0, 620, 900) + logo(64, 56, 40) + T(118, 83, 'Q-Checker', { s: 20, w: 700 }) + form + right);

};

const pilihWeek = (x, y, buka) => G('pilih week', R(x, y, 240, 40, C.surface, 6, buka ? C.primary : C.border) + T(x + 14, y + 25, 'Week 1', { s: 16, w: 700 }) +
  (buka ? `<g transform="rotate(180 ${x + 217} ${y + 20})">${I('chevron-down', x + 208, y + 11, 18, C.primary)}</g>` + R(x, y + 44, 240, 128, C.surface, 6, C.border) +
    [1, 2, 3].map(n => G('Week ' + n, (n === 1 ? R(x + 4, y + 48, 232, 40, C.primarySoft, 4) + I('check', x + 208, y + 59, 18, C.primary) : '') + T(x + 14, y + 33 + n * 40, 'Week ' + n, n === 1 ? { w: 600, c: C.primary } : {}))).join('')
    : I('chevron-down', x + 208, y + 11, 18, C.muted) + I('clock', x, y + 51, 18, C.salah) + T(x + 26, y + 65, 'Sisa waktu 2 jam 14 menit', { w: 600, c: C.salah })));
// Pilihan week digambar terakhir supaya daftarnya menutupi tabel.
const dashMhs = buka => svg(1440, 900, buka ? 'Dashboard mahasiswa, week terbuka' : 'Dashboard mahasiswa', topbar() + btn(416, 100, 140, 'Scoreboard', 'secondary', 'trophy') +
  G('nilai mahasiswa', R(160, 204, 1120, 128) + R(160, 204, 1120, 56, C.subtle) + T(184, 237, 'Mahasiswa', { w: 600 }) + T(184, 303, 'Rani Putri - 202400003', { s: 20, w: 700 }) +
    [['Soal A', '50'], ['Soal B', '0'], ['Soal C', '0']].map(([t, n], i) => { const x = 620 + i * 220; return G(t, L(x, 204, x, 332) + T(x + 99, 237, t, { a: 'middle', w: 600, c: C.primary }) + I('chevron-right', x + 124, 223, 18, C.primary) + T(x + 110, 306, n, { a: 'middle', s: 28, w: 700 })); }).join('') +
    `<rect x="160" y="204" width="1120" height="128" fill="none" stroke="${C.line}"/>`) +
  T(160, 382, 'Hasil percobaan', { s: 18, w: 700 }) +
  table(160, 400, [['Soal', 260], ['Percobaan', 200], ['Waktu kirim', 300], ['Status', 240], ['Nilai', 120, 'r']], [
    ['Soal A', '2 dari 3', '11 Jan 2027, 20.10', B('mendekati'), '50'], ['Soal A', '1 dari 3', '11 Jan 2027, 20.02', B('error'), '0']], { rh: 52, name: 'hasil percobaan' }) +
  pilihWeek(160, 100, buka));

const belum = { svg: (x, y) => T(x + 102, y + 5, 'Belum', { a: 'end', c: C.muted }) };
const scoreboard = svg(1440, 900, 'Scoreboard', topbar() + title(160, 130, 'Scoreboard', 'Basis Data, kelas A') + btn(1056, 108, 224, 'Kembali ke dashboard', 'secondary', 'chevron-left') +
  table(160, 288, [['Peringkat', 120], ['Mahasiswa', 320], ['Soal A', 130, 'r'], ['Soal B', 130, 'r'], ['Soal C', 130, 'r'], ['Dikerjakan', 170, 'r'], ['Nilai', 120, 'r']], [
    ['1', 'Bagas Pratama', '100', '100', '93,3', '3 dari 3', '98'], ['2', 'Sinta Lestari', '100', '84', '100', '3 dari 3', '93,6'],
    ['3', 'Maya Anggraini', '0', '84', '52', '3 dari 3', '49,2'], ['4', 'Yoga Saputra', '100', '44', '0', '3 dari 3', '47,6'],
    ['5', 'Rani Putri (Anda)', '50', belum, belum, '1 dari 3', '15']], { rh: 52, hl: [, , , , 'primary'], name: 'tabel scoreboard' }) +
  T(160, 616, 'Nilai diambil dari percobaan terbaik, dengan bobot soal 30, 40, dan 30 poin. Query mahasiswa lain tidak ditampilkan.', { c: C.muted }) + pilihWeek(160, 184));

const rangkaSoal = kanan =>
  topbar('Week 1, soal B', kanan) +
  G('panel soal', R(0, 61, 432, 839) + L(432, 61, 432, 900) + G('kembali ke dashboard', I('chevron-left', 20, 89, 18, C.primary) + T(44, 103, 'Kembali ke dashboard', { w: 600, c: C.primary })) + T(408, 103, '40 poin', { a: 'end', c: C.muted }) +
    T(24, 156, 'Total belanja tiap pelanggan', { s: 20, w: 700 }) +
    ['Tampilkan nama semua pelanggan beserta total', 'belanjanya. Pelanggan yang belum pernah memesan', 'tetap ditampilkan dengan total 0.'].map((l, i) => T(24, 188 + i * 24, l, { s: 15 })).join('') + T(24, 270, 'Beri nama kolom: nama, total.', { s: 15 })) +
  G('skema tabel', L(0, 296, 432, 296) + I('database', 24, 316, 18, C.primary) + T(50, 330, 'Tabel yang tersedia', { s: 16, w: 700 }) +
    M(24, 366, 'pelanggan', { w: 700 }) + table(24, 378, [['id int', 90], ['nama text', 150], ['kota text', 144]], PELANGGAN.slice(0, 3), { mono: true, rh: 30, name: 'pelanggan' }) +
    M(24, 540, 'pesanan', { w: 700 }) + table(24, 552, [['id int', 90], ['pelanggan_id int', 162], ['total int', 132]], PESANAN.slice(0, 3), { mono: true, rh: 30, name: 'pesanan' }) +
    T(24, 704, 'Menampilkan 3 baris pertama tiap tabel.', { s: 13, c: C.muted })) +
  G('editor SQL', R(433, 61, 1007, 279) + R(433, 61, 48, 279, C.subtle) + sql(489, 96, QUERY));
const bilah = isi => G('bilah aksi', R(433, 340, 1007, 64) + L(433, 340, 1440, 340) + L(433, 404, 1440, 404) + isi);
const soal = svg(1440, 900, 'Soal', rangkaSoal(I('clock', 1030, 21, 18, C.salah) + T(1056, 36, 'Sisa waktu 2 jam 14 menit', { c: C.salah, w: 600 })) +
  bilah(T(457, 377, 'Draf tersimpan', { c: C.muted }) +
    T(1100, 377, 'Sisa 2 dari 3 percobaan', { a: 'end' }) + btn(1120, 352, 142, 'Jalankan', 'secondary', 'play') + btn(1274, 352, 142, 'Kirim', 'primary', 'send')) +
  G('hasil query', T(457, 440, 'Hasil query', { s: 16, w: 700 }) + I('history', 1262, 424, 18, C.primary) + T(1416, 438, 'Riwayat percobaan', { a: 'end', w: 600, c: C.primary }) +
    T(457, 470, '4 baris, selesai dalam 118 ms. Uji coba ini tidak dinilai.', { c: C.muted }) + table(457, 488, [['nama', 240], ['total', 180, 'r']], JAWAB, { mono: true, rh: 38 })));

const soalDinilai = svg(1440, 900, 'Soal, sudah dinilai', rangkaSoal(I('lock', 1082, 21, 18, C.muted) + T(1108, 36, 'Tugas sudah ditutup', { c: C.muted })) +
  bilah(T(457, 377, 'Jawaban Anda', { w: 600 }) + T(576, 377, 'Percobaan 2 dari 3, dikirim 11 Jan 2027, 20.32', { c: C.muted }) + I('history', 1262, 363, 18, C.primary) + T(1416, 377, 'Riwayat percobaan', { a: 'end', w: 600, c: C.primary })) +
  G('nilai dan catatan dosen', panel(457, 428, 959, 156) + T(481, 462, 'Nilai', { s: 16, w: 700 }) + T(481, 520, '90', { s: 44, w: 700 }) + T(540, 520, 'dari 100', { c: C.muted }) + badge(616, 502, 'mendekati') + T(481, 556, 'Skor sistem 84, diubah oleh dosen', { s: 13, c: C.muted }) +
    L(752, 428, 752, 584) + T(776, 462, 'Catatan dosen', { s: 16, w: 700 }) + T(776, 496, 'Logika sudah benar, hanya kurang LEFT JOIN.', { s: 15 }) + T(776, 556, 'Dr. Hendra, 12 Jan 2027, 09.15', { s: 13, c: C.muted })) +
  G('hasil query', T(457, 624, 'Hasil query Anda', { s: 16, w: 700 }) + T(877, 624, '4 baris', { a: 'end', c: C.muted }) + table(457, 640, [['nama', 240], ['total', 180, 'r']], JAWAB, { mono: true, rh: 38 })));

const Q = t => ({ svg: (x, y) => M(x, y + 5, t) });
const riwayat = svg(1440, 900, 'Riwayat percobaan', topbar('Week 1: JOIN dan agregasi') + title(160, 130, 'Riwayat percobaan', 'Soal B: Total belanja tiap pelanggan') + btn(1090, 108, 190, 'Kembali ke soal', 'secondary', 'chevron-left') +
  table(160, 196, [['Percobaan', 130], ['Waktu kirim', 200], ['Status', 170], ['Skor', 90, 'r'], ['Query', 530]], [
    ['3', '11 Jan 2027, 20.41', B('benar'), '100', Q('SELECT p.nama, COALESCE(SUM(o.total), 0) AS total â€¦')],
    ['2', '11 Jan 2027, 20.32', B('mendekati'), '84', Q('SELECT p.nama, SUM(o.total) AS total â€¦')],
    ['1', '11 Jan 2027, 20.25', B('error'), '0', Q('SELEC nama, total FROM pelanggan;')]], { rh: 56 }) +
  G('detail percobaan', panel(160, 428, 1120, 340) + T(188, 466, 'Percobaan 2', { s: 18, w: 700 }) + badge(316, 447, 'mendekati') + ruler(188, 496, 1064, SKOR84, 'mendekati') + T(188, 586, 'Hasil Anda 4 baris, diharapkan 5 baris.', { w: 600 }) + R(188, 606, 1064, 138, C.canvas, 6) + sql(240, 640, QUERY)));

const dashDosen = svg(1440, 900, 'Dashboard dosen', side('Beranda') + title(264, 70, 'Beranda') + btn(1230, 40, 170, 'Kelola tugas', 'primary', 'clipboard-list') +
  T(264, 130, 'Kelas Anda', { s: 18, w: 700 }) + table(264, 146, [['Kelas', 440], ['Mahasiswa', 160, 'r'], ['Tugas terbuka', 200, 'r'], ['Batas terdekat', 336, 'r']], [['Basis Data, kelas A', '42', '1', 'Hari ini, 23.59'], ['Basis Data, kelas B', '38', '1', '15 Jan 2027, 23.59']], { rh: 52 }) +
  T(264, 336, 'Kiriman terbaru', { s: 18, w: 700 }) + T(1400, 336, 'Buka rekap nilai', { a: 'end', w: 600, c: C.primary }) +
  table(264, 352, [['Mahasiswa', 240], ['Tugas dan soal', 400], ['Status', 180], ['Skor', 100, 'r'], ['Waktu kirim', 216, 'r']], [
    ['Rani Putri', 'Week 1, soal B', B('mendekati'), '84', '20.32'], ['Bagas Pratama', 'Week 1, soal B', B('benar'), '100', '20.30'],
    ['Sinta Lestari', 'Week 1, soal A', B('benar'), '100', '20.28'], ['Yoga Saputra', 'Week 1, soal B', B('salah'), '44', '20.27'],
    ['Maya Anggraini', 'Week 1, soal A', B('error'), '0', '20.21']], { rh: 52 }));

const MHS = ['Bagas Pratama', 'Maya Anggraini', 'Rani Putri', 'Sinta Lestari', 'Yoga Saputra'];
const kelas = svg(1440, 900, 'Kelas dan anggota', side('Kelas') + title(264, 70, 'Basis Data, kelas A', '42 mahasiswa') + btn(1010, 40, 170, 'Unggah CSV', 'secondary', 'upload') + btn(1192, 40, 208, 'Tambah mahasiswa', 'primary', 'plus') +
  field(264, 140, 400, 'Cari mahasiswa', 'Nama atau NIM', { icon: 'search', ph: true }) +
  table(264, 218, [['Nama', 340], ['NIM', 220], ['Email', 396], ['Tindakan', 180]], MHS.map((n, i) => [n, '20240000' + (i + 1), n.toLowerCase().replace(' ', '.') + '@contoh.ac.id', A('pencil', 'trash-2')]), { rh: 52 }) +
  T(264, 546, 'Menampilkan 5 dari 42 mahasiswa. Format CSV: nim, nama, email.', { c: C.muted }));

const BOBOT = [30, 40, 30];
const kembali = t => G('kembali', I('chevron-left', 260, 18, 18, C.primary) + T(282, 32, t, { w: 600, c: C.primary }));
const kelola = { svg: (x, y) => T(x, y + 5, 'Kelola tugas', { w: 600, c: C.primary }) + I('chevron-right', x + 92, y - 9, 18, C.primary) };
const tugasKelas = svg(1440, 900, 'Tugas, pilih kelas', side('Tugas') + title(264, 70, 'Tugas', 'Pilih kelas untuk menambah dan mengatur tugasnya. Tugas tiap kelas terpisah.') +
  table(264, 130, [['Kelas', 336], ['Mahasiswa', 130, 'r'], ['Tugas terbuka', 150, 'r'], ['Draf', 100, 'r'], ['Batas terdekat', 240, 'r'], ['Tindakan', 180]], [
    ['Basis Data, kelas A', '42', '1', '2', 'Hari ini, 23.59', kelola], ['Basis Data, kelas B', '38', '1', '0', '15 Jan 2027, 23.59', kelola]], { rh: 60 }));
const buka = { svg: (x, y) => pil(x, y - 13, 'Terbuka', 'eye', C.primary, C.primarySoft) }, draf = { svg: (x, y) => pil(x, y - 13, 'Draf', 'pencil', C.error, C.errorSoft) };
const KOLOM = [['Tugas', 400], ['Soal', 90, 'r'], ['Status', 170], ['Dibuka', 180], ['Ditutup', 180], ['Tindakan', 116]];
const tugasDaftar = svg(1440, 900, 'Tugas satu kelas', side('Tugas') + kembali('Semua kelas') + title(264, 78, 'Basis Data, kelas A', '42 mahasiswa') + btn(1220, 40, 180, 'Tambah tugas', 'primary', 'plus') +
  T(264, 156, 'Sudah dipublikasikan', { s: 18, w: 700 }) + table(264, 172, KOLOM, [['Week 1: JOIN dan agregasi', '3', buka, '4 Jan, 08.00', 'Hari ini, 23.59', A('pencil', 'trash-2')]], { rh: 56, name: 'tugas terpublikasi' }) +
  T(264, 314, 'Draf', { s: 18, w: 700 }) + T(312, 314, 'Belum terlihat oleh mahasiswa', { c: C.muted }) + table(264, 330, KOLOM, [
    ['Week 2: Subquery dan CTE', '3', draf, '12 Jan, 08.00', '18 Jan, 23.59', A('pencil', 'trash-2')], ['Week 3: Window function', '0', draf, 'Belum diatur', 'Belum diatur', A('pencil', 'trash-2')]], { rh: 56, name: 'tugas draf' }));
const tugas = svg(1440, 900, 'Form tugas', side('Tugas') + kembali('Basis Data, kelas A') + title(264, 78, 'Week 2: Subquery dan CTE', 'Draf untuk kelas A, belum terlihat oleh mahasiswa') + btn(1068, 40, 148, 'Simpan draf', 'secondary') + btn(1228, 40, 172, 'Publikasikan', 'primary', 'send') +
  G('pengaturan tugas', panel(264, 124, 440, 736) + field(288, 160, 392, 'Judul', 'Week 2: Subquery dan CTE') + field(288, 240, 392, 'Deskripsi', ['Tulis query bertingkat untuk data pelanggan', 'dan pesanan.'], { h: 70 }) +
    field(288, 348, 188, 'Dibuka', '12 Jan, 08.00', { icon: 'calendar' }) + field(492, 348, 188, 'Ditutup', '18 Jan, 23.59', { icon: 'calendar' }) + field(288, 428, 392, 'Maksimum percobaan per soal', '3') +
    T(288, 510, 'Umpan balik untuk mahasiswa', { s: 13, w: 600 }) +
    [['Status dan skor', 'Cocok untuk ujian'], ['Tambah jenis kesalahan', 'Misalnya: jumlah baris tidak sesuai'], ['Tambah detail kesalahan', 'Misalnya: 4 baris, diharapkan 5'], ['Tambah contoh baris', 'Paling banyak 5 baris, cocok untuk latihan']].map(([a, b], i) => {
      const y = 522 + i * 80, on = i === 3;
      return G('tingkat ' + i, R(288, y, 392, 70, on ? C.primarySoft : C.surface, 6, on ? C.primary : C.line) + `<circle cx="312" cy="${y + 35}" r="8" fill="#FFFFFF" stroke="${on ? C.primary : C.border}" stroke-width="2"/>` + (on ? `<circle cx="312" cy="${y + 35}" r="4" fill="${C.primary}"/>` : '') + T(334, y + 30, a, { w: 600 }) + T(334, y + 51, b, { s: 13, c: C.muted }));
    }).join('')) +
  T(736, 148, 'Soal', { s: 18, w: 700 }) + T(1400, 148, 'Total 100 poin', { a: 'end', c: C.muted }) +
  table(736, 166, [['Kode', 54], ['Soal', 330], ['Poin', 80, 'r'], ['Tindakan', 200]], ['Pesanan di atas rata-rata', 'Pelanggan tanpa pesanan', 'Kota dengan belanja tertinggi'].map((t, i) => ['ABC'[i], t, String(BOBOT[i]), A('pencil', 'copy', 'trash-2')]), { rh: 52 }) +
  btn(736, 378, 170, 'Tambah soal', 'secondary', 'plus'));

const editor = svg(1440, 900, 'Editor soal', side('Tugas') + title(264, 70, 'Soal B', 'Week 1: JOIN dan agregasi') + btn(1120, 40, 120, 'Batal', 'secondary') + btn(1252, 40, 148, 'Simpan soal') +
  G('isi soal', field(264, 140, 552, 'Teks soal', ['Tampilkan nama semua pelanggan beserta total belanjanya.', 'Pelanggan yang belum pernah memesan tetap ditampilkan', 'dengan total 0.'], { h: 92 }) + field(264, 272, 400, 'Dataset', 'Toko sederhana', { icon: 'chevron-down' }) + field(680, 272, 136, 'Poin', '40') +
    T(264, 356, 'Query referensi', { s: 13, w: 600 }) + R(264, 366, 552, 136, C.surface, 6, C.border) + sql(316, 400, KUNCISQL) + btn(264, 516, 150, 'Uji kunci', 'primary', 'play') + btn(426, 516, 230, 'Unggah CSV output', 'secondary', 'upload')) +
  G('pengaturan pembanding', T(264, 604, 'Cara membandingkan hasil', { s: 18, w: 700 }) + field(264, 640, 264, 'Cocokkan kolom menurut', 'Nama kolom', { icon: 'chevron-down' }) + field(544, 640, 128, 'Toleransi angka', '0,001') + field(688, 640, 128, 'Batas Mendekati', '50') +
    opt(264, 718, true, 'Abaikan urutan kolom') + opt(544, 718, false, 'Urutan baris harus sama') + opt(264, 754, true, 'Bedakan huruf besar dan kecil') + opt(544, 754, true, 'Abaikan spasi di awal dan akhir')) +
  G('pratinjau kunci', panel(848, 130, 552, 400) + T(872, 168, 'Pratinjau output kunci', { s: 18, w: 700 }) + I('circle-check', 872, 188, 18, C.benar) + T(898, 202, 'Query berjalan: 5 baris, 2 kolom', { c: C.benar, w: 600 }) + table(872, 224, [['nama', 290], ['total', 214, 'r']], KUNCI, { mono: true, rh: 38 }) +
    T(872, 482, 'Periksa hasil ini sebelum menyimpan. Jawaban mahasiswa', { c: C.muted }) + T(872, 504, 'akan dibandingkan dengan tabel di atas.', { c: C.muted })));

const dataset = svg(1440, 900, 'Dataset', side('Dataset') + title(264, 70, 'Dataset') + btn(1204, 40, 196, 'Unggah skrip SQL', 'primary', 'upload') +
  G('daftar dataset', [['Toko sederhana', '2 tabel, dipakai 3 soal'], ['Perpustakaan', '4 tabel, dipakai 4 soal'], ['Akademik', '5 tabel, belum dipakai']].map(([a, b], i) => G(a, R(264, 112 + i * 76, 300, 68, i ? C.surface : C.primarySoft, 6, i ? C.line : C.primary) + T(284, 141 + i * 76, a, { w: 600 }) + T(284, 163 + i * 76, b, { s: 13, c: C.muted }))).join('')) +
  G('detail dataset', panel(588, 112, 812, 660) + T(612, 152, 'Toko sederhana', { s: 20, w: 700 }) + I('circle-check', 612, 170, 18, C.benar) + T(638, 184, 'Skrip berhasil dimuat', { c: C.benar, w: 600 }) +
    M(612, 232, 'pelanggan', { s: 15, w: 700 }) + T(1376, 232, '5 baris', { a: 'end', c: C.muted }) + table(612, 246, [['id int', 180], ['nama text', 300], ['kota text', 284]], PELANGGAN, { mono: true, rh: 36 }) +
    M(612, 506, 'pesanan', { s: 15, w: 700 }) + T(1376, 506, '5 baris', { a: 'end', c: C.muted }) + table(612, 520, [['id int', 180], ['pelanggan_id int', 300], ['total int', 284, 'r']], PESANAN, { mono: true, rh: 36 })));

const E = null; // Error, dihitung 0
const NILAI = [[100, 100, 93.3], [E, 84, 52], [100, 100, 84], [100, 84, 100], [100, 44, E]];
const stOf = v => v === E ? 'error' : v === 100 ? 'benar' : v >= 50 ? 'mendekati' : 'salah';
const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
const sel = v => ({ svg: (x, y) => { const st = stOf(v); return I(STATUS[st][1], x, y - 8, 16, C[st]) + T(x + 24, y - 2, fmt(v ?? 0), { w: 700 }) + T(x + 24, y + 16, STATUS[st][0], { s: 13, c: C[st] }); } });
const akhir = a => a.reduce((s, v, i) => s + (v ?? 0) * BOBOT[i], 0) / 100;
const rekap = svg(1440, 900, 'Rekap nilai', side('Rekap nilai') + title(264, 70, 'Rekap nilai', 'Basis Data, kelas A') + btn(1236, 40, 164, 'Ekspor CSV', 'secondary', 'download') +
  field(264, 140, 380, 'Tugas', 'Week 1: JOIN dan agregasi', { icon: 'chevron-down' }) + field(660, 140, 220, 'Status', 'Semua status', { icon: 'chevron-down' }) + field(896, 140, 300, 'Cari mahasiswa', 'Nama atau NIM', { icon: 'search', ph: true }) +
  table(264, 218, [['Mahasiswa', 236], ...['A', 'B', 'C'].map(n => ['Soal ' + n, 260]), ['Nilai', 120, 'r']], NILAI.map((v, i) => [MHS[i], ...v.map(sel), fmt(akhir(v))]), { rh: 60 }) +
  T(264, 586, 'Menampilkan 5 dari 42 mahasiswa. Pilih sebuah skor untuk membuka detail kirimannya.', { c: C.muted }));

const detail = svg(1440, 900, 'Detail kiriman', side('Rekap nilai') + title(264, 70, 'Rani Putri, soal B', 'Percobaan 2 dari 3, dikirim 11 Jan 2027 pukul 20.32') + btn(1190, 40, 210, 'Kembali ke rekap', 'secondary', 'chevron-left') +
  panel(264, 124, 1136, 116) + badge(288, 142, 'mendekati') + T(288, 218, '84', { s: 40, w: 700 }) + T(344, 218, 'dari 100', { c: C.muted }) + ruler(460, 156, 916, SKOR84, 'mendekati') +
  T(264, 278, 'Query mahasiswa', { s: 16, w: 700 }) + panel(264, 292, 720, 130) + sql(316, 326, QUERY) +
  T(264, 460, 'Hasil mahasiswa', { s: 16, w: 700 }) + table(264, 476, [['nama', 190], ['total', 160, 'r']], JAWAB, { mono: true, rh: 38, name: 'hasil' }) +
  T(634, 460, 'Output yang diharapkan', { s: 16, w: 700 }) + table(634, 476, [['nama', 190], ['total', 160, 'r']], KUNCI, { mono: true, rh: 38, hl: [, , , 'mendekati'], name: 'kunci' }) +
  I('triangle-alert', 264, 738, 18, C.mendekati) + T(290, 752, 'Hasil 4 baris, diharapkan 5 baris. Baris Dewi tidak ada.') +
  G('ubah nilai', panel(1016, 264, 384, 388) + T(1040, 304, 'Ubah nilai', { s: 18, w: 700 }) + T(1040, 332, 'Skor sistem (84) tetap tersimpan.', { c: C.muted }) + field(1040, 374, 336, 'Nilai baru', '90') + field(1040, 458, 336, 'Catatan', ['Logika sudah benar, hanya kurang', 'LEFT JOIN.'], { h: 92 }) + btn(1040, 588, 336, 'Simpan nilai')));

/* ---------- Halaman superadmin ---------- */
const labelPeran = (x, y) => T(x, y, 'ADMINISTRATOR', { s: 12, w: 700, c: C.primary });
const titleAdmin = (x, y, t, sub) => labelPeran(x, y - 28) + T(x, y, t, { s: 28, w: 700 }) + (sub ? T(x, y + 27, sub, { s: 15, c: C.muted }) : '');
const duaBaris = (a, b) => ({ svg: (x, y) => T(x, y - 2, a, { w: 600 }) + T(x, y + 15, b, { s: 13, c: C.muted }) });
const aksiLink = (label) => ({ svg: (x, y) => T(x, y + 5, label, { w: 600, c: C.primary }) + I('chevron-right', x + label.length * 7.4 + 4, y - 9, 18, C.primary) });
const badgeEmail = (on) => ({ svg: (x, y) => pil(x, y - 13, on ? 'Terkonfirmasi' : 'Belum', on ? 'circle-check' : 'clock', on ? C.benar : C.error, on ? C.benarSoft : C.errorSoft) });
const kartuStat = (x, y, label, ic, nilai, catatan, w = 176) => G('statistik/' + [].concat(label).join(' '),
  panel(x, y, w, 132) + [].concat(label).map((l, i) => T(x + 16, y + 24 + i * 16, l, { s: 13, w: 600, c: C.muted })).join('') + R(x + w - 50, y + 14, 34, 34, C.primarySoft, 8) + I(ic, x + w - 42, y + 22, 18, C.primary) +
  T(x + 16, y + 86, nilai, { s: 28, w: 700 }) + T(x + 16, y + 108, catatan, { s: 12, c: C.muted }));

const dashAdmin = svg(1440, 900, 'Dashboard superadmin', sideAdmin('Beranda') + titleAdmin(264, 86, 'Beranda', 'Pantau dosen, mahasiswa, kelas, dan kualitas soal dari satu tempat.') +
  btn(1176, 62, 224, 'Persetujuan dosen', 'primary', 'user-check') +
  [['Dosen', 'user', '4', 'Akun dosen aktif'], ['Mahasiswa', 'users', '42', 'Akun mahasiswa terdaftar'], [['Menunggu', 'persetujuan'], 'user-check', '2', 'Pengajuan dosen baru'], ['Kelas', 'school', '3', 'Kelas aktif semua dosen'], ['Tugas', 'clipboard-list', '8', 'Tugas yang dibuat dosen'], ['Soal aktif', 'file-search', '18', 'Soal yang dapat dikerjakan']]
    .map(([l, ic, n, c], i) => kartuStat(264 + i * 192, 168, l, ic, n, c)).join('') +
  T(264, 366, 'Pengajuan dosen terbaru', { s: 18, w: 700 }) + T(1330, 366, 'Lihat semua', { w: 600, c: C.primary, a: 'end' }) +
  table(264, 386, [['Nama', 250], ['Email', 360], ['Status email', 230], ['Mendaftar', 296]], [
    ['Rina Kartika', 'rina@email.com', badgeEmail(true), '31 Des 2026, 13.31'],
    ['Budi Santoso', 'budi@email.com', badgeEmail(false), '31 Des 2026, 12.20'],
  ], { rh: 60 }) +
  T(264, 580, 'Gunakan halaman Persetujuan dosen untuk menyetujui pengajuan setelah email terkonfirmasi.', { s: 13, c: C.muted }));

const persetujuanAdmin = svg(1440, 940, 'Persetujuan dosen', sideAdmin('Persetujuan dosen') + titleAdmin(264, 86, 'Persetujuan Dosen', 'Setujui pengajuan dosen setelah email mereka terkonfirmasi.') +
  table(264, 176, [['Nama', 220], ['Email', 300], ['Status email', 220], ['Mendaftar', 220], ['Tindakan', 176]], [
    ['Rina Kartika', 'rina@email.com', badgeEmail(true), '31 Des 2026, 13.31', { svg: (x, y) => btn(x, y - 20, 126, 'Setujui', 'primary', 'check') }],
    ['Budi Santoso', 'budi@email.com', badgeEmail(false), '31 Des 2026, 12.20', { svg: (x, y) => btn(x, y - 20, 126, 'Setujui', 'disabled') }],
  ], { rh: 64 }) +
  T(264, 374, 'Setelah disetujui, dosen dapat masuk kembali untuk membuka halaman dosen.', { s: 13, c: C.muted }) +
  T(264, 398, 'Pengajuan dengan email belum terkonfirmasi tidak dapat disetujui.', { s: 13, c: C.muted }) +
  G('dialog/setujui', panel(820, 470, 420, 178) + T(844, 512, 'Setujui Rina Kartika?', { s: 18, w: 700 }) + T(844, 542, 'Akun akan mendapat akses dosen setelah disetujui.', { s: 14, c: C.muted }) + btn(996, 588, 100, 'Batal', 'secondary') + btn(1108, 588, 108, 'Setujui', 'primary')));

const kelasAdmin = svg(1440, 900, 'Kelas dan mahasiswa superadmin', sideAdmin('Kelas & mahasiswa') + titleAdmin(264, 86, 'Kelas & Mahasiswa', 'Lihat semua kelas dan atur mahasiswa yang mengikuti kelas tiap dosen.') +
  field(264, 150, 360, 'Cari kelas atau dosen', 'Nama kelas atau dosen', { icon: 'search', ph: true }) +
  table(264, 228, [['Kelas', 270], ['Dosen', 300], ['Mahasiswa', 150, 'r'], ['Tugas', 130, 'r'], ['Tindakan', 286]], [
    ['Basis Data A', duaBaris('Dr. Hendra', 'hendra@email.com'), '24', '3', aksiLink('Kelola mahasiswa')],
    ['Pemrograman Web', duaBaris('Dr. Sinta', 'sinta@email.com'), '18', '2', aksiLink('Kelola mahasiswa')],
    ['Struktur Data', duaBaris('Dr. Hendra', 'hendra@email.com'), '12', '1', aksiLink('Kelola mahasiswa')],
  ], { rh: 64 }) +
  T(264, 466, 'Menampilkan 3 dari 3 kelas.', { s: 13, c: C.muted }));

const kelasDetailAdmin = svg(1440, 900, 'Detail kelas superadmin', sideAdmin('Kelas & mahasiswa') + kembali('Semua kelas') + titleAdmin(264, 86, 'Basis Data A', '24 mahasiswa · Dosen: Dr. Hendra') +
  btn(1146, 62, 254, 'Tambah mahasiswa', 'primary', 'plus') +
  table(264, 176, [['Nama', 280], ['NIM', 220], ['Email', 400], ['Tindakan', 236]], [
    ['Rani Putri', '202400003', 'rani@email.com', A('trash-2')],
    ['Bagas Pratama', '202400001', 'bagas@email.com', A('trash-2')],
    ['Maya Anggraini', '202400002', 'maya@email.com', A('trash-2')],
    ['Sinta Lestari', '202400004', 'sinta@email.com', A('trash-2')],
  ], { rh: 52 }) +
  T(264, 430, 'Menampilkan 4 mahasiswa. Perubahan anggota langsung berlaku untuk kelas ini.', { s: 13, c: C.muted }) +
  G('dialog/tambah mahasiswa', panel(700, 470, 700, 330) + T(724, 512, 'Tambah mahasiswa ke Basis Data A', { s: 18, w: 700 }) +
    field(724, 540, 652, 'Cari mahasiswa', 'Nama, NIM, atau email', { icon: 'search', ph: true }) +
    table(724, 620, [['Nama', 190], ['NIM', 120], ['Email', 250], ['Tindakan', 92]], [
      ['Yoga Saputra', '202400005', 'yoga@email.com', { svg: (x, y) => btn(x, y - 17, 84, 'Tambah', 'primary') }],
    ], { rh: 52 }) +
    btn(1216, 748, 108, 'Selesai', 'primary')));

const kelolaDosenAdmin = svg(1440, 940, 'Kelola dosen superadmin', sideAdmin('Kelola dosen') + titleAdmin(264, 86, 'Kelola Dosen', 'Lihat dosen yang sudah memiliki akses, lalu cabut atau pulihkan aksesnya.') +
  kartuStat(264, 150, 'Dosen aktif', 'presentation', '2', 'Memiliki akses halaman dosen', 560) + kartuStat(840, 150, 'Akses dicabut', 'ban', '1', 'Tidak dapat membuka halaman dosen', 560) +
  field(264, 318, 360, 'Cari dosen', 'Nama atau email', { icon: 'search', ph: true }) + field(640, 318, 220, 'Status', 'Semua status', { icon: 'chevron-down' }) +
  table(264, 396, [['Nama', 190], ['Email', 230], ['Status', 120], ['Kelas', 70, 'r'], ['Mahasiswa', 90, 'r'], ['Tugas', 70, 'r'], ['Terakhir masuk', 180], ['Tindakan', 186]], [
    ['Dr. Hendra', 'hendra@email.com', { svg: (x, y) => pil(x, y - 13, 'Aktif', 'circle-check', C.benar, C.benarSoft) }, '3', '24', '5', 'Hari ini, 09.12', { svg: (x, y) => btn(x, y - 20, 136, 'Cabut akses', 'danger', 'ban') }],
    ['Dr. Sinta', 'sinta@email.com', { svg: (x, y) => pil(x, y - 13, 'Aktif', 'circle-check', C.benar, C.benarSoft) }, '2', '18', '4', 'Kemarin, 16.40', { svg: (x, y) => btn(x, y - 20, 136, 'Cabut akses', 'danger', 'ban') }],
    ['Budi Santoso', 'budi@email.com', { svg: (x, y) => pil(x, y - 13, 'Dicabut', 'ban', C.salah, C.salahSoft) }, '0', '0', '0', '29 Des 2026, 10.15', { svg: (x, y) => btn(x, y - 20, 126, 'Pulihkan', 'secondary', 'rotate-cw') }],
  ], { rh: 66 }) +
  T(264, 682, 'Mencabut akses tidak menghapus kelas, tugas, atau nilai dosen. Dosen yang dicabut tidak bisa membuka halaman dosen sampai aksesnya dipulihkan.', { s: 13, c: C.muted }) +
  G('dialog/cabut akses', panel(760, 730, 520, 178) + T(784, 772, 'Cabut akses Dr. Hendra?', { s: 18, w: 700 }) + T(784, 802, 'Kelas, tugas, dan nilai yang sudah ada tetap tersimpan.', { s: 14, c: C.muted }) + btn(936, 846, 100, 'Batal', 'secondary') + btn(1048, 846, 136, 'Cabut akses', 'danger')));

const auditAdmin = svg(1440, 940, 'Audit soal superadmin', sideAdmin('Audit soal') + titleAdmin(264, 86, 'Audit Soal', 'Tinjau soal dari semua dosen. Tarik soal bermasalah tanpa menghapus riwayat kiriman.') +
  field(264, 150, 360, 'Cari soal', 'Judul, tugas, kelas, atau dosen', { icon: 'search', ph: true }) + field(640, 150, 220, 'Status', 'Semua status', { icon: 'chevron-down' }) +
  table(264, 228, [['Soal', 310], ['Kelas & dosen', 230], ['Dataset', 140], ['Poin', 74, 'r'], ['Kiriman', 96, 'r'], ['Status', 130], ['Tindakan', 156]], [
    [duaBaris('Soal A · Pelanggan Bekasi', 'Week 1: JOIN dan agregasi'), duaBaris('Basis Data A', 'Dr. Hendra'), 'Toko sederhana', '30', '36', { svg: (x, y) => pil(x, y - 13, 'Aktif', 'circle-check', C.benar, C.benarSoft) }, { svg: (x, y) => btn(x, y - 20, 112, 'Tarik', 'danger', 'archive') }],
    [duaBaris('Soal B · Total belanja', 'Week 2: Subquery dan CTE'), duaBaris('Basis Data A', 'Dr. Hendra'), 'Toko sederhana', '40', '28', { svg: (x, y) => pil(x, y - 13, 'Ditarik', 'ban', C.salah, C.salahSoft) }, { svg: (x, y) => btn(x, y - 20, 112, 'Aktifkan', 'secondary', 'archive-restore') }],
    [duaBaris('Soal C · Pesanan terbesar', 'Week 1: JOIN dan agregasi'), duaBaris('Pemrograman Web', 'Dr. Sinta'), 'Toko sederhana', '30', '14', { svg: (x, y) => pil(x, y - 13, 'Aktif', 'circle-check', C.benar, C.benarSoft) }, { svg: (x, y) => btn(x, y - 20, 112, 'Tarik', 'danger', 'archive') }],
  ], { rh: 66 }) +
  T(264, 520, 'Menampilkan 3 dari 18 soal. Soal yang ditarik tidak terlihat mahasiswa, tetapi kiriman dan nilai lama tetap tersimpan.', { s: 13, c: C.muted }) +
  G('dialog/tarik soal', panel(760, 560, 520, 214) + T(784, 602, 'Tarik soal Soal A?', { s: 18, w: 700 }) + T(784, 638, 'Soal tidak akan muncul untuk mahasiswa. 36 kiriman', { s: 14, c: C.muted }) + T(784, 660, 'dan nilainya tetap tersimpan.', { s: 14, c: C.muted }) + btn(936, 704, 100, 'Batal', 'secondary') + btn(1048, 704, 108, 'Tarik soal', 'danger')));

/* ---------- Papan acuan ---------- */
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const kontras = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
for (const [a, b] of [['ink', 'canvas'], ['muted', 'canvas'], ['surface', 'primary'], ['salah', 'surface'], ...Object.keys(STATUS).map(s => [s, s + 'Soft'])])
  if (kontras(C[a], C[b]) < 4.5) throw new Error(`kontras ${a} di atas ${b} kurang dari 4,5`);

const USE = { ink: 'Teks utama', muted: 'Teks pendukung', line: 'Garis', canvas: 'Latar halaman', surface: 'Panel, tabel', primary: 'Tombol, tautan, pilihan aktif', primaryDark: 'Menu samping dosen', primarySoft: 'Latar pilihan aktif', benar: 'Teks dan ikon Benar', benarSoft: 'Latar Benar', mendekati: 'Teks dan ikon Mendekati', mendekatiSoft: 'Latar Mendekati', salah: 'Salah, hapus, tenggat', salahSoft: 'Latar Salah', error: 'Teks dan ikon Error', errorSoft: 'Latar Error', accent: 'Hanya centang pada logo', border: 'Garis isian dan tombol', subtle: 'Kepala tabel, latar netral', navActive: 'Menu dosen yang aktif', navText: 'Teks menu dosen' };
const H = (x, y, t) => T(x, y, t, { s: 20, w: 700 });
const fondasi = svg(1440, 1252, 'Fondasi', title(64, 88, 'Fondasi', 'Warna, huruf, jarak, dan sudut yang dipakai di semua halaman') + H(64, 168, 'Warna') +
  Object.entries(C).map(([k, v], i) => { const x = 64 + (i % 6) * 220, y = 190 + Math.floor(i / 6) * 152; return G('warna/' + k, R(x, y, 200, 72, v, 6, C.line) + T(x, y + 94, k, { w: 700 }) + T(x + 200, y + 94, v, { a: 'end', s: 13, c: C.muted }) + T(x, y + 114, USE[k], { s: 13, c: C.muted })); }).join('') +
  '<g id="ukuran" transform="translate(0 152)">' + H(64, 690, 'Huruf') + [['Judul halaman', 28, 700], ['Judul panel', 20, 700], ['Judul bagian', 18, 700], ['Teks soal', 15, 400], ['Teks dan tombol', 14, 400], ['Keterangan', 13, 400]].map(([t, s, w], i) => T(64, 736 + i * 44, t, { s, w }) + T(330, 736 + i * 44, `${SANS}, ${s} px, tebal ${w}`, { c: C.muted })).join('') +
  M(64, 1000, 'SELECT nama FROM pelanggan', { s: 14 }) + T(330, 1000, `${MONO}, 14 px di editor, 13 px di tabel`, { c: C.muted }) + T(64, 1034, 'JetBrains Mono hanya untuk SQL dan isi tabel database.', { s: 13, c: C.muted }) +
  H(760, 690, 'Jarak') + [4, 8, 12, 16, 24, 32, 40].map((n, i) => R(760 + i * 80, 724, n, n, C.primary) + T(760 + i * 80, 788, n, { s: 13 })).join('') +
  H(760, 850, 'Sudut') + [[0, 'Tabel'], [4, 'Status'], [6, 'Tombol, isian'], [8, 'Panel']].map(([r, l], i) => R(760 + i * 150, 872, 110, 60, C.surface, r, C.primary) + T(760 + i * 150, 954, `${r} px`, { w: 600, s: 13 }) + T(760 + i * 150, 974, l, { s: 13, c: C.muted })).join('') +
  T(760, 1034, 'Bingkai desktop 1440 x 900. Menu samping dosen 224 px, panel soal 432 px.', { s: 13, c: C.muted }) + '</g>');

const dialog = (x, y, t, l, a, kind) => G('dialog/' + t, R(x, y, 420, 178, C.surface, 8, C.border) + T(x + 24, y + 42, t, { s: 18, w: 700 }) + T(x + 24, y + 72, l) + btn(x + 176, y + 118, 100, 'Batal', 'secondary') + btn(x + 288, y + 118, 108, a, kind));
const note = (x, y, st, ic, t) => G('pemberitahuan', R(x, y, 540, 48, C[st + 'Soft'], 6) + I(ic, x + 16, y + 15, 18, C[st]) + T(x + 44, y + 29, t, { c: C[st], w: 600 }));
const komponen = svg(1440, 1180, 'Komponen', title(64, 88, 'Komponen', 'Salin dari sini saat membuat halaman baru') +
  H(64, 160, 'Tombol') + btn(64, 180, 130, 'Utama') + btn(206, 180, 130, 'Sekunder', 'secondary') + btn(348, 180, 130, 'Hapus', 'danger', 'trash-2') + btn(490, 180, 130, 'Nonaktif', 'disabled') + btn(64, 234, 142, 'Jalankan', 'secondary', 'play') + btn(218, 234, 142, 'Kirim', 'primary', 'send') + btn(372, 234, 130, 'Tombol teks', 'ghost') +
  H(64, 330, 'Status') + Object.keys(STATUS).map((s, i) => badge(64 + i * 130, 350, s)).join('') + T(64, 402, 'Selalu pakai ikon, warna, dan teks bersama-sama.', { s: 13, c: C.muted }) +
  H(64, 456, 'Isian') + field(64, 490, 260, 'Normal', 'Week 1') + field(344, 490, 260, 'Fokus', 'Week 1', { focus: true }) + field(64, 580, 260, 'Kosong', 'Nama atau NIM', { ph: true, icon: 'search' }) + field(344, 580, 260, 'Salah isi', '0', { err: 'Isi minimal 1 percobaan.' }) +
  opt(64, 674, true, 'Dicentang') + opt(204, 674, false, 'Tidak dicentang') +
  H(64, 752, 'Penggaris skor') + T(64, 778, 'Lebar segmen mengikuti bobot. Untuk mahasiswa, tampilkan hanya pada umpan balik tingkat 2 dan 3.', { c: C.muted }) +
  [['benar', [1, 1, 1], '100'], ['mendekati', SKOR84, '84'], ['salah', [1, 1, .2], '44'], ['error', [0, 0, 0], '0']].map(([s, v, n], i) => badge(64, 800 + i * 84, s) + T(224, 821 + i * 84, n, { s: 20, w: 700, a: 'end' }) + ruler(250, 804 + i * 84, 370, v, s)).join('') +
  H(740, 160, 'Dialog') + dialog(740, 180, 'Kirim jawaban soal B?', 'Sisa percobaan Anda akan menjadi 1 dari 3.', 'Kirim', 'primary') + dialog(740, 374, 'Hapus soal B?', 'Soal dan kuncinya akan dihapus permanen.', 'Hapus', 'danger') +
  H(740, 606, 'Pemberitahuan') + [['benar', 'circle-check', 'Soal disimpan.'], ['mendekati', 'triangle-alert', 'Query referensi tidak menghasilkan baris.'], ['salah', 'lock', 'Tugas sudah ditutup. Jawaban tidak bisa dikirim.'], ['salah', 'ban', 'Jatah percobaan soal ini sudah habis.'], ['error', 'ban', 'Hanya satu perintah SELECT atau WITH yang diizinkan.'], ['error', 'clock', 'Query dihentikan karena berjalan lebih dari 5 detik.']].map(([s, ic, t], i) => note(740, 626 + i * 58, s, ic, t)).join('') +
  H(740, 1020, 'Tabel') + table(740, 1038, [['nama', 200], ['total', 160, 'r']], [['Ani', '120000'], ['Dewi', '0']], { mono: true, rh: 36, hl: [, 'mendekati'] }) + T(1116, 1133, 'Baris yang berbeda disorot', { s: 13, c: C.muted }));

const names = Object.keys(ICON);
const ikon = svg(1440, 860, 'Ikon', title(64, 88, 'Ikon', 'Lucide, kotak 24 px, garis 2 px. Nama di bawah ikon sama dengan nama di lucide.dev.') +
  names.map((n, i) => { const x = 64 + (i % 8) * 166, y = 160 + Math.floor(i / 8) * 132; return G(n, R(x, y, 150, 116, C.surface, 6, C.line) + I(n, x + 61, y + 28, 28) + T(x + 75, y + 92, n, { a: 'middle', s: 13 })); }).join(''));
const ilus = (ic, st) => R(40, 30, 200, 130, C.surface, 4, C.border) + R(40, 30, 200, 28, C.subtle, 4, C.border) + [107, 173].map(x => L(x, 30, x, 160, C.border)).join('') + [92, 126].map(y => L(40, y, 240, y, C.border)).join('') +
  `<circle cx="226" cy="150" r="34" fill="${C[st + 'Soft']}" stroke="${C[st]}" stroke-width="2"/>` + I(ic, 209, 133, 34, C[st]);
const GAMBAR = {
  'kosong-tugas': ['clipboard-list', 'primary', 'Belum ada tugas', 'Tugas muncul di sini setelah dipublikasikan dosen.'],
  'kosong-hasil': ['play', 'primary', 'Belum ada hasil', 'Tulis query, lalu tekan Jalankan untuk melihat hasilnya.'],
  'query-error': ['ban', 'error', 'Query gagal dijalankan', 'Periksa penulisan di dekat "SELEC" pada baris 1.'],
};
const aset = svg(1440, 600, 'Gambar dan logo', title(64, 88, 'Gambar dan logo', 'Ilustrasi untuk keadaan kosong dan gagal, beserta teksnya') +
  Object.values(GAMBAR).map(([ic, st, t, d], i) => { const x = 64 + i * 444; return G(t, panel(x, 140, 424, 270) + `<g transform="translate(${x + 72} 130)">${ilus(ic, st)}</g>` + T(x + 212, 356, t, { a: 'middle', w: 700, s: 16 }) + T(x + 212, 382, d, { a: 'middle', s: 13, c: C.muted })); }).join('') +
  logo(64, 460, 72) + T(156, 506, 'Q-Checker', { s: 28, w: 700 }) + logo(520, 460, 48) + logo(600, 460, 32) + logo(660, 460, 20));

/* ---------- Tulis berkas ---------- */
const pages = {
  '00-fondasi': fondasi, '01-komponen': komponen, '02-ikon': ikon, '03-gambar-dan-logo': aset,
  '10-masuk': login, '10a-daftar-mahasiswa': daftar(false), '10b-daftar-dosen': daftar(true), '11-dashboard-mahasiswa': dashMhs(false), '11b-dashboard-mahasiswa-week-terbuka': dashMhs(true), '12-soal': soal, '12b-soal-sudah-dinilai': soalDinilai, '14-riwayat-percobaan': riwayat, '15-scoreboard': scoreboard,
  '20-dashboard-dosen': dashDosen, '21-kelas-anggota': kelas, '22-tugas-pilih-kelas': tugasKelas, '22b-tugas-satu-kelas': tugasDaftar, '22c-form-tugas': tugas, '23-editor-soal': editor, '24-dataset': dataset, '25-rekap-nilai': rekap, '26-detail-kiriman': detail,
  '30-dashboard-superadmin': dashAdmin, '31-persetujuan-dosen': persetujuanAdmin, '32-kelas-superadmin': kelasAdmin, '33-kelas-detail-superadmin': kelasDetailAdmin, '34-audit-soal-superadmin': auditAdmin, '35-kelola-dosen-superadmin': kelolaDosenAdmin,
};
const tulis = (f, s) => writeFileSync(new URL(f, import.meta.url), s);
for (const d of ['halaman', 'ikon', 'gambar']) mkdirSync(new URL(d, import.meta.url), { recursive: true });
for (const [n, s] of Object.entries(pages)) tulis(`halaman/${n}.svg`, s);
for (const [n, s] of Object.entries(ICON)) tulis(`ikon/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${s}</svg>\n`);
for (const [n, [ic, st]] of Object.entries(GAMBAR)) tulis(`gambar/${n}.svg`, svg(280, 200, n, ilus(ic, st), null));
tulis('gambar/logo.svg', svg(32, 32, 'logo', logo(0, 0), null));
tulis('tokens.css', `:root {\n${Object.entries(C).map(([k, v]) => `  --${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}: ${v};`).join('\n')}\n  --font-sans: '${SANS}', sans-serif;\n  --font-mono: '${MONO}', monospace;\n}\n`);
tulis('galeri.html', `<!doctype html><html lang="id"><meta charset="utf-8"><title>Desain Q-Checker</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=block"><style>body{margin:32px;background:#CFCBD3;font-family:'Schibsted Grotesk',sans-serif}svg{max-width:100%;height:auto;display:block}h2{margin:40px 0 12px;font-size:18px}</style>${Object.entries(pages).map(([n, s]) => `<h2 id="${n}">${n}</h2>${s}`).join('')}</html>\n`);
console.log(Object.keys(pages).length, 'papan,', names.length, 'ikon');
