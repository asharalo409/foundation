import { useEffect, useState } from 'react'
import { AlarmClock, Baby, BookOpen, Bookmark, Calculator, CalendarDays, ClipboardCheck, Compass, GraduationCap, HandHeart, Headphones, HelpCircle, Landmark, ListChecks, MapPin, MoonStar, ScrollText, Sparkles, Star, Sun, Target } from 'lucide-react'
import { IIco } from './IslamIcons'
import { dayInfo, status, dateKey, hm, hms, getLog, toggleLog } from './salat'
import { PN, bnDigits, hijri, HIJRI_BN, setLoc } from './prayer'
import Fold from './Fold'
import Books from './Books'
import { wdesc } from './weatherData'
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Library } from 'lucide-react'
import type { Loc } from './prayer'
import { getCfg } from './alarm'
import { Qibla, Tasbih, Amol, Zakat } from './IslamicTools'
import AlarmPanel from './AlarmPanel'
import Quran from './Quran'
import Tilawat from './Tilawat'
import HafeziQuran from './HafeziQuran'
import Hadith from './Hadith'
import DayCard from './DayCard'
import { Sheet, LocBody, Roza, Tracker } from './IslamicViews'
import RamadanCountdown from './RamadanCountdown'
import IslamicQuiz from './IslamicQuiz'
import PrayerCalendar from './PrayerCalendar'
import { TileGrid, DrillHead } from './TileGrid'
import type { Tile } from './TileGrid'
import { Dua, AsmaUlHusna, NamazShikkha, Sunnah, ImportantDays, IslamicNames, MosqueFinder, HajjGuide, Bookmarks } from './IslamicExtra'
import { Ic } from './UI'
import { useSubBack } from './subnav'
import { PinButton } from './Favs'
import { getOrder, setOrder, applyOrder, takeDeepLink } from './favs'
import { playSound } from './sound'

const T = (key: string, label: string, Icon: any, bg: string, fg: string): Tile => ({
  key, label, icon: <Ic i={Icon} s={22} />, bg, fg,
})

/* ছোট টাইল গ্রিড — বিভাগ অনুযায়ী সাজানো (রেফারেন্স ইসলামিক অ্যাপের ধাঁচ) */
const TILE_SECTIONS: { title: string; tiles: Tile[] }[] = [
  {
    title: 'নামাজ ও সময়',
    tiles: [
      T('tracker', 'নামাজ ট্র্যাকার', ClipboardCheck, '#6349EB12', '#6349EB'),
      T('calendar', 'ক্যালেন্ডার', CalendarDays, '#0ea5e912', '#0284c7'),
      T('roza', 'রোযা', MoonStar, '#f59e0b14', '#d97706'),
      T('alarm', 'অ্যালার্ম', AlarmClock, '#dc262612', '#dc2626'),
    ],
  },
  {
    title: 'কুরআন ও হাদিস',
    tiles: [
      T('quran', 'কুরআন', BookOpen, '#05966912', '#059669'),
      T('tilawat', 'কুরআন তেলাওয়াত', Headphones, '#0d948812', '#0f766e'),
      T('hafezi', 'হাফেজি কুরআন', BookOpen, '#0d948812', '#0f766e'),
      T('hadith', 'হাদিস', ScrollText, '#7c3aed12', '#7c3aed'),
      T('books', 'কিতাব', Library, '#0ea5e912', '#0284c7'),
      T('dua', 'দোয়া', HandHeart, '#db277712', '#db2777'),
      T('asma', 'আসমাউল হুসনা', Sparkles, '#f59e0b14', '#d97706'),
      T('bookmarks', 'বুকমার্ক', Bookmark, '#6349EB12', '#6349EB'),
    ],
  },
  {
    title: 'ইবাদত ও আমল',
    tiles: [
      T('tasbih', 'তাসবীহ', Target, '#05966912', '#059669'),
      T('amol', 'আমল ট্র্যাকার', ListChecks, '#0ea5e912', '#0284c7'),
      T('qibla', 'কিবলা', Compass, '#dc262612', '#dc2626'),
      T('zakat', 'যাকাত', Calculator, '#f59e0b14', '#d97706'),
      T('namaz', 'নামাজ শিক্ষা', GraduationCap, '#6349EB12', '#6349EB'),
      T('sunnah', 'সুন্নাহ', Sun, '#ea580c12', '#ea580c'),
      T('quiz', 'তালীম কুইজ', HelpCircle, '#7c3aed12', '#7c3aed'),
    ],
  },
  {
    title: 'তথ্য ও সেবা',
    tiles: [
      T('hajj', 'হজ্জ ও উমরা', Landmark, '#0d948812', '#0f766e'),
      T('mosque', 'মসজিদ খুঁজি', MapPin, '#05966912', '#059669'),
      T('names', 'ইসলামিক নাম', Baby, '#db277712', '#db2777'),
      T('days', 'গুরুত্বপূর্ণ দিন', Star, '#f59e0b14', '#d97706'),
    ],
  },
]

