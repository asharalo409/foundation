import { useEffect, useState } from 'react'
import { Heart, Pin, PinOff, Sparkles } from 'lucide-react'
import { getPins, togglePin, favById, openFav } from './favs'
import type { FavItem } from './favs'
import { Ic } from './UI'
import { playSound } from './sound'

export function usePins(): string[] {
  const [pins, setP] = useState<string[]>(getPins)
  useEffect(() => {
    const f = () => setP(getPins())
    window.addEventListener('fav-pins', f)
    return () => window.removeEventListener('fav-pins', f)
  }, [])
  return pins
}

/* টুল/আইটেমের ভেতরে "হোমপেজে যোগ করুন" বাটন */
export function PinButton({ id }: { id: string }) {
  const pins = usePins()
  const on = pins.includes(id)
  return (
    <button
      type="button"
      onClick={() => { playSound('tap'); togglePin(id) }}
      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-bold shrink-0 border"
      style={on
        ? { background: '#6349EB', borderColor: '#6349EB', color: '#fff' }
        : { background: '#fff', color: '#6349EB', borderColor: '#6349EB55' }}
    >
      <Ic i={on ? PinOff : Pin} s={16} />
      {on ? 'হোমপেজে পিন করা' : 'হোমপেজে যোগ করুন'}
    </button>
  )
}

/* হোমপেজে "আমার পছন্দ" — পিন করা আইটেমের গ্রিড; চাপ দিলে সরাসরি ওই আইটেম খুলে যায় */
export function PinnedRow({ onNav }: { onNav: (k: string) => void }) {
  const pins = usePins()
  const items = pins.map(favById).filter(Boolean) as FavItem[]
  if (!items.length) return null
  return (
    <section className="mint-card p-4 sm:p-5 space-y-3">
      <p className="flex items-center gap-2 font-extrabold text-[15px] text-slate-900">
        <span className="w-7 h-7 rounded-lg flex items-center justify-center text-white" style={{ background: 'linear-gradient(150deg,#F472A0,#6349EB)' }}>
          <Ic i={Heart} s={15} />
        </span>
        আমার পছন্দ
        <span className="text-[11px] font-bold text-gray-400 flex items-center gap-1"><Ic i={Sparkles} s={12} /> পিন করা টুল ও সেবা</span>
      </p>
      <div className="grid grid-cols-4 gap-2.5">
        {items.map(it => (
          <button
            key={it.id}
            type="button"
            onClick={() => { playSound('tap'); openFav(it); onNav(it.tab) }}
            className="bg-slate-50 border border-slate-200/60 rounded-[18px] px-1.5 pt-3 pb-2.5 flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
          >
            <span className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={it.kind === 'tool' ? { background: '#6349EB12', color: '#6349EB' } : { background: '#05966912', color: '#059669' }}>
              <Ic i={Pin} s={19} />
            </span>
            <span className="text-[11px] font-bold leading-tight text-center text-slate-700">{it.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
