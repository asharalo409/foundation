import { useEffect, useState } from 'react'
import { CalendarDays, DollarSign, BookOpen, AlertTriangle, ExternalLink, MoonStar } from 'lucide-react'
import { Ic } from './UI'

// হোমপেজের অতিরিক্ত লাইভ অংশসমূহ: সরকারি ছুটি, মুদ্রার রেট,
// প্রতিদিনের আয়াত ও হাদিস, সাম্প্রতিক ভূমিকম্পের তথ্য।

const bnNum = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const VIOLET = '#AF50FF'

function agoText(ts: number): string {
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000))
  if (mins < 1) return 'এইমাত্র'
  if (mins < 60) return bnNum(mins) + ' মিনিট আগে'
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return bnNum(hrs) + ' ঘণ্টা আগে'
  return bnNum(Math.floor(hrs / 24)) + ' দিন আগে'
}

function SectionHead({ icon, tag, title, badge }: { icon: any; tag: string; title: string; badge?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: VIOLET + '1a', color: VIOLET }}>
          <Ic i={icon} s={22} />
        </span>
        <div>
          <p className="text-xs font-bold" style={{ color: VIOLET }}>{tag}</p>
          <h2 className="text-lg lg:text-[22px] font-extrabold tracking-tight text-slate-900 leading-snug">{title}</h2>
        </div>
      </div>
      {badge && (
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
          style={{ background: VIOLET + '14', color: '#7c3aed' }}>{badge}</span>
      )}
    </div>
  )
}

// ── ১. সরকারি ছুটি ────────────────────────────────────────────────
interface HolidayItem { date: string; nameBn: string; nameEn: string }

