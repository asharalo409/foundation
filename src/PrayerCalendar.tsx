import { useMemo, useState } from 'react'
import { Share2 } from 'lucide-react'
import { prayerTimes, hijri, HIJRI_BN, bnDigits, getAdj, getAsr } from './prayer'
import type { Loc } from './prayer'
import { hm } from './salat'
import { Ic } from './UI'

/* নামাজের ক্যালেন্ডার — রেফারেন্স অ্যাপের ধাঁচ:
   মাস/বছরের ড্রপডাউন, প্রতিদিনের কার্ডে সবুজ মাথায় ইংরেজি + হিজরি + বাংলা তারিখ,
   পাঁচ ওয়াক্তের সারি, সূর্যোদয়/সূর্যাস্ত + সাহরি/ইফতার বাক্স,
   গোলাপি নিষিদ্ধ সময়ের বাক্স। সব হিসাব লোকাল (prayer.ts)। */

const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const BN_DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার']
const BENGALI_MONTHS = ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র']
const BENGALI_LEN = [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30, 30]
const bn = (n: number | string) => bnDigits(String(n))

/* সংশোধিত বাংলা ক্যালেন্ডার: বছর শুরু ১৪ এপ্রিল (১ বৈশাখ);
   ফাল্গুন ৩১ দিন হয় যে বাংলা বছরের ফাল্গুনে অধিবর্ষের ফেব্রুয়ারি পড়ে। */
export function bengaliDate(d: Date): { d: number; m: number; y: number } {
  const gy = d.getFullYear()
  const newYear = new Date(gy, 3, 14) // ১৪ এপ্রিল
  const by = d >= newYear ? gy - 593 : gy - 594
  const start = new Date(by + 593, 3, 14)
  let rest = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86400000)
  const leap = ((by + 594) % 4 === 0 && (by + 594) % 100 !== 0) || (by + 594) % 400 === 0
  const lens = BENGALI_LEN.slice()
  if (leap) lens[10] = 31
  let m = 0
  while (m < 11 && rest >= lens[m]) { rest -= lens[m]; m++ }
  return { d: rest + 1, m, y: by }
}

const selCls = 'flex-1 border border-slate-300 rounded-xl px-3 py-2.5 bg-white font-bold text-slate-800 outline-none'