const TITLES: Record<string, string> = {
  tracker: 'নামাজের ট্র্যাকার',
  roza: 'রোজা (সাহরি ও ইফতার)',
  qibla: 'কিবলা',
  tasbih: 'তসবিহ',
  amol: 'আমল ট্র্যাকার',
  zakat: 'জাকাত ক্যালকুলেটর',
  hadith: 'হাদিস',
  quiz: 'ইসলামিক কুইজ',
  calendar: 'নামাজের ক্যালেন্ডার',
  dua: 'প্রতিদিনের দোয়া',
  asma: 'আসমাউল হুসনা',
  namaz: 'নামাজ শিক্ষা',
  sunnah: 'দৈনন্দিন সুন্নাহ',
  days: 'গুরুত্বপূর্ণ ইসলামিক দিন',
  names: 'ইসলামিক নাম',
  mosque: 'কাছের মসজিদ',
  hajj: 'হজ্জ ও উমরা গাইড',
  bookmarks: 'আমার বুকমার্ক',
  tilawat: 'কুরআন তেলাওয়াত',
  books: 'কিতাবখানা',
}

const STARS: [number, number, number, number][] = [
  [10, 18, 2, 0],
  [22, 8, 1.5, 0.6],
  [35, 24, 2, 1.2],
  [48, 10, 1.5, 0.3],
  [60, 20, 2, 0.9],
  [72, 7, 1.5, 1.5],
  [18, 34, 1.5, 0.4],
  [85, 28, 2, 1.1],
  [92, 14, 1.5, 0.7],
  [5, 6, 1.5, 1.8],
]

/* ── জীবন্ত আকাশ ──────────────────────────────────────────────
   আসল ঘড়ি + আজকের ওয়াক্তের সময় ধরে আকাশের রঙ ধাপে ধাপে বদলায়:
   ফজরে নরম কমলা আভা, দিনে উজ্জ্বল নীল, আসরে সোনালি, মাগরিবে গোধূলি,
   রাতে গভীর নেভি + তারা। সূর্য দিনের বৃত্তচাপ ধরে হাঁটে (সূর্যোদয়→
   সূর্যাস্ত), চাঁদ রাতের বৃত্তচাপ ধরে (এশা→পরের ফজর)। */
