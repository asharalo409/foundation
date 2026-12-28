import { useEffect, useState } from 'react'
import { Newspaper, CalendarDays, CircleDollarSign, CloudLightning, ChevronRight, Calculator, Clock, Wrench, Repeat, MoonStar, Wallet, HeartPulse, Type, Gamepad2, GraduationCap, Search, Image, Smartphone, Globe, Package, Pencil, Plus, Check, ArrowUpDown, X, RotateCcw } from 'lucide-react'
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

const ALL_TOOLS = [...MINI_TOOLS, ...EXTRA_TOOLS, ...MORE_TOOLS, ...MORE_TOOLS_4, ...MORE_TOOLS_5, ...MORE_TOOLS_6, BOOK_TOOL]
import { TileGrid, DrillHead } from './TileGrid'
import type { Tile } from './TileGrid'
import { useSubBack } from './subnav'
import { PinButton } from './Favs'
import { getOrder, setOrder, applyOrder, takeDeepLink } from './favs'

/* টুলস পেজ — ধাপে ধাপে: প্রথমে ৬টি ভাগ, ভাগে চাপ দিলে শুধু সেই ভাগের
   বিভাগ ও টাইল; টাইলে চাপ দিলে শুধু সেই টুল। খোঁজা চলে সব টুলে।
   লাইভ ঝলক (সংবাদ/ছুটি/রেট/ভূমিকম্প) দৈনন্দিন ভাগের ভেতরে। */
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

function SectionShell({ title, onMore, loading, children }: { title: string; onMore: () => void; loading?: boolean; children: any }) {
  return (
    <section className="space-y-2.5" aria-busy={!!loading}>
      <div className="flex items-center justify-between gap-3 px-0.5">
        <h2 className="text-[17px] font-extrabold tracking-tight text-slate-900">{title}</h2>
        <button type="button" onClick={() => { playSound('tap'); onMore() }}
          className="flex items-center gap-0.5 text-[13px] font-bold shrink-0 min-h-[44px] px-2 -mr-2" style={{ color: VIOLET }}>
          আরও দেখুন <Ic i={ChevronRight} s={16} />
        </button>
      </div>
      {loading && <span className="sr-only" role="status">লোড হচ্ছে…</span>}
      {children}
    </section>
  )
}

/* লাইভ ঝলক লোড না হলে: চুপচাপ হারিয়ে না গিয়ে কারণ + আবার চেষ্টা */
function StripError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="mint-card p-3.5 flex items-center gap-3">
      <p className="flex-1 text-[13px] text-slate-500">{label} এখন লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।</p>
      <button type="button" onClick={() => { playSound('tap'); onRetry() }}
        className="flex items-center gap-1.5 text-[13px] font-bold shrink-0 min-h-[44px] px-3 rounded-full border"
        style={{ color: VIOLET, borderColor: VIOLET + '55' }}>
        <Ic i={RotateCcw} s={14} /> আবার
      </button>
    </div>
  )
}

const stripCls = 'flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 snap-x'
const cardCls = 'snap-start shrink-0 w-[228px] mint-card p-3.5 text-left prem-lift'

