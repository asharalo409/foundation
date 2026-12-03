import { useEffect, useState } from 'react'
import { Newspaper, CalendarDays, CircleDollarSign, CloudLightning, ChevronRight, ArrowLeft, Calculator, Clock, Wrench, Coins, Repeat, Sparkles, MoonStar, Wallet, HeartPulse, Type, Gamepad2, GraduationCap, Search, Image, Smartphone } from 'lucide-react'
import NewsSection from './NewsSection'
import VoiceSearchButton from './r5/voicesearch'
import { HolidaySection, FxCard, DisasterSection } from './HomeExtras'
import { Ic } from './UI'
import { feat } from './features'
import { playSound } from './sound'
import { MINI_TOOLS } from './MiniTools'
import { EXTRA_TOOLS } from './MiniTools2'
import { MORE_TOOLS } from './MiniTools3'
import { MORE_TOOLS_4 } from './MiniTools4'
import { MORE_TOOLS_5 } from './MiniTools5'
import { MORE_TOOLS_6 } from './MiniTools6'
import { BOOK_TOOL } from './Books'
import { AddToPackButton, PackEditor, usePackStore } from './PackManager'
import { favById } from './favs'
import { newPackId } from './toolPacks'
import type { ToolPack } from './toolPacks'
import { Globe, Package, Pencil, Plus } from 'lucide-react'

const ALL_TOOLS = [...MINI_TOOLS, ...EXTRA_TOOLS, ...MORE_TOOLS, ...MORE_TOOLS_4, ...MORE_TOOLS_5, ...MORE_TOOLS_6, BOOK_TOOL]
import { TileGrid, DrillHead } from './TileGrid'
import type { Tile } from './TileGrid'
import { useSubBack } from './subnav'
import { PinButton } from './Favs'
import { getOrder, setOrder, applyOrder, takeDeepLink } from './favs'

/* টুলস পেজ — MyCirkle-ধাঁচের সাজানো:
   প্রতিটি টুলের নাম + "আরও দেখুন", নিচে পাশাপাশি কার্ডে ছোট ঝলক।
   "আরও দেখুন" বা কার্ডে চাপ দিলে ওই টুলের ভেতরে ঢুকে তার সবকিছু দেখা যাবে। */
type ToolKey = 'news' | 'holidays' | 'fx' | 'disaster'

const bnNum = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const VIOLET = '#6349EB'

function agoBn(iso: string): string {
  const t = Date.parse(iso || '')
  if (Number.isNaN(t)) return ''
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000))
  if (mins < 1) return 'এইমাত্র'
  if (mins < 60) return bnNum(mins) + ' মিনিট আগে'
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return bnNum(hrs) + ' ঘণ্টা আগে'
  return bnNum(Math.floor(hrs / 24)) + ' দিন আগে'
}

function SectionShell({ title, onMore, children }: { title: string; onMore: () => void; children: any }) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-3 px-0.5">
        <h2 className="text-[17px] font-extrabold tracking-tight text-slate-900">{title}</h2>
        <button type="button" onClick={() => { playSound('tap'); onMore() }}
          className="flex items-center gap-0.5 text-[13px] font-bold shrink-0" style={{ color: VIOLET }}>
          আরও দেখুন <Ic i={ChevronRight} s={16} />
        </button>
      </div>
      {children}
    </section>
  )
}

const stripCls = 'flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 snap-x'
const cardCls = 'snap-start shrink-0 w-[228px] mint-card p-3.5 text-left prem-lift'

