import { useEffect, useState } from 'react'
import { Target, Save } from 'lucide-react'

const KEY = 'donation-goal-v1'
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: any) => '৳' + bn(n)

export default function DonationGoal({ supabase, settings, isAdmin }: any) {
  const fromSettings = Number(settings?.features?.donation_goal || 0) > 0
  const [localGoal, setLocalGoal] = useState<number>(() => { try { return Number(localStorage.getItem(KEY) || 0) } catch { return 0 } })
  const [collected, setCollected] = useState(0)
  const [edit, setEdit] = useState('')
  const goal = fromSettings ? Number(settings.features.donation_goal) : localGoal

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data } = await supabase.from('donations').select('amount, donated_on')
        if (!alive) return
        const now = new Date()
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
        const total = (data || []).filter((d: any) => String(d.donated_on || '').startsWith(ym)).reduce((t: number, d: any) => t + Number(d.amount || 0), 0)
        setCollected(total)
      } catch {}
    })()
    return () => { alive = false }
  }, [supabase])

  const pct = goal > 0 ? Math.min(100, Math.round((collected / goal) * 100)) : 0

  useEffect(() => {
    if (!goal || pct < 100) return
    const now = new Date()
    const flag = `goal-celebrated-${now.getFullYear()}-${now.getMonth() + 1}`
    let done = false
    try { done = !!localStorage.getItem(flag) } catch {}
    if (done) return
    try { localStorage.setItem(flag, '1') } catch {}
    import('canvas-confetti').then(m => { try { m.default({ particleCount: 130, spread: 75 }) } catch {} }).catch(() => {})
  }, [goal, pct])

  if (!goal && !isAdmin) return null
  const accent = settings?.theme_color || '#6349EB'

  return (
    <div className="pl-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: accent + '1a', color: accent }}><Target size={18} /></span>
        <h3 className="font-extrabold text-slate-900">এই মাসের দান লক্ষ্য</h3>
        {goal > 0 && <span className="ml-auto text-2xl font-extrabold" style={{ color: accent }}>{bn(pct)}%</span>}
      </div>
      {goal > 0 ? (<>
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: pct + '%', background: `linear-gradient(90deg, ${accent}99, ${accent})` }} />
        </div>
        <div className="flex justify-between text-xs text-slate-500">
          <span>সংগৃহীত: <b className="text-slate-800">{taka(collected)}</b></span>
          <span>লক্ষ্য: <b className="text-slate-800">{taka(goal)}</b></span>
        </div>
        {pct >= 100 && <p className="text-sm font-bold text-emerald-700 text-center">আলহামদুলিল্লাহ — এই মাসের লক্ষ্য পূরণ হয়েছে! 🎉</p>}
        {fromSettings && <p className="text-[11px] text-slate-400">লক্ষ্য অ্যাডমিন সেটিংস থেকে নির্ধারিত</p>}
      </>) : (
        <p className="text-sm text-slate-500">এখনো কোনো দান লক্ষ্য ঠিক করা হয়নি।</p>
      )}
      {isAdmin && !fromSettings && (
        <div className="flex gap-2 pt-1">
          <input className="pl-input flex-1" type="number" placeholder="মাসিক লক্ষ্য (টাকা)" value={edit}
            onChange={e => setEdit(e.target.value)} />
          <button className="pl-btn pl-btn-primary" onClick={() => {
            const v = Number(edit || 0); setLocalGoal(v)
            try { localStorage.setItem(KEY, String(v)) } catch {}
            setEdit('')
          }}><Save size={15} /> সংরক্ষণ</button>
        </div>
      )}
    </div>
  )
}
