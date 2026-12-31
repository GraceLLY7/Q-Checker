import { CircleCheck, Clock } from 'lucide-react'

export function StatusEmail({ ok }) {
  return <span className={`badge ${ok ? 'benar' : 'error'}`}>{ok ? <CircleCheck size={16} /> : <Clock size={16} />}{ok ? 'Terkonfirmasi' : 'Belum'}</span>
}
