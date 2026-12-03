import { useEffect, useMemo, useState } from 'react'
import { BookOpen, MoonStar, Megaphone, Cake, X } from 'lucide-react'
import { AYAT, HADITH } from '../HomeExtras'
import { upcomingBirthdays } from './birthdays'

const KEY = 'story-seen-v1'
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
const todayStr = () => new Date().toLocaleDateString('en-CA')
function getSeen(): Record<string, string> { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }

export default function StoryRings({ supabase, settings, member, go, color }: any) {
  const accent = color || settings?.theme_color || '#6349EB'
  const [notice, setNotice] = useState<any>(null)
  const [members, setMembers] = useState<any[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [seen, setSeen] = useState<Record<string, string>>(getSeen)

  const now = new Date()
  const doy = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000)
  const ayat = AYAT[doy % AYAT.length]
  const hadith = HADITH[doy % HADITH.length]

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data } = await supabase.from('notices').select('*').neq('kind', 'gallery').order('created_at', { ascending: false }).limit(1)
        if (alive) setNotice(data?.[0] || null)
      } catch {}
      try {
        const { data } = await supabase.from('members').select('*').eq('is_active', true)
        if (alive && data?.length) { setMembers(data); return }
      } catch {}
      try {
        const { data } = await supabase.from('public_members').select('*').eq('is_active', true)
        if (alive) setMembers(data || [])
      } catch {}
    })()
    return () => { alive = false }
  }, [supabase])

  const bdays = useMemo(() => upcomingBirthdays(members, 7), [members])
  const rings = [
    { key: 'ayat', label: 'আজকের আয়াত', icon: BookOpen, bg: 'linear-gradient(150deg,#1B0B33,#6349EB)' },
    { key: 'hadith', label: 'আজকের হাদিস', icon: MoonStar, bg: 'linear-gradient(150deg,#065f46,#22B573)' },
    { key: 'notice', label: 'নোটিশ', icon: Megaphone, bg: 'linear-gradient(150deg,#b45309,#f59e0b)' },
    { key: 'birthday', label: `জন্মদিন${bdays.length ? ` (${bn(bdays.length)})` : ''}`, icon: Cake, bg: 'linear-gradient(150deg,#be185d,#ec4899)' },
  ]
  function openRing(k: string) {
    const next = { ...getSeen(), [k]: todayStr() }
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
    setSeen(next); setOpen(k)
  }
  const isSeen = (k: string) => seen[k] === todayStr()

  return (
    <div>
      <div className="flex gap-4 overflow-x-auto pb-1 px-0.5" style={{ scrollbarWidth: 'none' }}>
        {rings.map(r => (
          <button key={r.key} onClick={() => openRing(r.key)} className="flex flex-col items-center gap-1.5 shrink-0 w-[72px]">
            <span className={`pl-avatar-ring ${isSeen(r.key) ? 'seen' : ''}`} style={isSeen(r.key) ? undefined : { background: `conic-gradient(from 210deg, ${accent}, #f59e0b, #ec4899, ${accent})` }}>
              <span className="w-14 h-14 flex items-center justify-center text-white" style={{ background: r.bg }}>
                <r.icon size={24} />
              </span>
            </span>
            <span className="text-[11px] font-semibold text-slate-600 text-center leading-tight">{r.label}</span>
          </button>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3" onClick={() => setOpen(null)}>
          <div className="pl-card p-5 w-full max-w-md space-y-3 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-extrabold text-slate-900">
                {open === 'ayat' ? 'আজকের আয়াত' : open === 'hadith' ? 'আজকের হাদিস' : open === 'notice' ? 'সর্বশেষ নোটিশ' : 'আসন্ন জন্মদিন (৭ দিন)'}
              </h3>
              <button className="pl-btn pl-btn-ghost !p-2" onClick={() => setOpen(null)}><X size={16} /></button>
            </div>
            {open === 'ayat' && (<>
              <p dir="rtl" className="text-xl leading-loose text-right" style={{ fontFamily: "'Amiri Quran', serif" }}>{ayat.ar}</p>
              <p className="text-sm text-slate-700">“{ayat.bn}”</p>
              <p className="text-[11px] text-slate-400">— {ayat.ref}</p>
            </>)}
            {open === 'hadith' && (<>
              <p className="text-sm leading-relaxed text-slate-800">“{hadith.bn}”</p>
              <p className="text-[11px] text-slate-400">— {hadith.ref}</p>
            </>)}
            {open === 'notice' && (<>
              <p className="text-sm font-semibold text-slate-800">{notice?.title || 'এখনো কোনো নোটিশ নেই'}</p>
              {notice?.body && <p className="text-sm text-slate-600 whitespace-pre-line">{notice.body}</p>}
              <button className="pl-btn pl-btn-primary w-full" onClick={() => { setOpen(null); go?.('notices') }}>সব নোটিশ</button>
            </>)}
            {open === 'birthday' && (<>
              {bdays.length === 0 ? <p className="text-sm text-slate-500">আগামী ৭ দিনে কারো জন্মদিন নেই।</p> :
                bdays.map(({ member: m, next, inDays }) => (
                  <div key={m.id} className="flex justify-between gap-2 text-sm py-1 border-b border-slate-100 last:border-0">
                    <span className="font-semibold text-slate-800">{m.full_name}</span>
                    <span className="text-slate-500">{next.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long' })} • {inDays === 0 ? 'আজ' : `আর ${bn(inDays)} দিন`}</span>
                  </div>
                ))}
              <button className="pl-btn pl-btn-primary w-full" onClick={() => { setOpen(null); go?.('plus') }}>জন্মদিন যোগ করুন</button>
            </>)}
          </div>
        </div>
      )}
    </div>
  )
}