export default function PrayerCalendar({ loc }: { loc: Loc }) {
  const today = new Date()
  const [y, setY] = useState(today.getFullYear())
  const [m, setM] = useState(today.getMonth())
  const adj = getAdj()
  const asr = getAsr()

  const days = useMemo(() => {
    const n = new Date(y, m + 1, 0).getDate()
    return Array.from({ length: n }, (_, i) => {
      const d = new Date(y, m, i + 1)
      const t: any = prayerTimes(d, loc, asr, adj)
      return { d, t }
    })
  }, [y, m, loc, asr, adj])

  const years = [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]

  async function shareDay(d: Date, t: any) {
    const h = hijri(d)
    const text =
      `${bn(d.getDate())} ${BN_MONTHS[d.getMonth()]} ${bn(d.getFullYear())} — ফজর ${hm(t.fajr, loc.tz)}, যোহর ${hm(t.dhuhr, loc.tz)}, ` +
      `আসর ${hm(t.asr, loc.tz)}, মাগরিব ${hm(t.maghrib, loc.tz)}, এশা ${hm(t.isha, loc.tz)} (${loc.name})`
    try {
      if ((navigator as any).share) await (navigator as any).share({ text })
      else await navigator.clipboard.writeText(text)
    } catch {}
    void h
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <select className={selCls} value={m} onChange={e => setM(Number(e.target.value))} aria-label="মাস">
          {BN_MONTHS.map((n, i) => <option key={n} value={i}>{n}</option>)}
        </select>
        <select className={selCls} value={y} onChange={e => setY(Number(e.target.value))} aria-label="বছর">
          {years.map(yy => <option key={yy} value={yy}>{bn(yy)}</option>)}
        </select>
      </div>
      <p className="text-xs text-gray-500 -mt-2">স্থান: {loc.name} · সময় গাণিতিক হিসাবে (হানাফি আসর)</p>

      {days.map(({ d, t }) => {
        const isToday = d.toDateString() === today.toDateString()
        const h = hijri(d)
        const bg = bengaliDate(d)
        const M = 60000
        const forb: [string, number, number][] = [
          ['সকাল', t.sunrise, t.sunrise + 15 * M],
          ['দুপুর', t.dhuhr - 10 * M, t.dhuhr],
          ['সন্ধ্যা', t.maghrib - 15 * M, t.maghrib],
        ]
        return (
          <article key={d.getDate()} className={'rounded-3xl overflow-hidden bg-white border ' + (isToday ? 'border-transparent shadow-[0_0_0_2.5px_#6349EB,0_18px_36px_-16px_rgba(99,73,235,.45)]' : 'border-slate-200/70 shadow-sm')}>
            <header className="px-4 py-3 text-white text-center relative"
              style={{ background: 'linear-gradient(135deg,#0E8A46,#0A6B37)' }}>
              <p className="font-extrabold text-[15px]">
                {bn(String(d.getDate()).padStart(2, '0'))} {BN_MONTHS[d.getMonth()]}, {bn(d.getFullYear())} - {BN_DAYS[d.getDay()]}
                {isToday && <span className="ml-2 align-middle text-[10px] bg-white text-green-800 font-extrabold px-2 py-0.5 rounded-full">আজ</span>}
              </p>
              <p className="text-[12px] opacity-90 mt-0.5">
                {bn(h.d)} {HIJRI_BN[h.m - 1]}, {bn(h.y)} হিজরি • {bn(bg.d)} {BENGALI_MONTHS[bg.m]}, {bn(bg.y)}
              </p>
              <button type="button" aria-label="শেয়ার" onClick={() => shareDay(d, t)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Ic i={Share2} s={15} />
              </button>
            </header>

            <div className="px-3.5 pt-3">
              <div className="grid grid-cols-5 text-center rounded-2xl bg-slate-50 border border-slate-100 py-2.5">
                {([['ফজর', t.fajr], ['যুহর', t.dhuhr], ['আসর', t.asr], ['মাগরিব', t.maghrib], ['ইশা', t.isha]] as [string, number][]).map(([n, v]) => (
                  <div key={n}>
                    <p className="text-[11px] text-slate-500 font-semibold">{n}</p>
                    <p className="text-[15px] font-extrabold text-slate-800 tabular-nums">{hm(v, loc.tz)}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-2.5">
                <div className="grid grid-cols-2 text-center rounded-2xl bg-slate-50 border border-slate-100 py-2">
                  <div><p className="text-[11px] text-slate-500 font-semibold">সূর্যোদয়</p><p className="font-extrabold text-slate-800 tabular-nums">{hm(t.sunrise, loc.tz)}</p></div>
                  <div><p className="text-[11px] text-slate-500 font-semibold">সূর্যাস্ত</p><p className="font-extrabold text-slate-800 tabular-nums">{hm(t.maghrib, loc.tz)}</p></div>
                </div>
                <div className="grid grid-cols-2 text-center rounded-2xl bg-slate-50 border border-slate-100 py-2">
                  <div><p className="text-[11px] text-slate-500 font-semibold">সাহরি</p><p className="font-extrabold text-slate-800 tabular-nums">{hm(t.fajr, loc.tz)}</p></div>
                  <div><p className="text-[11px] text-slate-500 font-semibold">ইফতার</p><p className="font-extrabold text-slate-800 tabular-nums">{hm(t.maghrib, loc.tz)}</p></div>
                </div>
              </div>

              <p className="font-extrabold text-slate-800 mt-3.5 mb-2 text-[14px]">সালাতের নিষিদ্ধ সময়</p>
              <div className="grid grid-cols-3 gap-2.5 pb-3.5">
                {forb.map(([n, a, b]) => (
                  <div key={n} className="rounded-2xl bg-rose-50 text-center py-2 px-1">
                    <p className="text-[11px] text-rose-400 font-semibold">{n}</p>
                    <p className="text-[12.5px] font-extrabold text-rose-700 tabular-nums">{hm(a, loc.tz)} - {hm(b, loc.tz)}</p>
                  </div>
                ))}
              </div>
            </div>
          </article>
        )
      })}
      <p className="text-[11px] text-gray-400 text-center">হিজরি ও বাংলা তারিখ গাণিতিক হিসাবে — চাঁদ দেখা ও সরকারি ঘোষণায় ১ দিন ফারাক হতে পারে।</p>
    </div>
  )
}