// ── সংবাদ ঝলক ────────────────────────────────────────────────
function NewsStrip({ open }: { open: () => void }) {
  const [items, setItems] = useState<any[] | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/news').then(r => (r.ok ? r.json() : Promise.reject(new Error('n'))))
      .then(j => { if (alive) setItems((j.items || []).slice(0, 8)) })
      .catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [])
  if (items && items.length === 0) return null
  return (
    <SectionShell title="সংবাদ" onMore={open}>
      <div className={stripCls}>
        {!items && [1, 2, 3].map(i => <div key={i} className="snap-start shrink-0 w-[228px] lp-sk rounded-2xl h-[132px]" />)}
        {items && items.map((n, i) => (
          <button key={n.link + i} type="button" onClick={() => { playSound('tap'); open() }} className={cardCls}>
            <span className="inline-block text-[10px] font-bold px-2 py-1 rounded-full mb-2"
              style={{ background: '#AF50FF14', color: '#7c3aed' }}>{n.source || 'সংবাদ'}</span>
            <span className="block text-[13.5px] font-bold leading-snug text-slate-800 line-clamp-3 min-h-[60px]">{n.title}</span>
            <span className="flex items-center justify-between mt-2">
              <span className="text-[11px] text-slate-400">{agoBn(n.pubDate)}</span>
              <span className="text-[11px] font-bold" style={{ color: VIOLET }}>আরো পড়ুন »</span>
            </span>
          </button>
        ))}
      </div>
    </SectionShell>
  )
}

// ── ছুটির ঝলক ────────────────────────────────────────────────
function HolidayStrip({ open }: { open: () => void }) {
  const [items, setItems] = useState<any[] | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/holidays').then(r => (r.ok ? r.json() : Promise.reject(new Error('h'))))
      .then(j => {
        if (!alive) return
        const today = new Date().toLocaleDateString('en-CA')
        setItems((j.items || []).filter((h: any) => h.date >= today).slice(0, 6))
      })
      .catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [])
  if (items && items.length === 0) return null
  const daysLeft = (date: string) => {
    const a = new Date(new Date().toLocaleDateString('en-CA') + 'T00:00:00').getTime()
    return Math.round((new Date(date + 'T00:00:00').getTime() - a) / 86400000)
  }
  return (
    <SectionShell title="আসন্ন সরকারি ছুটি" onMore={open}>
      <div className={stripCls}>
        {!items && [1, 2, 3].map(i => <div key={i} className="snap-start shrink-0 w-[168px] lp-sk rounded-2xl h-[104px]" />)}
        {items && items.map((h: any) => {
          const dt = new Date(h.date + 'T12:00:00')
          const d = daysLeft(h.date)
          return (
            <button key={h.date + h.nameEn} type="button" onClick={() => { playSound('tap'); open() }}
              className="snap-start shrink-0 w-[168px] mint-card p-3.5 text-left prem-lift">
              <span className="flex items-center gap-2">
                <span className="w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 text-white"
                  style={{ background: 'linear-gradient(150deg,#C77DFF,#AF50FF)' }}>
                  <span className="text-[15px] font-extrabold leading-none">{bnNum(dt.getDate())}</span>
                  <span className="text-[8px] font-semibold opacity-90">{dt.toLocaleDateString('bn-BD', { month: 'short' })}</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full"
                  style={{ background: d === 0 ? '#dc26261a' : '#AF50FF14', color: d === 0 ? '#dc2626' : '#7c3aed' }}>
                  {d === 0 ? 'আজ' : d === 1 ? 'কাল' : 'আর ' + bnNum(d) + ' দিন'}
                </span>
              </span>
              <span className="block text-[13px] font-bold leading-snug text-slate-800 mt-2.5 line-clamp-2 min-h-[36px]">{h.nameBn}</span>
            </button>
          )
        })}
      </div>
    </SectionShell>
  )
}