export function HolidaySection() {
  const [items, setItems] = useState<HolidayItem[] | null>(null)
  const [sample, setSample] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('/api/holidays')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('holidays'))))
      .then(j => {
        if (!alive) return
        const today = new Date().toLocaleDateString('en-CA')
        const upcoming = (j.items || []).filter((h: HolidayItem) => h.date >= today).slice(0, 6)
        setItems(upcoming)
        setSample(!!j.sample)
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])

  if (failed) return null
  const daysLeft = (date: string) => {
    const a = new Date(new Date().toLocaleDateString('en-CA') + 'T00:00:00').getTime()
    const b = new Date(date + 'T00:00:00').getTime()
    return Math.round((b - a) / 86400000)
  }

  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-3.5">
      <SectionHead icon={CalendarDays} tag="সরকারি ছুটি" title="আসন্ন সরকারি ছুটি"
        badge={items ? (sample ? 'সংরক্ষিত তালিকা' : 'সূত্র: Nager.Date') : undefined} />
      {!items && (
        <div className="space-y-2">
          <div className="lp-sk rounded-xl h-12" />
          <div className="lp-sk rounded-xl h-12" />
          <p className="text-xs text-slate-400 text-center pt-1">ছুটির তালিকা লোড হচ্ছে…</p>
        </div>
      )}
      {items && items.length === 0 && (
        <p className="text-sm text-slate-500 text-center py-2">সামনে কোনো সরকারি ছুটির তথ্য পাওয়া যায়নি।</p>
      )}
      {items && items.length > 0 && (
        <div className="divide-y divide-slate-100">
          {items.map(h => {
            const d = daysLeft(h.date)
            const dt = new Date(h.date + 'T12:00:00')
            return (
              <div key={h.date + h.nameEn} className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-0">
                <span className="w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 text-white"
                  style={{ background: 'linear-gradient(150deg,#C77DFF,#AF50FF)' }}>
                  <span className="text-base font-extrabold leading-none">{bnNum(dt.getDate())}</span>
                  <span className="text-[9px] font-semibold opacity-90">
                    {dt.toLocaleDateString('bn-BD', { month: 'short' })}
                  </span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-slate-800 leading-snug">{h.nameBn}</span>
                  <span className="block text-[11px] text-slate-400">
                    {dt.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                </span>
                <span className="text-[11px] font-bold px-2 py-1 rounded-full shrink-0"
                  style={{ background: d === 0 ? '#dc26261a' : VIOLET + '14', color: d === 0 ? '#dc2626' : '#7c3aed' }}>
                  {d === 0 ? 'আজ' : d === 1 ? 'কাল' : 'আর ' + bnNum(d) + ' দিন'}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {sample && (
        <p className="text-[11px] text-slate-400">দ্রষ্টব্য: লাইভ সূত্র না মেলায় নির্দিষ্ট তারিখের ছুটিগুলো দেখানো হচ্ছে; চাঁদ দেখার উপর নির্ভরশীল ছুটি (ঈদ ইত্যাদি) এতে নাও থাকতে পারে।</p>
      )}
    </section>
  )
}

// ── ২. ডলার-টাকার লাইভ রেট ───────────────────────────────────────
export function FxCard() {
  const [rates, setRates] = useState<Record<string, number> | null>(null)
  const [updated, setUpdated] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('https://open.er-api.com/v6/latest/USD')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('fx'))))
      .then(j => {
        if (!alive) return
        if (j && j.rates && j.rates.BDT) {
          setRates(j.rates)
          setUpdated(j.time_last_update_utc || '')
        } else setFailed(true)
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])

  if (failed) return null
  const bdt = rates?.BDT || 0
  const per = (code: string) => (rates && rates[code] ? bdt / rates[code] : 0)
  const fmt = (n: number) => n ? '৳' + n.toLocaleString('bn-BD', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '…'
  const others: [string, string][] = [['SAR', 'সৌদি রিয়াল'], ['AED', 'দিরহাম'], ['KWD', 'কুয়েতি দিনার'], ['MYR', 'রিঙ্গিত'], ['GBP', 'পাউন্ড']]

  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-3.5">
      <SectionHead icon={DollarSign} tag="লাইভ মুদ্রা রেট" title="আজকের ডলার-টাকার রেট"
        badge={rates ? 'সূত্র: ExchangeRate-API' : undefined} />
      {!rates && (
        <div className="space-y-2">
          <div className="lp-sk rounded-xl h-16" />
          <p className="text-xs text-slate-400 text-center pt-1">রেট লোড হচ্ছে…</p>
        </div>
      )}
      {rates && (
        <>
          <div className="flex items-end gap-2 flex-wrap">
            <p className="text-3xl font-extrabold tracking-tight text-slate-900">১ ডলার = {fmt(bdt)}</p>
            <p className="text-xs text-slate-400 pb-1.5">আন্তঃব্যাংক রেট · ব্যাংক/বিকাশে কিছুটা কম-বেশি হতে পারে</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {others.map(([code, label]) => (
              <span key={code} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-slate-50 border border-slate-200/70 text-slate-600">
                ১ {label} = <b className="text-slate-900">{fmt(per(code))}</b>
              </span>
            ))}
          </div>
          {updated && <p className="text-[11px] text-slate-400">সর্বশেষ হালনাগাদ: {new Date(updated).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
        </>
      )}
    </section>
  )
}

// ── ৪. প্রতিদিনের আয়াত ও হাদিস ───────────────────────────────────
export const AYAT: { ar: string; bn: string; ref: string }[] = [
  { ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', bn: 'নিশ্চয়ই কষ্টের সাথেই স্বস্তি রয়েছে।', ref: 'সূরা আশ-শারহ, ৯৪:৬' },
  { ar: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', bn: 'জেনে রাখো, আল্লাহর জিকিরেই অন্তর প্রশান্ত হয়।', ref: 'সূরা আর-রাদ, ১৩:২৮' },
  { ar: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ', bn: 'যে আল্লাহর উপর ভরসা করে, তার জন্য তিনিই যথেষ্ট।', ref: 'সূরা আত-তালাক, ৬৫:৩' },
  { ar: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ', bn: 'নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সঙ্গে আছেন।', ref: 'সূরা আল-বাকারা, ২:১৫৩' },
  { ar: 'وَقُل رَّبِّ زِدْنِي عِلْمًا', bn: 'বলুন: হে আমার রব, আমার জ্ঞান বাড়িয়ে দিন।', ref: 'সূরা ত্বহা, ২০:১১৪' },
  { ar: 'إِنَّ اللَّهَ يُحِبُّ الْمُحْسِنِينَ', bn: 'নিশ্চয়ই আল্লাহ সৎকর্মশীলদের ভালোবাসেন।', ref: 'সূরা আল-বাকারা, ২:১৯৫' },
  { ar: 'وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ', bn: 'আমার রহমত সবকিছুকে পরিব্যাপ্ত করে আছে।', ref: 'সূরা আল-আরাফ, ৭:১৫৬' },
  { ar: 'وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ', bn: 'তোমরা যেখানেই থাকো, তিনি তোমাদের সঙ্গে আছেন।', ref: 'সূরা আল-হাদীদ, ৫৭:৪' },
  { ar: 'وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ', bn: 'আমার সফলতা তো কেবল আল্লাহর পক্ষ থেকেই।', ref: 'সূরা হূদ, ১১:৮৮' },
  { ar: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', bn: 'আমাদের জন্য আল্লাহই যথেষ্ট, তিনি কতই না উত্তম কার্যনির্বাহী।', ref: 'সূরা আলে ইমরান, ৩:১৭৩' },
  { ar: 'إِنَّ أَكْرَمَكُمْ عِندَ اللَّهِ أَتْقَاكُمْ', bn: 'তোমাদের মধ্যে আল্লাহর কাছে সবচেয়ে সম্মানিত সেই ব্যক্তি, যে সবচেয়ে বেশি তাকওয়াবান।', ref: 'সূরা আল-হুজুরাত, ৪৯:১৩' },
  { ar: 'وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ', bn: 'সৎকাজ ও তাকওয়ার ব্যাপারে তোমরা পরস্পরকে সাহায্য করো।', ref: 'সূরা আল-মায়িদা, ৫:২' },
  { ar: 'إِنَّمَا الْمُؤْمِنُونَ إِخْوَةٌ', bn: 'মুমিনরা তো পরস্পর ভাই ভাই।', ref: 'সূরা আল-হুজুরাত, ৪৯:১০' },
  { ar: 'إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ', bn: 'কোনো জাতি নিজেদের অবস্থা না বদলালে আল্লাহ তাদের অবস্থা বদলান না।', ref: 'সূরা আর-রাদ, ১৩:১১' },
]

export const HADITH: { bn: string; ref: string }[] = [
  { bn: 'তোমাদের মধ্যে সর্বোত্তম সেই ব্যক্তি, যে কুরআন শেখে ও শেখায়।', ref: 'সহীহ বুখারী, ৫০২৭' },
  { bn: 'সকল কাজ নিয়তের উপর নির্ভরশীল, আর প্রত্যেকের জন্য তাই, যার সে নিয়ত করে।', ref: 'সহীহ বুখারী, ১' },
  { bn: 'যে ব্যক্তি কোনো মুসলিমের দুনিয়ার একটি কষ্ট দূর করে দেয়, আল্লাহ কিয়ামতের দিন তার একটি কষ্ট দূর করে দেবেন।', ref: 'সহীহ মুসলিম, ২৬৯৯' },
  { bn: 'পবিত্রতা ঈমানের অঙ্গ।', ref: 'সহীহ মুসলিম, ২২৩' },
  { bn: 'তোমাদের কেউ ততক্ষণ পূর্ণ মুমিন হতে পারবে না, যতক্ষণ না সে নিজের জন্য যা পছন্দ করে, তার ভাইয়ের জন্যও তা পছন্দ করে।', ref: 'সহীহ বুখারী, ১৩' },
  { bn: 'যে আল্লাহ ও আখিরাতের প্রতি ঈমান রাখে, সে যেন ভালো কথা বলে অথবা চুপ থাকে।', ref: 'সহীহ বুখারী, ৬০১৮' },
  { bn: 'ইসলামের উত্তম কাজ হলো খাদ্য খাওয়ানো এবং পরিচিত-অপরিচিত সবাইকে সালাম দেওয়া।', ref: 'সহীহ বুখারী, ১২' },
  { bn: 'জ্ঞান অর্জন করা প্রত্যেক মুসলিমের উপর ফরজ।', ref: 'সুনান ইবনে মাজাহ, ২২৪' },
  { bn: 'দয়ালুদের প্রতি পরম দয়ালু আল্লাহ দয়া করেন; তোমরা পৃথিবীবাসীর প্রতি দয়া করো, আকাশের অধিপতি তোমাদের প্রতি দয়া করবেন।', ref: 'সুনান আত-তিরমিযী, ১৯২৪' },
  { bn: 'মুসলিম সেই ব্যক্তি, যার জিহ্বা ও হাত থেকে অন্য মুসলিমগণ নিরাপদ থাকে।', ref: 'সহীহ বুখারী, ১০' },
  { bn: 'তোমাদের মধ্যে সেরা সেই ব্যক্তি, যার আচরণ সবচেয়ে সুন্দর।', ref: 'সহীহ বুখারী, ৩৫৫৯' },
  { bn: 'তোমার ভাইয়ের দিকে হাসিমুখে তাকানোও তোমার জন্য সদকা।', ref: 'সুনান আত-তিরমিযী, ১৯৫৬' },
  { bn: 'যে ব্যক্তি জ্ঞান অর্জনের পথে বের হয়, আল্লাহ তার জন্য জান্নাতের পথ সহজ করে দেন।', ref: 'সহীহ মুসলিম, ২৬৯৯' },
  { bn: 'যে ছোটদের প্রতি দয়া করে না এবং বড়দের মর্যাদা বোঝে না, সে আমাদের অন্তর্ভুক্ত নয়।', ref: 'সুনান আত-তিরমিযী, ১৯১৯' },
]

export function DailyVerse() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 0)
  const doy = Math.floor((now.getTime() - start.getTime()) / 86400000)
  const ayat = AYAT[doy % AYAT.length]
  const hadith = HADITH[doy % HADITH.length]
  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-4">
      <SectionHead icon={BookOpen} tag="প্রতিদিনের আয়াত ও হাদিস" title="আজকের আয়াত ও হাদিস" />
      <div className="rounded-2xl p-4 space-y-2" style={{ background: 'linear-gradient(160deg,#1B0B33,#2A1150)', color: '#fff' }}>
        <p className="text-[11px] font-bold" style={{ color: '#C77DFF' }}>আল-কুরআন</p>
        <p dir="rtl" className="text-xl leading-loose text-right" style={{ fontFamily: "'Amiri Quran', serif" }}>{ayat.ar}</p>
        <p className="text-sm leading-relaxed opacity-95">“{ayat.bn}”</p>
        <p className="text-[11px] opacity-70">— {ayat.ref}</p>
      </div>
      <div className="rounded-2xl p-4 space-y-1.5 bg-slate-50 border border-slate-200/70">
        <p className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: VIOLET }}>
          <MoonStar className="w-3.5 h-3.5" /> হাদিস
        </p>
        <p className="text-sm leading-relaxed text-slate-800">“{hadith.bn}”</p>
        <p className="text-[11px] text-slate-400">— {hadith.ref}</p>
      </div>
      <p className="text-[11px] text-slate-400 text-center">প্রতিদিন নতুন আয়াত ও হাদিস এখানে অটো বদলে যায়।</p>
    </section>
  )
}

// ── ১০. দুর্যোগের লাইভ তথ্য (ভূমিকম্প) ────────────────────────────
interface Quake { mag: number; place: string; time: number; url: string; regional: boolean }

export function DisasterSection() {
  const [quakes, setQuakes] = useState<Quake[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('usgs'))))
      .then(j => {
        if (!alive) return
        const feats: any[] = j.features || []
        const map = (f: any): Quake => {
          const [lng, lat] = f.geometry?.coordinates || [0, 0]
          return {
            mag: f.properties?.mag || 0,
            place: f.properties?.place || '',
            time: f.properties?.time || 0,
            url: f.properties?.url || 'https://earthquake.usgs.gov/earthquakes/map/',
            regional: lat >= 5 && lat <= 40 && lng >= 60 && lng <= 100,
          }
        }
        const all = feats.map(map)
        const regional = all.filter(q => q.regional).sort((a, b) => b.time - a.time)
        const big = all.filter(q => q.mag >= 6).sort((a, b) => b.time - a.time)
        const merged = [...regional]
        for (const q of big) if (!merged.includes(q)) merged.push(q)
        setQuakes(merged.slice(0, 5))
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])

  if (failed || (quakes && quakes.length === 0)) return null
  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-3.5">
      <SectionHead icon={AlertTriangle} tag="দুর্যোগ তথ্য" title="সাম্প্রতিক ভূমিকম্প (লাইভ)"
        badge={quakes ? 'সূত্র: USGS' : undefined} />
      {!quakes && (
        <div className="space-y-2">
          <div className="lp-sk rounded-xl h-12" />
          <div className="lp-sk rounded-xl h-12" />
          <p className="text-xs text-slate-400 text-center pt-1">ভূমিকম্পের তথ্য লোড হচ্ছে…</p>
        </div>
      )}
      {quakes && quakes.length > 0 && (
        <div className="divide-y divide-slate-100">
          {quakes.map((q, i) => (
            <a key={q.url + i} href={q.url} target="_blank" rel="noopener noreferrer"
              className="group flex items-center gap-3 py-2.5 first:pt-1 last:pb-0">
              <span className="w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 text-white"
                style={{ background: q.mag >= 6 ? '#dc2626' : q.mag >= 5 ? '#f59e0b' : '#64748b' }}>
                <span className="text-sm font-extrabold leading-none">{bnNum(Number(q.mag.toFixed(1)))}</span>
                <span className="text-[8px] font-semibold opacity-90">মাত্রা</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-800 leading-snug group-hover:text-[#7c3aed] transition-colors">{q.place}</span>
                <span className="block text-[11px] text-slate-400">
                  {q.regional ? 'আমাদের অঞ্চলে' : 'বিশ্বে বড় ভূমিকম্প'} • {agoText(q.time)}
                </span>
              </span>
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-300 group-hover:text-[#AF50FF] transition-colors" />
            </a>
          ))}
        </div>
      )}
      <p className="text-[11px] text-slate-400">গত ৭ দিনে ৪.৫+ মাত্রার ভূমিকম্পসমূহ (USGS)। সরকারি সতর্কতার জন্য আবহাওয়া অধিদপ্তর ও দুর্যোগ ব্যবস্থাপনা অধিদপ্তরের তথ্যই চূড়ান্ত।</p>
    </section>
  )
}
