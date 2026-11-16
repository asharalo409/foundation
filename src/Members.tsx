import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Printer, Search, X } from 'lucide-react'
import { ICONS } from './Icons'
import { roleLabel } from './roles'
import MemberView, { ROLE_COLOR, Photo } from './MemberView'
import { exportCsv, exportPdf } from './exportUtils'
import { playSound } from './sound'

// মেনু ও সাইড মেনুর জন্য "members" আইকন নিবন্ধন
ICONS.members = (
  <>
    <circle cx="12" cy="12" r="3" fill="currentColor" style={{ fillOpacity: 'var(--tint, .16)' }} />
    <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-25 12 12)" />
    <circle cx="19" cy="8" r="1.4" fill="currentColor" />
    <circle cx="5" cy="16" r="1.4" fill="currentColor" />
  </>
)

const ORDER = ['admin', 'president', 'general_secretary', 'cashier', 'health', 'sports', 'publicity', 'member']
const RING_MAX = 16
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')
const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')

function IdCard({ p, paid, w }: { p: any; paid: boolean; w: number | string }) {
  const c = ROLE_COLOR[p.role] || '#16a34a'
  return (
    <div data-mid={p.id}
      style={{
        width: w, borderRadius: 16, overflow: 'hidden', background: '#fff', color: '#111827',
        boxShadow: '0 10px 26px rgba(0,0,0,.25)', border: `2px solid ${c}`, textAlign: 'center',
      }}>
      <div style={{ height: 46, background: `linear-gradient(135deg, ${c}, ${c}99)` }} />
      <div style={{ marginTop: -30, display: 'flex', justifyContent: 'center' }}>
        <Photo p={p} size={60} ring="#fff" bg={c} />
      </div>
      <div style={{ padding: '6px 8px 10px' }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {p.full_name}
        </div>
        <span style={{
          display: 'inline-block', margin: '3px 0', padding: '1px 8px', borderRadius: 99,
          fontSize: 10, fontWeight: 700, background: c + '22', color: c,
        }}>
          {roleLabel(p.role)}
        </span>
        <div style={{ fontSize: 10, color: '#6b7280', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: p.is_active === false ? '#ef4444' : paid ? '#16a34a' : '#f59e0b' }} />
          {p.is_active === false ? 'নিষ্ক্রিয়' : (p.member_code || 'সদস্য')}
        </div>
      </div>
    </div>
  )
}

function Ring({ people, paid, onOpen }: { people: any[]; paid: Set<string>; onOpen: (id: string) => void }) {
  const n = people.length
  const W = 132
  const H = 176
  const R = n < 2 ? 0 : Math.max(170, Math.round((n * (W + 20)) / (2 * Math.PI)))
  const step = n ? 360 / n : 0
  const ringEl = useRef<HTMLDivElement>(null)
  const st = useRef({ a: 0, v: 0.018, drag: false, lastX: 0, moved: 0 })

  useEffect(() => {
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(48, t - last)
      last = t
      const s = st.current
      if (!s.drag) {
        const auto = reduce || n < 2 ? 0 : 0.018
        s.v += (auto - s.v) * 0.04
        s.a += s.v * dt
      }
      if (ringEl.current) ringEl.current.style.transform = `translateZ(${-R}px) rotateY(${s.a}deg)`
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [n, R])

  if (n === 0) return <p className="text-center text-sm text-gray-500 py-10">কোনো সদস্য পাওয়া যায়নি</p>

  return (
    <div
      style={{ perspective: 900, height: 300, overflow: 'hidden', position: 'relative', touchAction: 'pan-y', userSelect: 'none' }}
      onPointerDown={e => {
        const s = st.current
        s.drag = true
        s.lastX = e.clientX
        s.moved = 0
        s.v = 0
      }}
      onPointerMove={e => {
        const s = st.current
        if (!s.drag) return
        const dx = e.clientX - s.lastX
        s.lastX = e.clientX
        s.moved += Math.abs(dx)
        s.a += dx * 0.35
        s.v = Math.max(-0.4, Math.min(0.4, (dx * 0.35) / 16))
      }}
      onPointerUp={e => {
        const s = st.current
        s.drag = false
        if (s.moved < 8) {
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
          const card = el ? (el.closest('[data-mid]') as HTMLElement | null) : null
          if (card && card.dataset.mid) onOpen(card.dataset.mid)
        }
      }}
      onPointerCancel={() => { st.current.drag = false }}
      onPointerLeave={() => { st.current.drag = false }}
    >
      <div ref={ringEl}
        style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d' }}>
        {people.map((p, i) => (
          <div key={p.id}
            style={{
              position: 'absolute', left: 0, top: 0, width: W, marginLeft: -W / 2, marginTop: -H / 2,
              transform: `rotateY(${i * step}deg) translateZ(${R}px)`,
              backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
            }}>
            <IdCard p={p} paid={paid.has(p.id)} w={W} />
          </div>
        ))}
      </div>
    </div>
  )
}

function Rise({ people, paid, onOpen }: { people: any[]; paid: Set<string>; onOpen: (id: string) => void }) {
  if (people.length === 0) return <p className="text-center text-sm text-gray-500 py-10">কোনো সদস্য পাওয়া যায়নি</p>

  const cols: any[][] = [0, 1, 2].map(c => {
    const mine = people.filter((_, i) => i % 3 === c)
    let out = [...mine]
    while (mine.length && out.length < 6) out = out.concat(mine)
    return out
  })

  return (
    <div className="ob-stage"
      style={{
        height: 440, overflow: 'hidden', display: 'flex', gap: 12, justifyContent: 'center',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)',
        maskImage: 'linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)',
      }}>
      <style>{`
        @keyframes ob-up{from{transform:translateY(0)}to{transform:translateY(-50%)}}
        @keyframes ob-down{from{transform:translateY(-50%)}to{transform:translateY(0)}}
        .ob-col{animation-timing-function:linear;animation-iteration-count:infinite;will-change:transform}
        .ob-copy{display:flex;flex-direction:column;gap:14px;padding-bottom:14px}
        .ob-stage:hover .ob-col,.ob-stage:active .ob-col{animation-play-state:paused}
        @media (prefers-reduced-motion:reduce){.ob-col{animation:none !important}}
      `}</style>
      {cols.map((list, ci) => list.length > 0 && (
        <div key={ci} className="ob-col"
          style={{
            width: '31%',
            animationName: ci === 1 ? 'ob-down' : 'ob-up',
            animationDuration: list.length * 5 + 's',
          }}>
          {[0, 1].map(k => (
            <div key={k} className="ob-copy">
              {list.map((p, i) => (
                <div key={k + '-' + i} onClick={() => onOpen(p.id)} style={{ cursor: 'pointer' }}>
                  <IdCard p={p} paid={paid.has(p.id)} w="100%" />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function Members({ supabase, settings, member, onNav }: any) {
  const accent = settings?.theme_color || '#087a43'
  const [people, setPeople] = useState<any[] | null>(null)
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [totals, setTotals] = useState<Record<string, number>>({})
  const [mode, setMode] = useState<'ring' | 'rise' | 'grid'>('ring')
  const [sel, setSel] = useState<any>(null)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<'all' | 'active' | 'inactive' | 'committee'>('all')
  const [rf, setRf] = useState('all')
  const [grp, setGrp] = useState(0)

  useEffect(() => {
    const d = new Date()
    Promise.all([
      supabase.from('public_members')
        .select('id, full_name, photo_url, role, member_code, district, is_active, joined_at'),
      supabase.from('monthly_fees').select('member_id')
        .eq('year', d.getFullYear()).eq('month', d.getMonth() + 1).eq('status', 'paid'),
      supabase.from('donations').select('member_id, amount').not('member_id', 'is', null),
      supabase.from('members').select('id, full_name, phone, photo_url, role, member_code, district, is_active, joined_at'),
    ]).then(([a, b, c, mFull]: any) => {
      const byId = new Map<string, any>()
      ;(a.data || []).forEach((row: any) => {
        if (row?.id) byId.set(row.id, { ...row })
      })
      if (!mFull?.error && Array.isArray(mFull?.data)) {
        mFull.data.forEach((row: any) => {
          if (!row?.id) return
          const prev = byId.get(row.id) || {}
          byId.set(row.id, { ...prev, ...row, phone: row.phone || prev.phone || '' })
        })
      }

      const list = Array.from(byId.values())
        .map((x: any) => ({ ...x, phone: x.phone || '' }))
        .sort((x: any, y: any) => {
          const dx = ORDER.indexOf(x.role) - ORDER.indexOf(y.role)
          return dx !== 0 ? dx : String(x.member_code || '').localeCompare(String(y.member_code || ''))
        })
      setPeople(list)
      try {
        const want = sessionStorage.getItem('open-member')
        if (want) {
          sessionStorage.removeItem('open-member')
          const hit = list.find((x: any) => x.id === want)
          if (hit) setSel(hit)
        }
      } catch {}
      setPaid(new Set((b.data || []).map((x: any) => x.member_id)))
      const t: Record<string, number> = {}
      ;(c.data || []).forEach((x: any) => { t[x.member_id] = (t[x.member_id] || 0) + Number(x.amount) })
      setTotals(t)
    })
  }, [])

  useEffect(() => {
    const onOpen = (e: any) => {
      const id = e?.detail
      if (id && Array.isArray(people)) {
        const hit = people.find((x: any) => x.id === id)
        if (hit) setSel(hit)
      }
    }
    window.addEventListener('open-member-detail', onOpen)
    return () => window.removeEventListener('open-member-detail', onOpen)
  }, [people])

  const all = people || []

  const catCounts = useMemo(() => ({
    all: all.length,
    active: all.filter(p => p.is_active !== false).length,
    inactive: all.filter(p => p.is_active === false).length,
    committee: all.filter(p => p.role && p.role !== 'member' && p.is_active !== false).length,
  }), [all])

  const filtered = useMemo(() => {
    const raw = q.trim().toLowerCase()
    const digits = raw.replace(/\D/g, '')
    return all.filter(p => {
      if (cat === 'active' && p.is_active === false) return false
      if (cat === 'inactive' && p.is_active !== false) return false
      if (cat === 'committee' && (!p.role || p.role === 'member' || p.is_active === false)) return false
      if (rf !== 'all' && p.role !== rf) return false
      if (!raw) return true
      const hay = [p.full_name, p.phone, p.member_code, p.district].join(' ').toLowerCase()
      if (hay.includes(raw)) return true
      if (digits && String(p.phone || '').replace(/\D/g, '').includes(digits)) return true
      return false
    })
  }, [all, q, cat, rf])

  function open(id: string) {
    const p = all.find(x => x.id === id)
    if (p) {
      setSel(p)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function handleExportMembers(kind: 'csv' | 'pdf') {
    if (!filtered.length) {
      playSound('error')
      return
    }
    playSound('success')
    const headers = ['নাম', 'পদবী', 'সদস্য আইডি', 'জেলা', 'মোবাইল', 'এ মাসের ফি', 'মোট দান (টাকা)', 'অবস্থা']
    const rows = filtered.map(p => [
      p.full_name || '-',
      roleLabel(p.role),
      p.member_code || '-',
      p.district || '-',
      p.phone || '-',
      paid.has(p.id) ? 'পরিশোধিত' : 'বাকি',
      Math.round(totals[p.id] || 0),
      p.is_active === false ? 'নিষ্ক্রিয়' : 'সক্রিয়',
    ])
    const dateStr = new Date().toLocaleDateString('en-CA')
    if (kind === 'csv') {
      exportCsv(`manobseba-members-${dateStr}`, headers, rows)
    } else {
      exportPdf({
        title: 'সদস্য মণ্ডলীর তালিকা',
        subtitle: `মোট প্রদর্শিত সদস্য: ${bn(filtered.length)} জন`,
        headers,
        rows,
        orgName: settings?.org_name || 'মানবসেবা ফাউন্ডেশন',
        summaryLines: [
          `মোট সদস্য: ${bn(all.length)} জন`,
          `এ মাসের ফি পরিশোধ: ${bn(all.filter(p => paid.has(p.id)).length)} জন`,
        ],
      })
    }
  }

  if (sel) {
    return (
      <MemberView supabase={supabase} settings={settings} p={sel} selfId={member?.id}
        onBack={() => { setSel(null); window.scrollTo({ top: 0, behavior: 'smooth' }) }} onNav={onNav} />
    )
  }

  if (people === null) return <p className="text-center text-sm text-gray-500 py-10">লোড হচ্ছে...</p>

  const groups = Math.max(1, Math.ceil(filtered.length / RING_MAX))
  const g = Math.min(grp, groups - 1)
  const ringPeople = filtered.slice(g * RING_MAX, (g + 1) * RING_MAX)
  const roleChips: [string, string][] = [['all', 'সবাই'], ...ORDER.filter(r => all.some(p => p.role === r)).map(r => [r, roleLabel(r)] as [string, string])]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold" style={{ color: accent }}>সবার আইডি কার্ড · ছুঁলে তার ড্যাশবোর্ড</p>
          <h2 className="text-xl font-bold">সদস্য মণ্ডলী</h2>
          <p className="text-xs text-gray-500">
            মোট সদস্য {bn(all.length)} জন · এ মাসের ফি দিয়েছেন {bn(all.filter(p => paid.has(p.id)).length)} জন
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleExportMembers('csv')}
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-bold inline-flex items-center gap-1 hover:bg-gray-50"
          >
            <Download size={14} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportMembers('pdf')}
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1"
            style={{ background: accent }}
          >
            <Printer size={14} />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* নাম বা মোবাইল নম্বর দিয়ে তাৎক্ষণিক অনুসন্ধান */}
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          className="w-full border border-gray-300 rounded-xl pl-9 pr-9 py-2.5 text-sm bg-white outline-none focus:border-green-600 shadow-xs"
          placeholder="নাম বা মোবাইল নম্বর দিয়ে সদস্য খুঁজুন..."
          value={q}
          onChange={e => {
            setQ(e.target.value)
            setGrp(0)
          }}
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            aria-label="অনুসন্ধান মুছুন"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ক্যাটাগরি ফিল্টার: সবাই / সক্রিয় / নিষ্ক্রিয় / কমিটি সদস্য */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          ['all', `সবাই (${bn(catCounts.all)})`],
          ['active', `সক্রিয় (${bn(catCounts.active)})`],
          ['inactive', `নিষ্ক্রিয় (${bn(catCounts.inactive)})`],
          ['committee', `কমিটি সদস্য (${bn(catCounts.committee)})`],
        ] as ['all' | 'active' | 'inactive' | 'committee', string][]).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setCat(k)
              setGrp(0)
            }}
            className={
              'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ' +
              (cat === k ? 'text-white shadow-xs' : 'bg-white border text-gray-700')
            }
            style={cat === k ? { background: accent } : undefined}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {([['ring', 'ঘূর্ণি'], ['rise', 'ভাসমান'], ['grid', 'তালিকা']] as [string, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setMode(k as any)}
            className={'flex-1 py-2 rounded-lg text-sm font-semibold ' + (mode === k ? 'text-white' : 'bg-white border')}
            style={mode === k ? { background: accent } : undefined}>
            {l}
          </button>
        ))}
      </div>

      {mode === 'ring' && (
        <div className="space-y-2">
          <Ring key={g + '-' + filtered.length} people={ringPeople} paid={paid} onOpen={open} />
          <p className="text-[11px] text-gray-500 text-center">আঙুল দিয়ে টেনে ঘোরান · কার্ডে ট্যাপ করুন</p>
          {groups > 1 && (
            <div className="flex items-center justify-between gap-2">
              <button disabled={g <= 0} className="flex-1 border rounded-lg py-2 text-sm font-semibold disabled:opacity-40 bg-white"
                onClick={() => setGrp(g - 1)}>‹ আগের দল</button>
              <span className="text-xs text-gray-500 whitespace-nowrap">দল {bn(g + 1)} / {bn(groups)}</span>
              <button disabled={g >= groups - 1} className="flex-1 border rounded-lg py-2 text-sm font-semibold disabled:opacity-40 bg-white"
                onClick={() => setGrp(g + 1)}>পরের দল ›</button>
            </div>
          )}
        </div>
      )}

      {mode === 'rise' && (
        <div className="space-y-2">
          <Rise people={filtered} paid={paid} onOpen={open} />
          <p className="text-[11px] text-gray-500 text-center">কার্ডে ট্যাপ করুন · ধরে রাখলে থামবে</p>
        </div>
      )}

      {mode === 'grid' && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {roleChips.map(([k, l]) => (
              <button key={k} onClick={() => setRf(k)}
                className={'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ' + (rf === k ? 'text-white' : 'bg-white border')}
                style={rf === k ? { background: accent } : undefined}>
                {l}
              </button>
            ))}
          </div>
          {filtered.length === 0 && <p className="text-center text-sm text-gray-500 py-6">কোনো সদস্য পাওয়া যায়নি</p>}
          {filtered.map(p => {
            const c = ROLE_COLOR[p.role] || '#16a34a'
            return (
              <button key={p.id} onClick={() => open(p.id)}
                className="w-full bg-white rounded-2xl shadow-sm p-3 flex items-center gap-3 text-left"
                style={{ borderLeft: `4px solid ${c}` }}>
                <Photo p={p} size={52} ring={c} bg={c} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-bold text-sm truncate">{p.full_name}</p>
                    {p.is_active === false && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 shrink-0">
                        নিষ্ক্রিয়
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 truncate">
                    <span style={{ color: c }} className="font-semibold">{roleLabel(p.role)}</span>
                    {p.member_code ? ' · ' + p.member_code : ''}{p.phone ? ' · ' + p.phone : ''}{p.district ? ' · ' + p.district : ''}
                  </p>
                  <p className="text-[11px] mt-0.5 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: p.is_active === false ? '#ef4444' : paid.has(p.id) ? '#16a34a' : '#f59e0b' }} />
                    {p.is_active === false ? 'সদস্যপদ নিষ্ক্রিয়' : paid.has(p.id) ? 'এ মাসের ফি দিয়েছেন' : 'এ মাসের ফি বাকি'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold" style={{ color: accent }}>{taka(totals[p.id] || 0)}</p>
                  <p className="text-[10px] text-gray-400">মোট দান</p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