type RGB = [number, number, number]
const _lerp = (a: number, b: number, f: number) => a + (b - a) * f
const _mix = (c1: RGB, c2: RGB, f: number): RGB => [_lerp(c1[0], c2[0], f), _lerp(c1[1], c2[1], f), _lerp(c1[2], c2[2], f)]
const _css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`

type SkyFrame = { top: RGB; mid: RGB; bot: RGB; night: number }
const SKY_KEYS: { at: string; fr: SkyFrame }[] = [
  { at: 'fajr', fr: { top: [18, 36, 74], mid: [64, 92, 140], bot: [238, 154, 92], night: 0.8 } },
  { at: 'sunrise', fr: { top: [42, 105, 176], mid: [116, 178, 219], bot: [255, 214, 150], night: 0.15 } },
  { at: 'dhuhr', fr: { top: [3, 105, 161], mid: [56, 169, 224], bot: [191, 230, 247], night: 0 } },
  { at: 'asr', fr: { top: [27, 99, 128], mid: [110, 168, 196], bot: [246, 199, 110], night: 0 } },
  { at: 'maghrib', fr: { top: [43, 29, 78], mid: [154, 63, 95], bot: [242, 140, 74], night: 0.4 } },
  { at: 'isha', fr: { top: [3, 18, 40], mid: [9, 45, 74], bot: [13, 74, 88], night: 1 } },
]

export function skyPhase(now: number, t: any, nextFajr: number): { bg: string; night: number; orb: { p: number; kind: 'sun' | 'moon' } } {
  const times = SKY_KEYS.map(k => Number(t[k.at]))
  const frames = [...SKY_KEYS.map(k => k.fr), SKY_KEYS[0].fr]
  const allTimes = [...times, nextFajr]
  let i = 0
  while (i < allTimes.length - 2 && now >= allTimes[i + 1]) i++
  const t0 = allTimes[i], t1 = allTimes[i + 1]
  const f = t1 > t0 ? Math.min(1, Math.max(0, (now - t0) / (t1 - t0))) : 0
  const top = _mix(frames[i].top, frames[i + 1].top, f)
  const mid = _mix(frames[i].mid, frames[i + 1].mid, f)
  const bot = _mix(frames[i].bot, frames[i + 1].bot, f)
  const night = _lerp(frames[i].night, frames[i + 1].night, f)
  const bg = `linear-gradient(180deg, ${_css(top)} 0%, ${_css(mid)} 55%, ${_css(bot)} 100%)`

  let orb: { p: number; kind: 'sun' | 'moon' }
  if (now >= t.sunrise && now <= t.maghrib) {
    orb = { p: (now - t.sunrise) / Math.max(1, t.maghrib - t.sunrise), kind: 'sun' }
  } else if (now >= t.isha) {
    orb = { p: (now - t.isha) / Math.max(1, nextFajr - t.isha), kind: 'moon' }
  } else if (now >= t.fajr && now < t.sunrise) {
    orb = { p: 0.06 * ((now - t.fajr) / Math.max(1, t.sunrise - t.fajr)), kind: 'sun' }
  } else if (now > t.maghrib && now < t.isha) {
    orb = { p: 0.06 * ((now - t.maghrib) / Math.max(1, t.isha - t.maghrib)), kind: 'moon' }
  } else {
    orb = { p: Math.min(1, Math.max(0, (now - t.isha) / Math.max(1, nextFajr - t.isha))), kind: 'moon' }
  }
  return { bg, night, orb }
}

function Sky({ nightF }: { nightF: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ opacity: nightF, transition: 'opacity 1s' }}>
      {STARS.map(([l, t, s, d], i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{
            left: l + '%',
            top: t + '%',
            width: s,
            height: s,
            animation: `isl-tw 3s ${d}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

/* ছোট লাইভ আবহাওয়া চিপ — Open-Meteo (কী-ছাড়া), ~৩০ মিনিট ক্যাশ;
   অফলাইনে/ব্যর্থ হলে নীরবে অদৃশ্য থাকে */