// ── সংবাদ ঝলক ────────────────────────────────────────────────
function NewsStrip({ open }: { open: () => void }) {
  const [items, setItems] = useState<any[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [tryNo, setTryNo] = useState(0)
  useEffect(() => {
    let alive = true
    setFailed(false)
    fetch('/api/news').then(r => (r.ok ? r.json() : Promise.reject(new Error('n'))))
      .then(j => { if (alive) setItems((j.items || []).slice(0, 8)) })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [tryNo])
  if (failed) return <StripError label="সংবাদ" onRetry={() => setTryNo(n => n + 1)} />
  if (items && items.length === 0) return null
  return (
    <SectionShell title="সংবাদ" onMore={open} loading={!items}>
      <div className={stripCls}>
        {!items && [1, 2, 3].map(i => <div key={i} aria-hidden="true" className="snap-start shrink-0 w-[228px] lp-sk rounded-2xl h-[132px]" />)}
        {items && items.map((n, i) => (
          <button key={n.link + i} type="button" onClick={() => { playSound('tap'); open() }} className={cardCls}>
            <span className="inline-block text-[10px] font-bold px-2 py-1 rounded-full mb-2"
              style={{ background: '#AF50FF14', color: '#7c3aed' }}>{n.source || 'সংবাদ'}</span>
            <span className="block text-[13.5px] font-bold leading-snug text-slate-800 line-clamp-3 min-h-[60px]">{n.title}</span>
            <span className="flex items-center justify-between mt-2">
              <span className="text-[11px] text-slate-400">{agoBn(n.pubDate)}</span>
              <span className="flex items-center gap-0.5 text-[11px] font-bold" style={{ color: VIOLET }}>আরো পড়ুন <Ic i={ChevronRight} s={12} /></span>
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
  const [failed, setFailed] = useState(false)
  const [tryNo, setTryNo] = useState(0)
  useEffect(() => {
    let alive = true
    setFailed(false)
    fetch('/api/holidays').then(r => (r.ok ? r.json() : Promise.reject(new Error('h'))))
      .then(j => {
        if (!alive) return
        const today = new Date().toLocaleDateString('en-CA')
        setItems((j.items || []).filter((h: any) => h.date >= today).slice(0, 6))
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [tryNo])
  if (failed) return <StripError label="সরকারি ছুটির তথ্য" onRetry={() => setTryNo(n => n + 1)} />
  if (items && items.length === 0) return null
  const daysLeft = (date: string) => {
    const a = new Date(new Date().toLocaleDateString('en-CA') + 'T00:00:00').getTime()
    return Math.round((new Date(date + 'T00:00:00').getTime() - a) / 86400000)
  }
  return (
    <SectionShell title="আসন্ন সরকারি ছুটি" onMore={open} loading={!items}>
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
                  style={{ background: VIOLET }}>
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
  const [tryNo, setTryNo] = useState(0)
  useEffect(() => {
    let alive = true
    setFailed(false)
    fetch('https://open.er-api.com/v6/latest/USD').then(r => (r.ok ? r.json() : Promise.reject(new Error('fx'))))
      .then(j => { if (alive) { if (j?.rates?.BDT) setRates(j.rates); else setFailed(true) } })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [tryNo])
  if (failed) return <StripError label="মুদ্রার রেট" onRetry={() => setTryNo(n => n + 1)} />
  const bdt = rates?.BDT || 0
  const fmt = (n: number) => n ? '৳' + n.toLocaleString('bn-BD', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '…'
  const list: [string, string][] = [['USD', 'মার্কিন ডলার'], ['SAR', 'সৌদি রিয়াল'], ['AED', 'দিরহাম'], ['KWD', 'কুয়েতি দিনার'], ['MYR', 'রিঙ্গিত'], ['GBP', 'পাউন্ড']]
  return (
    <SectionShell title="ডলার-টাকার রেট" onMore={open} loading={!rates}>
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
  const [failed, setFailed] = useState(false)
  const [tryNo, setTryNo] = useState(0)
  useEffect(() => {
    let alive = true
    setFailed(false)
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
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [tryNo])
  if (failed) return <StripError label="ভূমিকম্পের তথ্য" onRetry={() => setTryNo(n => n + 1)} />
  if (quakes && quakes.length === 0) return null
  return (
    <SectionShell title="সাম্প্রতিক ভূমিকম্প" onMore={open} loading={!quakes}>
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

/* ২৯৭টি টুল ৬টি ভাগে — প্রথমে ভাগের তালিকা, চাপ দিলে শুধু সেই ভাগ।
   ভেতরে আগের বিভাগগুলোই থাকে, যাতে সাজানো ক্রম (tools-order-v1) না ভাঙে। */
type ToolGroup = { id: string; title: string; desc: string; icon: any; sections: string[] }
const TOOL_GROUPS: ToolGroup[] = [
  { id: 'daily', title: 'দৈনন্দিন', desc: 'লাইভ তথ্য, সময়-তারিখ ও ফোন', icon: Wrench, sections: ['লাইভ তথ্য', 'দৈনন্দিন', 'সময় ও তারিখ', 'ফোন ও সেন্সর'] },
  { id: 'islamic', title: 'ইসলামিক', desc: 'নামাজ, কুরআন, জাকাত ও আমল', icon: MoonStar, sections: ['ইসলামিক টুলস'] },
  { id: 'hisab', title: 'হিসাব-নিকাশ', desc: 'ক্যালকুলেটর, অর্থ ও রূপান্তর', icon: Calculator, sections: ['ক্যালকুলেটর', 'অর্থ ও হিসাব', 'রূপান্তর'] },
  { id: 'health', title: 'স্বাস্থ্য', desc: 'শরীর, ওজন ও ওষুধের হিসাব', icon: HeartPulse, sections: ['স্বাস্থ্য'] },
  { id: 'study', title: 'পড়াশোনা ও লেখা', desc: 'পড়া, অভিধান ও টেক্সটের কাজ', icon: GraduationCap, sections: ['পড়াশোনা', 'লেখা ও টেক্সট'] },
  { id: 'other', title: 'ছবি, খেলা ও অন্যান্য', desc: 'ছবি-মিডিয়া ও খেলা-মজা', icon: Gamepad2, sections: ['ছবি ও মিডিয়া', 'খেলা ও মজা'] },
]

const ORDER_KEY = 'tools-order-v1'

export default function ToolsPage({ ctx }: { ctx?: any } = {}) {
  const [open, setOpen] = useState<string | null>(() => takeDeepLink('open-tool'))
  const [edit, setEdit] = useState(false)
  const [q, setQ] = useState('')
  const [order, setOrderState] = useState<Record<string, string[]>>(() => getOrder(ORDER_KEY))
  const [groupId, setGroupId] = useState<string | null>(null)
  const activeGroup = TOOL_GROUPS.find(g => g.id === groupId) || null
  useSubBack(open !== null, () => setOpen(null))
  useSubBack(groupId !== null && open === null, () => { setGroupId(null); setEdit(false) })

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
              className="px-3.5 min-h-[44px] rounded-full text-xs font-extrabold border flex items-center gap-1.5 bg-white" style={{ color: VIOLET, borderColor: VIOLET + '55' }}>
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
                className="w-full mint-card prem-lift p-3.5 min-h-[60px] flex items-center gap-3 text-left">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white font-extrabold text-sm"
                  style={{ background: it.ref.startsWith('isl:') ? '#059669' : VIOLET }}>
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
    const cur = order[section] || sectionsAll.find(s => s.title === section)?.tiles.map(t => t.key) || []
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
              backLabel={activePack ? activePack.name : activeGroup ? activeGroup.title : 'সব টুলস'}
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
  const ql = q.trim().toLowerCase()
  /* খোঁজা চলে সব টুলে; বিভাগের নাম মিললেও সেই বিভাগের সব টুল আসে */
  const matchQ = (label: string, section: string) =>
    !searching || label.toLowerCase().includes(ql) || section.toLowerCase().includes(ql)
  const rawSections: { title: string; tiles: Tile[] }[] = []
  if (liveTiles.length) rawSections.push({ title: 'লাইভ তথ্য', tiles: liveTiles.filter(t => matchQ(t.label, 'লাইভ তথ্য')) })
  for (const sec of SECTION_ORDER) {
    const st = TILE_STYLE[sec]
    const Icon = SECTION_ICONS[sec]
    rawSections.push({
      title: sec,
      tiles: ALL_TOOLS.filter(t => t.section === sec && matchQ(t.label, sec)).map(t => ({
        key: t.key, label: t.label, icon: <Ic i={Icon} s={22} />, bg: st.bg, fg: st.fg,
      })),
    })
  }
  const sectionsAll = rawSections
    .filter(s => s.tiles.length > 0)
    .map(s => ({ ...s, tiles: applyOrder(s.tiles, order[s.title]) }))
  const groupSections = activeGroup
    ? sectionsAll.filter(s => activeGroup.sections.includes(s.title))
    : []
  const totalTools = ALL_TOOLS.length + liveTiles.length
  const foundCount = sectionsAll.reduce((n, s) => n + s.tiles.length, 0)
  const groupCount = (g: ToolGroup) =>
    g.sections.reduce((n, sec) => n + (sec === 'লাইভ তথ্য'
      ? liveTiles.length
      : ALL_TOOLS.filter(t => t.section === sec).length), 0)

  const packsSection = (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-3 px-0.5">
        <h2 className="text-[17px] font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
          <span className="flex" style={{ color: VIOLET }}><Ic i={Package} s={18} /></span> টুল প্যাক
        </h2>
        <button type="button" onClick={() => { playSound('tap'); setPackEdit({ id: newPackId(), name: '', items: [], updatedAt: Date.now() }) }}
          className="flex items-center gap-1 text-[13px] font-bold shrink-0 text-white px-3.5 min-h-[44px] rounded-full" style={{ background: VIOLET }}>
          <Ic i={Plus} s={14} /> নতুন প্যাক
        </button>
      </div>
      {store.personal.length === 0 && store.globals.length === 0 && (
        <p className="text-[13px] text-gray-400 px-0.5">পছন্দের টুলগুলো এক নামে গুছিয়ে রাখতে প্রথম প্যাকটি বানান।</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {[...store.globals, ...store.personal].map(p => (
          <div key={p.id} className="mint-card prem-lift p-3.5 flex items-center gap-3">
            <button type="button" onClick={() => { playSound('tap'); setPackId(p.id) }} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[44px]">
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
                className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 bg-white">
                <Ic i={Pencil} s={15} />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )

  return (
    <div className="space-y-5">
      <div className="space-y-2.5 px-1">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h1 className="text-[24px] font-extrabold tracking-tight text-slate-900 leading-tight">টুলস</h1>
          <span className="text-[13px] text-gray-500">{bnNum(totalTools)}টি টুল, {bnNum(TOOL_GROUPS.length)}টি ভাগে</span>
        </div>
        <div className="relative max-w-lg">
          <label htmlFor="tools-search" className="sr-only">টুল খুঁজুন</label>
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex"><Ic i={Search} s={18} /></span>
          <input
            id="tools-search"
            type="search"
            inputMode="search"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="টুল খুঁজুন — যেমন: ভ্যাট, চাঁদ, টাইপিং"
            className="w-full border border-slate-300 rounded-full pl-11 pr-[104px] py-3 min-h-[52px] bg-white outline-none focus:border-violet-500 text-[16px] shadow-sm"
          />
          {q && (
            <button type="button" aria-label="খোঁজা মুছুন" onClick={() => setQ('')}
              className="absolute right-[52px] top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-slate-400">
              <Ic i={X} s={18} />
            </button>
          )}
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
            <VoiceSearchButton size={44} onResult={text => setQ(text)} />
          </span>
        </div>
      </div>

      {searching ? (
        <>
          {foundCount > 0 ? (
            <>
              <p className="text-[13px] text-gray-500 px-1" role="status">
                “{q.trim()}” খুঁজে {bnNum(foundCount)}টি টুল পাওয়া গেছে
              </p>
              <TileGrid sections={sectionsAll} onOpen={setOpen} />
            </>
          ) : (
            <div className="mint-card p-5 text-center space-y-2.5">
              <span className="mx-auto w-11 h-11 rounded-full flex items-center justify-center" style={{ background: VIOLET + '14', color: VIOLET }}>
                <Ic i={Search} s={20} />
              </span>
              <p className="text-sm font-bold text-slate-800">“{q.trim()}” নামে কোনো টুল নেই</p>
              <p className="text-[13px] text-gray-500">বানান বদলে বা ছোট নামে খুঁজে দেখুন — যেমন “ভ্যাট” বা “চাঁদ”।</p>
              <button type="button" onClick={() => setQ('')}
                className="inline-flex items-center gap-1.5 text-[13px] font-bold text-white px-4 min-h-[44px] rounded-full" style={{ background: VIOLET }}>
                <Ic i={X} s={14} /> খোঁজা মুছুন
              </button>
            </div>
          )}
        </>
      ) : activeGroup ? (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex-1 min-w-[180px]">
              <DrillHead title={activeGroup.title} backLabel="সব টুলস"
                onBack={() => { setGroupId(null); setEdit(false) }} />
            </div>
            <button type="button" onClick={() => { playSound('tap'); setEdit(!edit) }}
              className={'flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full text-xs font-extrabold shrink-0 ' + (edit ? 'text-white' : 'border bg-white')}
              style={edit ? { background: VIOLET } : { color: VIOLET, borderColor: VIOLET + '55' }}>
              <Ic i={edit ? Check : ArrowUpDown} s={14} /> {edit ? 'সাজানো শেষ' : 'সাজান'}
            </button>
          </div>
          {edit && (
            <p className="text-[13px] text-gray-500 px-1">তীর চাপ দিয়ে টাইলগুলো নিজের পছন্দমতো সাজান। ক্রম এই ফোনেই থেকে যাবে।</p>
          )}
          {activeGroup.id === 'daily' && !edit && (
            <>
              {feat('home_news') && <NewsStrip open={() => setOpen('news')} />}
              {feat('home_holidays') && <HolidayStrip open={() => setOpen('holidays')} />}
              {feat('home_fx') && <FxStrip open={() => setOpen('fx')} />}
              {feat('home_disaster') && <QuakeStrip open={() => setOpen('disaster')} />}
            </>
          )}
          <TileGrid sections={groupSections} onOpen={setOpen} edit={edit} onMove={move} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {TOOL_GROUPS.map(g => (
              <button key={g.id} type="button"
                onClick={() => { playSound('tap'); setGroupId(g.id) }}
                className="mint-card prem-lift p-3.5 min-h-[104px] text-left flex flex-col gap-1.5">
                <span className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: VIOLET + '14', color: VIOLET }}>
                    <Ic i={g.icon} s={20} />
                  </span>
                  <Ic i={ChevronRight} s={16} className="text-gray-300" />
                </span>
                <span className="block font-extrabold text-[15px] leading-tight text-slate-900">{g.title}</span>
                <span className="block text-[11.5px] leading-snug text-gray-500">{g.desc}</span>
                <span className="block text-[11px] font-bold mt-auto" style={{ color: VIOLET }}>{bnNum(groupCount(g))}টি টুল</span>
              </button>
            ))}
          </div>
          {packsSection}
        </>
      )}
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
        style={{ background: VIOLET, borderRadius: 15 }}>
        <Ic i={Newspaper} s={22} className="relative" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-extrabold text-[15px] text-slate-900">টুলস</span>
        <span className="block text-xs text-gray-500 mt-0.5">
          আজকের সংবাদ, সরকারি ছুটি, ডলার-টাকার রেট ও লাইভ দুর্যোগ তথ্য
        </span>
      </span>
      <span className="shrink-0 flex items-center gap-0.5 text-xs font-bold px-3 min-h-[44px] rounded-full text-white"
        style={{ background: VIOLET }}>
        খুলুন <Ic i={ChevronRight} s={14} />
      </span>
    </button>
  )
}