// ── রেটের ঝলক ────────────────────────────────────────────────
function FxStrip({ open }: { open: () => void }) {
  const [rates, setRates] = useState<Record<string, number> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    fetch('https://open.er-api.com/v6/latest/USD').then(r => (r.ok ? r.json() : Promise.reject(new Error('fx'))))
      .then(j => { if (alive) { if (j?.rates?.BDT) setRates(j.rates); else setFailed(true) } })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])
  if (failed) return null
  const bdt = rates?.BDT || 0
  const fmt = (n: number) => n ? '৳' + n.toLocaleString('bn-BD', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '…'
  const list: [string, string][] = [['USD', 'মার্কিন ডলার'], ['SAR', 'সৌদি রিয়াল'], ['AED', 'দিরহাম'], ['KWD', 'কুয়েতি দিনার'], ['MYR', 'রিঙ্গিত'], ['GBP', 'পাউন্ড']]
  return (
    <SectionShell title="ডলার-টাকার রেট" onMore={open}>
      <div className={stripCls}>
        {!rates && [1, 2, 3].map(i => <div key={i} className="snap-start shrink-0 w-[168px] lp-sk rounded-2xl h-[92px]" />)}
        {rates && list.map(([code, label]) => (
          <button key={code} type="button" onClick={() => { playSound('tap'); open() }}
            className="snap-start shrink-0 w-[168px] mint-card p-3.5 text-left prem-lift">
            <span className="block text-[11px] font-bold text-slate-400">১ {label}</span>
            <span className="block text-[19px] font-extrabold text-slate-900 mt-1">{fmt(code === 'USD' ? bdt : bdt / (rates[code] || 1))}</span>
            <span className="block text-[10px] text-slate-400 mt-1">লাইভ আন্তঃব্যাংক রেট</span>
          </button>
        ))}
      </div>
    </SectionShell>
  )
}

// ── ভূমিকম্পের ঝলক ───────────────────────────────────────────
function QuakeStrip({ open }: { open: () => void }) {
  const [quakes, setQuakes] = useState<any[] | null>(null)
  useEffect(() => {
    let alive = true
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('q'))))
      .then(j => {
        if (!alive) return
        const all = (j.features || []).map((f: any) => {
          const [lng, lat] = f.geometry?.coordinates || [0, 0]
          return { mag: f.properties?.mag || 0, place: f.properties?.place || '', time: f.properties?.time || 0, regional: lat >= 5 && lat <= 40 && lng >= 60 && lng <= 100 }
        })
        const regional = all.filter((q: any) => q.regional).sort((a: any, b: any) => b.time - a.time)
        const big = all.filter((q: any) => q.mag >= 6).sort((a: any, b: any) => b.time - a.time)
        const merged = [...regional]
        for (const q of big) if (!merged.includes(q)) merged.push(q)
        setQuakes(merged.slice(0, 6))
      })
      .catch(() => { if (alive) setQuakes([]) })
    return () => { alive = false }
  }, [])
  if (quakes && quakes.length === 0) return null
  return (
    <SectionShell title="সাম্প্রতিক ভূমিকম্প" onMore={open}>
      <div className={stripCls}>
        {!quakes && [1, 2, 3].map(i => <div key={i} className="snap-start shrink-0 w-[190px] lp-sk rounded-2xl h-[104px]" />)}
        {quakes && quakes.map((q: any, i: number) => (
          <button key={i} type="button" onClick={() => { playSound('tap'); open() }}
            className="snap-start shrink-0 w-[190px] mint-card p-3.5 text-left prem-lift">
            <span className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-[13px] font-extrabold shrink-0"
                style={{ background: q.mag >= 6 ? '#dc2626' : q.mag >= 5 ? '#f59e0b' : '#64748b' }}>
                {bnNum(Number(q.mag.toFixed(1)))}
              </span>
              <span className="text-[10px] font-bold text-slate-400">{q.regional ? 'আমাদের অঞ্চলে' : 'বিশ্বে বড়'}</span>
            </span>
            <span className="block text-[12.5px] font-bold leading-snug text-slate-800 mt-2 line-clamp-2 min-h-[34px]">{q.place}</span>
          </button>
        ))}
      </div>
    </SectionShell>
  )
}