function useWxChip(loc: Loc): { temp: number; code: number } | null {
  const [wx, setWx] = useState<{ temp: number; code: number } | null>(() => {
    try {
      const c = JSON.parse(localStorage.getItem('isl-wx-v1') || 'null')
      return c && c.name === loc.name ? { temp: c.temp, code: c.code } : null
    } catch { return null }
  })
  useEffect(() => {
    let dead = false
    try {
      const c = JSON.parse(localStorage.getItem('isl-wx-v1') || 'null')
      if (c && c.name === loc.name && Date.now() - c.at < 30 * 60000) { setWx({ temp: c.temp, code: c.code }); return }
    } catch {}
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lng}&current=temperature_2m,weather_code&timezone=auto`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('wx'))))
      .then(j => {
        if (dead) return
        const temp = Number(j?.current?.temperature_2m)
        const code = Number(j?.current?.weather_code)
        if (!isFinite(temp)) return
        setWx({ temp, code })
        try { localStorage.setItem('isl-wx-v1', JSON.stringify({ at: Date.now(), name: loc.name, temp, code })) } catch {}
      })
      .catch(() => {})
    return () => { dead = true }
  }, [loc.name, loc.lat, loc.lng])
  return wx
}

function Gauge({ pct, name, label, time, sub, orb }: any) {
  const C = 150
  const R = 112
  const A0 = 135
  const SW = 270
  const p = Math.min(1, Math.max(0, pct || 0))

  const pt = (a: number): [number, number] => [
    C + R * Math.cos((a * Math.PI) / 180),
    C + R * Math.sin((a * Math.PI) / 180),
  ]

  const d = (a1: number, a2: number) => {
    const [x1, y1] = pt(a1)
    const [x2, y2] = pt(a2)

    return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 ${
      a2 - a1 > 180 ? 1 : 0
    } 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
  }

  const aEnd = A0 + SW * p
  const [tx, ty] = pt(aEnd)

  return (
    <div className="relative mx-auto" style={{ width: 300, height: 250 }}>
      <svg
        width="300"
        height="250"
        viewBox="0 0 300 250"
        className="absolute inset-0"
      >
        <defs>
          <linearGradient id="isl-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset="1" stopColor="#ffffff" />
          </linearGradient>
          <radialGradient id="isl-sun" cx="0.4" cy="0.4" r="0.8">
            <stop offset="0" stopColor="#fff7c2" />
            <stop offset="0.65" stopColor="#fcd34d" />
            <stop offset="1" stopColor="#f59e0b" />
          </radialGradient>
          <radialGradient id="isl-moon" cx="0.38" cy="0.38" r="0.85">
            <stop offset="0" stopColor="#fffbe6" />
            <stop offset="0.7" stopColor="#f3e6b8" />
            <stop offset="1" stopColor="#d9c98f" />
          </radialGradient>
        </defs>

        <path
          d={d(A0, A0 + SW)}
          fill="none"
          stroke="rgba(255,255,255,.2)"
          strokeWidth="14"
          strokeLinecap="round"
        />

        {p > 0.004 && (
          <path
            d={d(A0, aEnd)}
            fill="none"
            stroke="url(#isl-g)"
            strokeWidth="14"
            strokeLinecap="round"
          />
        )}

        <circle cx={tx} cy={ty} r="15" fill="rgba(255,255,255,.25)" />
        <circle cx={tx} cy={ty} r="9" fill="#fff" />

        {/* সূর্য/চাঁদ — দিন/রাতের অতিবাহিত অংশ অনুযায়ী বৃত্তচাপে ভ্রমণ */}
        {orb && (() => {
          const [ox, oy] = pt(A0 + SW * Math.min(1, Math.max(0, orb.p)))
          return orb.kind === 'sun' ? (
            <g style={{ transition: 'all 1s linear' }}>
              <circle cx={ox} cy={oy} r="30" fill="rgba(255,205,80,.20)" />
              <circle cx={ox} cy={oy} r="22" fill="rgba(255,205,80,.35)" />
              <circle cx={ox} cy={oy} r="15" fill="url(#isl-sun)" stroke="rgba(255,255,255,.65)" strokeWidth="1.5" />
            </g>
          ) : (
            <g style={{ transition: 'all 1s linear' }}>
              <circle cx={ox} cy={oy} r="26" fill="rgba(255,246,200,.16)" />
              <circle cx={ox} cy={oy} r="13" fill="url(#isl-moon)" stroke="rgba(255,255,255,.5)" strokeWidth="1.2" />
              <circle cx={ox - 5} cy={oy - 3} r="2.2" fill="rgba(160,140,80,.35)" />
              <circle cx={ox + 4} cy={oy + 5} r="1.6" fill="rgba(160,140,80,.3)" />
            </g>
          )
        })()}
      </svg>

      <div className="absolute inset-x-0 text-center" style={{ top: 92 }}>
        <p className="text-2xl font-bold leading-tight">{name}</p>
        <p className="text-sm opacity-85">{label}</p>
        <p className="text-3xl font-bold tabular-nums leading-tight">{time}</p>
        {sub && <p className="text-xs opacity-80 mt-1">{sub}</p>}
      </div>
    </div>
  )
}

function Ring({
  pct,
  accent,
  size = 64,
}: {
  pct: number
  accent: string
  size?: number
}) {
  const r = size / 2 - 5
  const c = 2 * Math.PI * r

  return (
    <span
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className="absolute inset-0"
        style={{ transform: 'rotate(-90deg)' }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accent + '33'}
          strokeWidth="5"
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>

      <span className="text-sm font-bold" style={{ color: accent }}>
        {bnDigits(String(Math.round(pct * 100)))}%
      </span>
    </span>
  )
}

const ISL_ORDER_KEY = 'islamic-order-v1'

export default function Islamic({ supabase, settings, isAdmin }: any) {
  const accent = settings?.theme_color || '#AF50FF'

  const [view, setView] = useState(() => takeDeepLink('open-islamic') || 'home')
  const [tileEdit, setTileEdit] = useState(false)
  const [tileOrder, setTileOrder] = useState<Record<string, string[]>>(() => getOrder(ISL_ORDER_KEY))

  function moveTile(section: string, key: string, dir: number) {
    const sec = TILE_SECTIONS.find(s => s.title === section)
    const cur = tileOrder[section] || (sec ? sec.tiles.map(t => t.key) : [])
    const i = cur.indexOf(key)
    const j = i + dir
    if (i < 0 || j < 0 || j >= cur.length) return
    const next = [...cur]
    ;[next[i], next[j]] = [next[j], next[i]]
    const all = { ...tileOrder, [section]: next }
    setTileOrder(all)
    setOrder(ISL_ORDER_KEY, all)
  }
  const orderedSections = TILE_SECTIONS.map(s => ({ ...s, tiles: applyOrder(s.tiles, tileOrder[s.title]) }))
  const [sheet, setSheet] = useState('')
  const [now, setNow] = useState(Date.now())
  const [, setRev] = useState(0)
  const [log, setLog] = useState(getLog())
  /* নামাজের তালিকা ও ক্যালেন্ডার — ডিফল্টে বন্ধ (ভাঁজ করা) */
  const [listOpen, setListOpen] = useState(false)
  const [calOpen, setCalOpen] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const bump = () => setRev(r => r + 1)
  useSubBack(view !== 'home', () => setView('home'))
  useSubBack(sheet !== '', () => setSheet(''))

  function openTile(k: string) {
    if (k === 'alarm') { setSheet('alarm'); return }
    setView(k)
  }

  const st = status(now)
  const info = dayInfo(st.day)
  const loc = info.loc
  const wx = useWxChip(loc)
  const L = info.list
  const dk = dateKey(st.day)
  const done = log[dk] || []

  function tick(key: string) {
    setLog(toggleLog(dk, key))
  }

  if (view === 'hafezi') {
    return <HafeziQuran accent={accent} onExit={() => setView('home')} />
  }

  if (view === 'quran') {
    return <Quran accent={accent} onExit={() => setView('home')} />
  }

  if (view === 'hadith') {
    return <Hadith accent={accent} onExit={() => setView('home')} />
  }

  if (view !== 'home') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <DrillHead title={TITLES[view] || ''} backLabel="ইসলামিক কর্নার" onBack={() => setView('home')} />
          </div>
          <PinButton id={'isl:' + view} />
        </div>

        {view === 'roza' && <Roza loc={loc} />}
        {view === 'qibla' && <Qibla loc={loc} />}
        {view === 'tasbih' && <Tasbih />}
        {view === 'amol' && <Amol />}
        {view === 'zakat' && <Zakat />}
        {view === 'quiz' && <IslamicQuiz />}
        {view === 'calendar' && <PrayerCalendar loc={loc} />}
        {view === 'dua' && <Dua />}
        {view === 'asma' && <AsmaUlHusna />}
        {view === 'namaz' && <NamazShikkha />}
        {view === 'sunnah' && <Sunnah />}
        {view === 'days' && <ImportantDays />}
        {view === 'names' && <IslamicNames />}
        {view === 'mosque' && <MosqueFinder />}
        {view === 'hajj' && <HajjGuide />}
        {view === 'bookmarks' && <Bookmarks />}
        {view === 'tilawat' && <Tilawat />}
        {view === 'books' && <Books />}

        {view === 'tracker' && (
          <Tracker
            log={log}
            now={now}
            accent={accent}
            onToggle={(d, k) => setLog(toggleLog(d, k))}
          />
        )}
      </div>
    )
  }

  const gap = st.mode === 'gap'
  const total = st.cur.end - st.cur.start
  const prog = total > 0 ? (now - st.cur.start) / total : 0
  const nameKey = gap ? st.next.key : st.cur.key
  const left = (gap ? st.next.start : st.cur.end) - now
  /* জীবন্ত আকাশ: আসল সময় + ওয়াক্ত ধরে রঙ/সূর্য-চাঁদ */
  const sky = skyPhase(now, info.t, info.list[4].end)

  const nd = new Date(now)
  const hj = hijri(nd)

  const dateLine =
    nd.toLocaleDateString('bn-BD', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }) +
    ' · ' +
    bnDigits(hj.d + ' ') +
    HIJRI_BN[hj.m - 1] +
    ' ' +
    bnDigits(String(hj.y))

  const alarmOn = getCfg().on

  const pill =
    'glass-3d rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 whitespace-nowrap'

  const pillBg = {
    background: 'rgba(255,255,255,.18)',
    backdropFilter: 'blur(6px)',
  }

  return (
    <div className="-mx-4 -mt-4 lg:mx-0 lg:mt-0 lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start">
      <style>{`
        @keyframes isl-tw {
          0%,100% { opacity: .25 }
          50% { opacity: 1 }
        }

        @keyframes isl-pulse {
          0% { box-shadow: 0 0 0 0 rgba(34,197,94,.6) }
          100% { box-shadow: 0 0 0 9px rgba(34,197,94,0) }
        }
      `}</style>

      <section
        className="sheen-host relative overflow-hidden text-white px-4 pt-5 pb-14"
        style={{
          background: sky.bg,
          borderRadius: '0 0 34px 34px',
          boxShadow: '0 30px 50px -20px rgba(4,40,24,.55), inset 0 -18px 30px rgba(0,0,0,.18), inset 0 1.5px 0 rgba(255,255,255,.35)',
        }}
      >
        <Sky nightF={sky.night} />

        <div className="relative">
          <p className="text-center text-xs opacity-90">{dateLine}</p>

          <Gauge
            pct={prog}
            orb={sky.orb}
            name={PN[nameKey]}
            label={gap ? 'শুরু হতে বাকি' : 'শেষ হতে বাকি'}
            time={hms(left)}
            sub={
              gap
                ? 'এখন কোনো ওয়াক্ত চলছে না'
                : 'এরপর: ' +
                  PN[st.next.key] +
                  ' · ' +
                  hm(st.next.start, loc.tz)
            }
          />

          <div className="flex flex-wrap justify-center gap-2">
            <button
              className={pill}
              style={pillBg}
              onClick={() => setSheet('loc')}
            >
              <IIco name="pin" size={16} />
              {loc.name}
            </button>

            <div className={pill} style={pillBg}>
              <IIco name="p-fajr" size={16} />
              {PN.sunrise}: {hm(info.t.sunrise, loc.tz)}
              <span className="opacity-40">|</span>
              <IIco name="p-maghrib" size={16} />
              সূর্যাস্ত: {hm(info.t.maghrib, loc.tz)}
            </div>

            {wx && (() => {
              const [wlabel, wkind] = wdesc(wx.code)
              const WIcon = wkind === 'clear' ? Sun : wkind === 'partly' ? CloudSun : wkind === 'rain' || wkind === 'drizzle' || wkind === 'heavy' ? CloudRain : wkind === 'thunder' ? CloudLightning : wkind === 'fog' ? CloudFog : Cloud
              return (
                <div className={pill} style={pillBg}>
                  <Ic i={WIcon} s={15} />
                  {loc.name}: {bnDigits(String(Math.round(wx.temp)))}° · {wlabel}
                </div>
              )
            })()}
          </div>
        </div>
      </section>

      <div className="px-4 mt-4 lg:px-0 lg:mt-0 space-y-4">
        <RamadanCountdown />

        <Fold
          title="নামাজের সময়সূচি"
          hint={(gap ? 'পরবর্তী ওয়াক্ত: ' : 'এখন চলছে: ') + PN[nameKey]}
          badge={bnDigits(String(done.length)) + '/৫'}
          color={accent}
          open={listOpen}
          onToggle={() => { playSound('tap'); setListOpen(!listOpen) }}
        >
          <div className="bg-white rounded-xl overflow-hidden border border-gray-100">
        {L.map(w => {
          const cur = st.mode === 'in' && st.cur.key === w.key
          const started = now >= w.start
          const passed = now >= w.end
          const ok = done.includes(w.key)

          return (
            <div
              key={w.key}
              className="flex items-center gap-3 px-4 py-3.5 border-b last:border-b-0 border-gray-100"
              style={cur ? { background: accent + '18' } : undefined}
            >
              <span style={{ color: cur ? accent : '#64748b' }}>
                <IIco
                  name={'p-' + w.key}
                  size={28}
                  tint={cur ? 0.35 : 0.16}
                />
              </span>

              <span className="flex-1 font-semibold">{PN[w.key]}</span>

              {cur && (
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    background: '#22c55e',
                    animation: 'isl-pulse 1.6s infinite',
                  }}
                />
              )}

              {!cur && passed && !ok && (
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ background: '#f59e0b' }}
                />
              )}

              <span className="text-sm tabular-nums text-gray-600">
                {hm(w.start, loc.tz)} - {hm(w.end, loc.tz)}
              </span>

              <button
                disabled={!started}
                onClick={() => tick(w.key)}
                aria-label="done"
                className="w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 disabled:opacity-40"
                style={
                  ok
                    ? {
                        background: accent,
                        borderColor: accent,
                        color: '#fff',
                      }
                    : { borderColor: '#cbd5e1' }
                }
              >
                {ok && <IIco name="check" size={15} stroke={3} />}
              </button>
            </div>
          )
        })}

        <div className="grid grid-cols-2 border-t border-gray-100">
          <button
            className="isl-action-btn py-3.5 flex items-center justify-center gap-2 font-semibold"
            onClick={() => setSheet('alarm')}
          >
            <IIco name="alarm" size={20} />
            অ্যালার্ম
            {alarmOn && (
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: '#22c55e' }}
              />
            )}
          </button>

          <button
            className="isl-action-btn py-3.5 flex items-center justify-center gap-2 font-semibold border-l border-gray-100"
            onClick={() => setSheet('cal')}
          >
            <IIco name="calendar" size={20} />
            ক্যালেন্ডার
          </button>
        </div>
          </div>

          <div className="flex gap-4 text-[11px] text-gray-500 justify-center pt-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#22c55e' }} />
              চলছে
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#f59e0b' }} />
              আদায় টিক দেওয়া নেই
            </span>
          </div>
        </Fold>

        <Fold
          title="দিনের ক্যালেন্ডার"
          hint="হিজরি ও বাংলা তারিখ, সাহরি-ইফতার, নিষিদ্ধ সময়"
          color={accent}
          open={calOpen}
          onToggle={() => { playSound('tap'); setCalOpen(!calOpen) }}
        >
          <DayCard loc={loc} accent={accent} />
        </Fold>
      </div>

      <div className="px-4 mt-4 space-y-4 lg:px-0 lg:mt-0 lg:col-span-2">
        <div className="card-3d bg-white p-4">
          <div className="flex items-center justify-between mb-3.5 gap-2">
            <p className="sec-head-3d">সব সেবা</p>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: accent + '14', color: accent }}>
                আজকের নামাজ {bnDigits(String(done.length))}/৫
              </span>
              <button type="button" onClick={() => { playSound('tap'); setTileEdit(!tileEdit) }}
                className={'px-3 py-1.5 rounded-full text-[11px] font-extrabold ' + (tileEdit ? 'text-white' : 'border')}
                style={tileEdit ? { background: accent } : { color: accent, borderColor: accent + '55' }}>
                {tileEdit ? '✓ শেষ' : '↕ সাজান'}
              </button>
            </span>
          </div>
          {tileEdit && <p className="text-[11px] text-gray-400 mb-2.5">↑ ↓ দিয়ে টাইল সাজান — ক্রম এই ফোনেই থেকে যাবে।</p>}
          <TileGrid sections={orderedSections} onOpen={openTile} edit={tileEdit} onMove={moveTile} />
        </div>

        <p className="text-[11px] text-gray-400 text-center pb-2">
          সময়গুলো গাণিতিক হিসাবে। স্থানীয় মসজিদের সূচির সাথে ফারাক থাকলে
          অ্যালার্ম বাটনের "সময় মিলান" ব্যবহার করুন।
        </p>
      </div>

      {sheet === 'alarm' && (
        <Sheet title="অ্যালার্ম ও সময়" onClose={() => setSheet('')}>
          <AlarmPanel
            supabase={supabase}
            settings={settings}
            isAdmin={isAdmin}
            onChange={bump}
          />
        </Sheet>
      )}

      {sheet === 'cal' && (
        <Sheet
          title="নামাজের ক্যালেন্ডার"
          wide
          onClose={() => setSheet('')}
        >
          <PrayerCalendar loc={loc} />
        </Sheet>
      )}

      {sheet === 'loc' && (
        <Sheet title="স্থান বাছুন" onClose={() => setSheet('')}>
          <LocBody
            loc={loc}
            onPick={(l: Loc) => {
              setLoc(l)
              bump()
              setSheet('')
            }}
          />
        </Sheet>
      )}
    </div>
  )
}
