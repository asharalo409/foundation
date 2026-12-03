import { useMemo } from 'react'
import { MoonStar } from 'lucide-react'
import { hijri, HIJRI_BN, bnDigits } from './prayer'

// রমজান ও ঈদের কাউন্টডাউন — হিজরি (ইসলামিক-সিভিল) ক্যালেন্ডার থেকে হিসাব।
// চাঁদ দেখার উপর ভিত্তি করে প্রকৃত তারিখ ±১ দিন এদিক-ওদিক হতে পারে।

interface Ev { label: string; month: number; day: number }
const EVENTS: Ev[] = [
  { label: 'পবিত্র রমজান শুরু', month: 9, day: 1 },
  { label: 'ঈদুল ফিতর', month: 10, day: 1 },
  { label: 'ঈদুল আজহা', month: 12, day: 10 },
]

function daysUntil(month: number, day: number): number {
  const base = new Date()
  base.setHours(12, 0, 0, 0)
  for (let i = 0; i <= 400; i++) {
    const d = new Date(base.getTime() + i * 86400000)
    const h = hijri(d)
    if (h.m === month && h.d === day) return i
  }
  return -1
}

export default function RamadanCountdown() {
  const { today, upcoming } = useMemo(() => {
    const h = hijri(new Date())
    const list = EVENTS
      .map(e => ({ ...e, left: daysUntil(e.month, e.day) }))
      .filter(e => e.left >= 0)
      .sort((a, b) => a.left - b.left)
      .slice(0, 2)
    return { today: h, upcoming: list }
  }, [])

  const inRamadan = today.m === 9

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-2.5">
        <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
          style={{ background: 'linear-gradient(150deg,#C77DFF,#AF50FF)' }}>
          <MoonStar size={20} />
        </span>
        <div>
          <h3 className="font-bold leading-tight">রমজান ও ঈদের কাউন্টডাউন</h3>
          <p className="text-xs text-gray-500">
            আজ: {bnDigits(String(today.d))} {HIJRI_BN[today.m - 1]} {bnDigits(String(today.y))} হিজরি
          </p>
        </div>
      </div>

      {inRamadan && (
        <p className="text-sm font-semibold rounded-lg px-3 py-2" style={{ background: '#AF50FF14', color: '#7c3aed' }}>
          🌙 পবিত্র রমজান চলছে — আজ রমজানের {bnDigits(String(today.d))}তম দিন।
        </p>
      )}

      <div className="space-y-2">
        {upcoming.map((e, i) => (
          <div key={e.label} className={'flex items-center justify-between rounded-xl px-3.5 py-3 ' + (i === 0 ? 'text-white' : 'bg-slate-50 border border-slate-200/70')}
            style={i === 0 ? { background: 'linear-gradient(150deg,#2A1150,#1B0B33)' } : undefined}>
            <span className={'font-semibold ' + (i === 0 ? 'text-base' : 'text-sm text-slate-700')}>{e.label}</span>
            <span className={'font-extrabold ' + (i === 0 ? 'text-lg' : 'text-sm text-slate-900')}>
              {e.left === 0 ? 'আজ' : e.left === 1 ? 'আগামীকাল' : 'আর ' + bnDigits(String(e.left)) + ' দিন'}
            </span>
          </div>
        ))}
        {upcoming.length === 0 && <p className="text-sm text-gray-500">কাউন্টডাউন হিসাব করা যায়নি।</p>}
      </div>

      <p className="text-[11px] text-gray-400">
        হিসাবটি ইসলামিক (সিভিল) ক্যালেন্ডার অনুযায়ী; চাঁদ দেখার উপর নির্ভর করে প্রকৃত তারিখ একদিন এদিক-ওদিক হতে পারে।
      </p>
    </div>
  )
}