const TITLES: Record<ToolKey, string> = {
  news: 'আজকের প্রধান সংবাদ',
  holidays: 'আসন্ন সরকারি ছুটি',
  fx: 'ডলার-টাকার রেট',
  disaster: 'দুর্যোগ তথ্য (লাইভ)',
}

function ToolBody({ k }: { k: ToolKey }) {
  if (k === 'news') return <NewsSection />
  if (k === 'holidays') return <HolidaySection />
  if (k === 'fx') return <FxCard />
  return <DisasterSection />
}

const TILE_STYLE: Record<string, { bg: string; fg: string }> = {
  'ক্যালকুলেটর': { bg: '#6349EB12', fg: '#6349EB' },
  'অর্থ ও হিসাব': { bg: '#eab30814', fg: '#ca8a04' },
  'রূপান্তর': { bg: '#0ea5e912', fg: '#0284c7' },
  'সময় ও তারিখ': { bg: '#f59e0b14', fg: '#d97706' },
  'স্বাস্থ্য': { bg: '#e11d4812', fg: '#e11d48' },
  'লেখা ও টেক্সট': { bg: '#4f46e512', fg: '#4f46e5' },
  'খেলা ও মজা': { bg: '#ea580c12', fg: '#ea580c' },
  'পড়াশোনা': { bg: '#0d948812', fg: '#0d9488' },
  'দৈনন্দিন': { bg: '#05966912', fg: '#059669' },
  'ইসলামিক টুলস': { bg: '#db277712', fg: '#db2777' },
  'ছবি ও মিডিয়া': { bg: '#7c3aed12', fg: '#7c3aed' },
  'ফোন ও সেন্সর': { bg: '#0891b212', fg: '#0891b2' },
}
const SECTION_ICONS: Record<string, any> = {
  'ক্যালকুলেটর': Calculator, 'অর্থ ও হিসাব': Wallet, 'রূপান্তর': Repeat, 'সময় ও তারিখ': Clock, 'স্বাস্থ্য': HeartPulse,
  'লেখা ও টেক্সট': Type, 'খেলা ও মজা': Gamepad2, 'পড়াশোনা': GraduationCap, 'দৈনন্দিন': Wrench, 'ইসলামিক টুলস': MoonStar,
  'ছবি ও মিডিয়া': Image, 'ফোন ও সেন্সর': Smartphone,
}
const SECTION_ORDER = ['ক্যালকুলেটর', 'অর্থ ও হিসাব', 'রূপান্তর', 'সময় ও তারিখ', 'স্বাস্থ্য', 'লেখা ও টেক্সট', 'ছবি ও মিডিয়া', 'ফোন ও সেন্সর', 'খেলা ও মজা', 'পড়াশোনা', 'দৈনন্দিন', 'ইসলামিক টুলস']

const ORDER_KEY = 'tools-order-v1'

