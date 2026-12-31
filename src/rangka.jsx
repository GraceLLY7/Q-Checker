import { createContext, useContext } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { ClipboardList, Database, FileSearch, LayoutDashboard, LogOut, Presentation, School, Table2, User, UserCheck, Users } from 'lucide-react'
import logo from './gambar/logo.svg'
import { sb } from './supabase'

export const Akun = createContext()
export const useAkun = () => useContext(Akun)

const Merek = () => <Link to="/" className="merek"><img src={logo} alt="" width="32" height="32" />Q-Checker</Link>

function Pengguna() {
  const { profil } = useAkun()
  return (
    <div className="pengguna">
      <Link to="/password" title="Ganti password"><User size={18} />{profil.full_name || profil.email}</Link>
      <button className="ikon" title="Keluar" aria-label="Keluar" onClick={() => sb.auth.signOut({ scope: 'local' })}><LogOut size={18} /></button>
    </div>
  )
}

// Kerangka halaman mahasiswa. jejak dan kanan diisi tiap halaman.
export function Atas({ jejak, kanan, penuh, children }) {
  return (
    <>
      <header className="atas"><Merek />{jejak && <span className="jejak">{jejak}</span>}<div className="dorong">{kanan}</div><Pengguna /></header>
      <main className={penuh ? 'penuh' : 'tengah'}>{children}</main>
    </>
  )
}

export const MENU = [['/', 'Beranda', LayoutDashboard], ['/kelas', 'Kelas', Users], ['/tugas', 'Tugas', ClipboardList], ['/dataset', 'Dataset', Database], ['/rekap', 'Rekap nilai', Table2]]
export const MENU_SUPERADMIN = [['/superadmin', 'Beranda', LayoutDashboard], ['/superadmin/persetujuan', 'Persetujuan dosen', UserCheck], ['/superadmin/dosen', 'Kelola dosen', Presentation], ['/superadmin/kelas', 'Kelas & mahasiswa', School], ['/superadmin/soal', 'Audit soal', FileSearch]]
export const Samping = ({ menu = MENU }) => (
  <div className="dosen">
    <aside><Merek /><nav>{menu.map(([ke, t, Ikon]) => <NavLink key={ke} to={ke} end={ke === '/' || ke === '/superadmin'}><Ikon size={18} />{t}</NavLink>)}</nav><Pengguna /></aside>
    <main><Outlet /></main>
  </div>
)
