import { useEffect, useMemo, useState } from 'react'
import { Cake, Save } from 'lucide-react'

const KEY = 'member-birthdays-v1'
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')

export function getBirthdays(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} }
}
export function setBirthday(id: string, date: string) {
  try {
    const all = getBirthdays()
    if (date) all[id] = date; else delete all[id]
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {}
}
export function upcomingBirthdays(members: any[], days = 30): { member: any; next: Date; inDays: number; age: number | null }[] {
  const map = getBirthdays()
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const out: any[] = []
  for (const m of members || []) {
    const raw = map[m.id]; if (!raw) continue
    const parts = raw.split('-').map(Number); if (parts.length !== 3 || !parts[0]) continue
    const [y, mo, d] = parts
    let next = new Date(today.getFullYear(), mo - 1, d)
    if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, mo - 1, d)
    const inDays = Math.round((next.getTime() - today.getTime()) / 86400000)
    if (inDays <= days) out.push({ member: m, next, inDays, age: y ? next.getFullYear() - y : null })
  }
  return out.sort((a, b) => a.inDays - b.inDays)
}

export default function BirthdaysCard({ supabase, member, isAdmin }: any) {
  const [members, setMembers] = useState<any[]>([])
  const [sel, setSel] = useState('')
  const [date, setDate] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data } = await supabase.from('members').select('*').eq('is_active', true).order('full_name')
        if (alive && data?.length) { setMembers(data); return }
      } catch {}
      try {
        const { data } = await supabase.from('public_members').select('*').eq('is_active', true).order('full_name')
        if (alive) setMembers(data || [])
      } catch { if (alive) setMembers([]) }
    })()
    return () => { alive = false }
  }, [supabase])
  useEffect(() => { if (member?.id) setSel(member.id) }, [member])
  useEffect(() => { const map = getBirthdays(); setDate(sel ? (map[sel] || '') : '') }, [sel, tick])
  const list = useMemo(() => upcomingBirthdays(members, 30), [members, tick])
  const fmt = (d: Date) => d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long' })

  return (
    <div className="pl-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-pink-50 text-pink-600"><Cake size={18} /></span>
        <div>
          <h3 className="font-extrabold text-slate-900 leading-tight">আসন্ন জন্মদিন</h3>
          <p className="text-[11px] text-slate-400">আগামী ৩০ দিনে</p>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-2">আগামী ৩০ দিনে কারো জন্মদিন নেই — নিচে জন্মতারিখ যোগ করুন।</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {list.map(({ member: m, next, inDays, age }) => (
            <div key={m.id} className={`flex items-center gap-3 py-2 ${inDays === 0 ? 'bg-amber-50 -mx-2 px-2 rounded-xl' : ''}`}>
              {m.photo_url ? <img src={m.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" /> :
                <span className="w-9 h-9 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-sm">{(m.full_name || '?').slice(0, 1)}</span>}
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-800 truncate">{m.full_name}</span>
                <span className="block text-[11px] text-slate-400">{fmt(next)}{age ? ` • ${bn(age)} বছর পূর্ণ হবে` : ''}</span>
              </span>
              <span className={`pl-badge ${inDays === 0 ? 'pl-badge-amber' : ''}`}>{inDays === 0 ? 'আজ 🎂' : inDays === 1 ? 'কাল' : `আর ${bn(inDays)} দিন`}</span>
            </div>
          ))}
        </div>
      )}
      <div className="pt-1 space-y-2">
        <p className="text-xs font-bold text-slate-600">জন্মতারিখ যোগ / বদলান {isAdmin ? '(অ্যাডমিন)' : ''}</p>
        <div className="flex flex-wrap gap-2">
          <select className="pl-input flex-1 min-w-[140px]" value={sel} onChange={e => setSel(e.target.value)}>
            <option value="">সদস্য বাছাই করুন</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
          <input className="pl-input flex-1 min-w-[140px]" type="date" value={date} onChange={e => setDate(e.target.value)} />
          <button className="pl-btn pl-btn-primary" onClick={() => { if (sel && date) { setBirthday(sel, date); setTick(t => t + 1) } }}>
            <Save size={15} /> সংরক্ষণ
          </button>
        </div>
        <p className="text-[11px] text-slate-400">দ্রষ্টব্য: সদস্য তালিকায় জন্মতারিখের কোনো কলাম নেই, তাই এই তালিকা এই ডিভাইসেই (localStorage) সংরক্ষিত থাকে।</p>
      </div>
    </div>
  )
}