export default function ToolsPage({ ctx }: { ctx?: any } = {}) {
  const [open, setOpen] = useState<string | null>(() => takeDeepLink('open-tool'))
  const [edit, setEdit] = useState(false)
  const [q, setQ] = useState('')
  const [order, setOrderState] = useState<Record<string, string[]>>(() => getOrder(ORDER_KEY))
  useSubBack(open !== null, () => setOpen(null))

  /* ── টুল প্যাক (সেটিংসের ম্যানেজারের সঙ্গে একই ডেটা) ── */
  const store = usePackStore(ctx || {})
  const [packId, setPackId] = useState<string | null>(null)
  const [packEdit, setPackEdit] = useState<ToolPack | null>(null)
  useSubBack(packId !== null && open === null, () => setPackId(null))
  useSubBack(packEdit !== null, () => setPackEdit(null))
  const activePack = packId ? [...store.personal, ...store.globals].find(p => p.id === packId) || null : null

  const openPackItem = (ref: string) => {
    playSound('tap')
    if (ref.startsWith('isl:')) {
      try { sessionStorage.setItem('open-islamic', ref.slice(4)) } catch {}
      ctx?.setTab?.('islamic')
      return
    }
    setOpen(ref.replace(/^tool:/, ''))
  }

  if (packEdit) {
    const isGlobal = !!packEdit.global
    return (
      <div className="space-y-4">
        <DrillHead title={packEdit.name ? 'প্যাক সম্পাদনা' : 'নতুন প্যাক'} backLabel="টুল প্যাক" onBack={() => setPackEdit(null)} />
        <PackEditor initial={packEdit}
          onSave={p => {
            if (isGlobal) store.saveGlobals(store.globals.some(x => x.id === p.id) ? store.globals.map(x => x.id === p.id ? p : x) : [...store.globals, p])
            else store.savePersonal(store.personal.some(x => x.id === p.id) ? store.personal.map(x => x.id === p.id ? p : x) : [...store.personal, p])
            setPackEdit(null)
          }}
          onCancel={() => setPackEdit(null)} />
      </div>
    )
  }

  if (activePack && open === null) {
    const editable = !activePack.global || store.isAdmin
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex-1 min-w-[180px]">
            <DrillHead title={activePack.name} backLabel="সব টুলস" onBack={() => setPackId(null)} />
          </div>
          {activePack.global && <span className="text-[10px] font-extrabold text-white px-2 py-1 rounded-full" style={{ background: '#059669' }}>সবার জন্য</span>}
          {editable && (
            <button type="button" onClick={() => setPackEdit(activePack)}
              className="px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 bg-white" style={{ color: VIOLET, borderColor: VIOLET + '55' }}>
              <Ic i={Pencil} s={14} /> সম্পাদনা
            </button>
          )}
        </div>
        {activePack.items.length === 0 && <p className="text-sm text-gray-400 text-center py-4">এই প্যাকে এখনো কোনো টুল নেই।</p>}
        <div className="space-y-2">
          {activePack.items.map((it, i) => {
            const f = favById(it.ref)
            return (
              <button key={it.ref + i} type="button" onClick={() => openPackItem(it.ref)}
                className="w-full mint-card prem-lift p-3.5 flex items-center gap-3 text-left">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white font-extrabold text-sm"
                  style={{ background: it.ref.startsWith('isl:') ? 'linear-gradient(150deg,#059669,#0d9488)' : 'linear-gradient(150deg,#8B66FF,#6349EB)' }}>
                  {bnNum(i + 1)}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-sm truncate">{it.label || f?.label || it.ref}</span>
                  <span className="block text-[11px] text-gray-500">{it.ref.startsWith('isl:') ? 'ইসলামিক কর্নার' : 'টুলস'}</span>
                </span>
                <Ic i={ChevronRight} s={16} className="text-gray-300 shrink-0" />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  function move(section: string, key: string, dir: number) {
    const cur = order[section] || sections.find(s => s.title === section)?.tiles.map(t => t.key) || []
    const i = cur.indexOf(key)
    const j = i + dir
    if (i < 0 || j < 0 || j >= cur.length) return
    const next = [...cur]
    ;[next[i], next[j]] = [next[j], next[i]]
    const all = { ...order, [section]: next }
    setOrderState(all)
    setOrder(ORDER_KEY, all)
  }

  if (open) {
    const mini = ALL_TOOLS.find(t => t.key === open)
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <DrillHead
              title={mini ? mini.label : TITLES[open as ToolKey]}
              backLabel="সব টুলস"
              onBack={() => setOpen(null)}
            />
          </div>
          <PinButton id={'tool:' + open} />
          <AddToPackButton ctx={ctx || {}} toolRef={'tool:' + open} />
        </div>
        {mini ? <mini.Comp /> : <ToolBody k={open as ToolKey} />}
      </div>
    )
  }

  const liveTiles: Tile[] = [
    ...(feat('home_news') ? [{ key: 'news', label: 'সংবাদ', icon: <Ic i={Newspaper} s={22} />, bg: '#6349EB12', fg: '#6349EB' }] : []),
    ...(feat('home_holidays') ? [{ key: 'holidays', label: 'সরকারি ছুটি', icon: <Ic i={CalendarDays} s={22} />, bg: '#f59e0b14', fg: '#d97706' }] : []),
    ...(feat('home_fx') ? [{ key: 'fx', label: 'ডলার-টাকার রেট', icon: <Ic i={CircleDollarSign} s={22} />, bg: '#05966912', fg: '#059669' }] : []),
    ...(feat('home_disaster') ? [{ key: 'disaster', label: 'ভূমিকম্প লাইভ', icon: <Ic i={CloudLightning} s={22} />, bg: '#dc262612', fg: '#dc2626' }] : []),
  ]
  const searching = q.trim().length > 0
  const matchQ = (label: string) => !searching || label.toLowerCase().includes(q.trim().toLowerCase())
  const rawSections: { title: string; tiles: Tile[] }[] = []
  if (liveTiles.length) rawSections.push({ title: 'লাইভ তথ্য', tiles: liveTiles.filter(t => matchQ(t.label)) })
  for (const sec of SECTION_ORDER) {
    const st = TILE_STYLE[sec]
    const Icon = SECTION_ICONS[sec]
    rawSections.push({
      title: sec,
      tiles: ALL_TOOLS.filter(t => t.section === sec && matchQ(t.label)).map(t => ({
        key: t.key, label: t.label, icon: <Ic i={Icon} s={22} />, bg: st.bg, fg: st.fg,
      })),
    })
  }
  const sections = rawSections
    .filter(s => s.tiles.length > 0)
    .map(s => ({ ...s, tiles: applyOrder(s.tiles, order[s.title]) }))

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 px-1">
        <span className="inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide bg-green-100 text-green-800">
          দৈনন্দিন টুলস
        </span>
        <h1 className="text-[24px] lg:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
          প্রয়োজনীয় তথ্য, এক জায়গায়
        </h1>
        <p className="text-sm text-gray-500 max-w-lg">
          প্রতিটি অংশে ছোট ঝলক — "আরও দেখুন" চাপলে ভেতরে গিয়ে সবটা দেখা যাবে।
        </p>
        <div className="relative max-w-lg pt-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex"><Ic i={Search} s={18} /></span>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="টুল খুঁজুন — যেমন: ভ্যাট, চাঁদ, টাইপিং..."
            className="w-full border border-slate-300 rounded-full pl-11 pr-10 py-3 bg-white outline-none focus:border-violet-500 text-sm shadow-sm"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} className="absolute right-10 top-1/2 -translate-y-1/2 text-slate-400 font-extrabold px-1">×</button>
          )}
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 scale-90">
            <VoiceSearchButton onResult={text => setQ(text)} />
          </span>
        </div>
      </div>

      {!searching && feat('home_news') && <NewsStrip open={() => setOpen('news')} />}
      {!searching && feat('home_holidays') && <HolidayStrip open={() => setOpen('holidays')} />}
      {!searching && feat('home_fx') && <FxStrip open={() => setOpen('fx')} />}
      {!searching && feat('home_disaster') && <QuakeStrip open={() => setOpen('disaster')} />}

      {!searching && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h2 className="text-[17px] font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
              <Ic i={Package} s={18} className="text-violet-600" /> টুল প্যাক
            </h2>
            <button type="button" onClick={() => { playSound('tap'); setPackEdit({ id: newPackId(), name: '', items: [], updatedAt: Date.now() }) }}
              className="flex items-center gap-1 text-[13px] font-bold shrink-0 text-white px-3 py-1.5 rounded-full" style={{ background: VIOLET }}>
              <Ic i={Plus} s={14} /> নতুন প্যাক
            </button>
          </div>
          <p className="text-[12px] text-gray-500 px-0.5">নিজের পছন্দের টুলগুলো এক নামে গুছিয়ে রাখুন — তৈরি/সম্পাদনা সেটিংস থেকেও করা যায়।</p>
          {store.personal.length === 0 && store.globals.length === 0 && (
            <p className="text-[13px] text-gray-400 px-0.5">এখনো কোনো প্যাক নেই — "নতুন প্যাক" চেপে প্রথমটি বানান।</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[...store.globals, ...store.personal].map(p => (
              <div key={p.id} className="mint-card prem-lift p-3.5 flex items-center gap-3">
                <button type="button" onClick={() => { playSound('tap'); setPackId(p.id) }} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: VIOLET + '14', color: VIOLET }}>
                    <Ic i={p.global ? Globe : Package} s={18} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold text-sm truncate">{p.name}</span>
                    <span className="block text-[11px] text-gray-500">{bnNum(p.items.length)}টি টুল/সেবা{p.global ? ' · সবার জন্য' : ''}</span>
                  </span>
                </button>
                {(!p.global || store.isAdmin) && (
                  <button type="button" aria-label="প্যাক সম্পাদনা" onClick={() => setPackEdit(p)}
                    className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 bg-white">
                    <Ic i={Pencil} s={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-1.5 px-1 pt-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[19px] font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Ic i={Sparkles} s={19} className="text-violet-600" /> সব টুলস একসাথে
          </h2>
          <button type="button" onClick={() => { playSound('tap'); setEdit(!edit) }}
            className={'px-3.5 py-2 rounded-full text-xs font-extrabold shrink-0 ' + (edit ? 'text-white' : 'border')}
            style={edit ? { background: VIOLET } : { color: VIOLET, borderColor: VIOLET + '55' }}>
            {edit ? '✓ সাজানো শেষ' : '↕ সাজান'}
          </button>
        </div>
        <p className="text-[13px] text-gray-500">
          {edit ? '↑ ↓ চাপ দিয়ে টাইলগুলো নিজের পছন্দমতো সাজান — ক্রম এই ফোনেই থেকে যাবে।' : 'যেকোনো টাইলে চাপ দিলে শুধু সেটাই খুলবে — সবকিছু অ্যাপের ভেতরেই।'}
        </p>
      </div>
      {searching && sections.length === 0 && (
        <p className="text-center text-sm text-gray-400 py-6">"{q.trim()}" নামে কোনো টুল পাওয়া যায়নি — অন্য নামে খুঁজে দেখুন।</p>
      )}
      <TileGrid sections={sections} onOpen={setOpen} edit={edit} onMove={move} />

      <p className="text-center text-[11px] text-gray-400 pb-2">
        সব তথ্য সংশ্লিষ্ট সরকারি ও আন্তর্জাতিক উৎস থেকে লাইভ নেওয়া হয়।
      </p>
    </div>
  )
}

export function ToolsNavHint({ onNav }: { onNav: (k: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => { playSound('tap'); onNav('tools') }}
      className="mint-card prem-lift w-full p-4 sm:p-5 flex items-center gap-3.5 text-left"
    >
      <span className="tile-3d w-12 h-12 shrink-0 flex items-center justify-center text-white"
        style={{ background: 'linear-gradient(150deg, #8B66FF, #6349EB 55%, #5234C9)', borderRadius: 15 }}>
        <Ic i={Newspaper} s={22} className="relative" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-extrabold text-[15px] text-slate-900">টুলস</span>
        <span className="block text-xs text-gray-500 mt-0.5">
          আজকের সংবাদ, সরকারি ছুটি, ডলার-টাকার রেট ও লাইভ দুর্যোগ তথ্য
        </span>
      </span>
      <span className="shrink-0 text-xs font-bold px-3 py-2 rounded-full text-white"
        style={{ background: '#6349EB' }}>
        খুলুন →
      </span>
    </button>
  )
}
