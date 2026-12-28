import { useEffect, useMemo, useState } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { fmtDT } from './time'

const toBn = (s: string | number) => String(s).replace(/\d/g, x => '০১২৩৪৫৬৭৮৯'[Number(x)])
const bn = (n: number) => Math.round(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + bn(n)
const compact = (n: number) => {
  const a = Math.abs(n)
  const sg = n < 0 ? '−' : ''
  const f = (x: number) => toBn(Number(x.toFixed(1)))
  if (a >= 1e7) return sg + '৳' + f(a / 1e7) + ' কোটি'
  if (a >= 1e5) return sg + '৳' + f(a / 1e5) + ' লাখ'
  if (a >= 1e3) return sg + '৳' + f(a / 1e3) + ' হাজার'
  return sg + '৳' + toBn(Math.round(a))
}
const axis = (n: number) => {
  if (n >= 1e5) return toBn(Number((n / 1e5).toFixed(1))) + 'ল'
  if (n >= 1e3) return toBn(Number((n / 1e3).toFixed(1))) + 'হা'
  return toBn(Math.round(n))
}

const MON = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const PAL = ['#AF50FF', '#22B573', '#F4506A', '#3EA8F5', '#FFB020', '#C77DFF', '#2DD4BF', '#94A3B8']
const CATPAL = ['#AF50FF', '#7C3AED', '#38BDF8', '#F59E0B']
const VIOLET = '#AF50FF'
const VIOLET_D = '#7C3AED'
const INK = '#17171C'
const MUTED = '#6B6B6B'
const FAINT = '#9CA3AF'
const LINE = '#E8E6EC'
const ymOf = (y: number, m: number) => y * 12 + (m - 1)
const ymStr = (s: string) => ymOf(Number(s.slice(0, 4)), Number(s.slice(5, 7)))
const ymLabel = (ym: number) => MON[ym % 12] + ' ' + toBn(Math.floor(ym / 12)).slice(2)
const ymFull = (ym: number) => MON[ym % 12] + ' ' + toBn(Math.floor(ym / 12))
const sumA = (a: number[]) => a.reduce((t, x) => t + x, 0)
const chg = (a: number, b: number | null) => (b === null || b === 0 ? null : ((a - b) / b) * 100)
const fmtDate = (s: string) => {
  const y = Number(s.slice(0, 4))
  const m = Number(s.slice(5, 7))
  const dd = Number(s.slice(8, 10))
  if (!y || !m || !dd) return s
  return toBn(dd) + ' ' + MON[m - 1] + ', ' + toBn(y)
}
const TH: any = {
  textAlign: 'left', color: MUTED, fontWeight: 600, fontSize: 12,
  padding: '8px 6px', borderBottom: '1px solid ' + LINE, whiteSpace: 'nowrap',
}
const TD: any = { padding: '10px 6px', borderBottom: '1px solid #F1EFF3', verticalAlign: 'middle', color: INK }
const chip = (on: boolean): any => ({
  padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0,
  border: '1px solid ' + (on ? VIOLET : LINE), background: on ? VIOLET : '#fff', color: on ? '#fff' : INK,
})

const PRESETS: [string, string][] = [['3', '৩ মাস'], ['6', '৬ মাস'], ['12', '১২ মাস'], ['y', 'এ বছর'], ['all', 'সব']]

function Spark({ vals, color }: { vals: number[]; color: string }) {
  const W = 100
  const H = 34
  if (vals.length < 2) return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" />
  const mn = Math.min(...vals)
  const mx = Math.max(...vals)
  const rg = mx - mn || 1
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - 4 - ((v - mn) / rg) * (H - 8)])
  const dd = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" preserveAspectRatio="none">
      <path d={dd + ` L${W} ${H} L0 ${H} Z`} fill={color} opacity=".12" />
      <path d={dd} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Delta({ v, up = 'good', suffix = '%' }: { v: number | null; up?: 'good' | 'bad'; suffix?: string }) {
  if (v === null || !isFinite(v)) return <span style={{ fontSize: 11, color: FAINT }}>—</span>
  const pos = v > 0.05
  const neg = v < -0.05
  const good = up === 'good' ? pos : neg
  const bad = up === 'good' ? neg : pos
  const bg = good ? '#dcfce7' : bad ? '#fee2e2' : '#f1f5f9'
  const fg = good ? '#15803d' : bad ? '#b91c1c' : '#64748b'
  return (
    <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap" style={{ background: bg, color: fg }}>
      {pos ? <TrendingUp size={12} /> : neg ? <TrendingDown size={12} /> : '–'} {toBn(Math.abs(v).toFixed(1))}{suffix}
    </span>
  )
}

/* BoardUI-style KPI card: label, big value, trend pill, full-width sparkline */
function KpiCard({ label, value, trend, sub, spark, color }: any) {
  return (
    <div style={{ background: '#fff', border: '1px solid ' + LINE, borderRadius: 16, padding: 14, boxShadow: '0 1px 2px rgba(23,23,28,.04)' }}>
      <p style={{ fontSize: 13, color: MUTED }}>{label}</p>
      <p style={{ fontSize: 24, fontWeight: 800, color: INK, margin: '4px 0 2px', lineHeight: 1.15 }}>{value}</p>
      <div className="flex items-center gap-1.5 flex-wrap">
        {trend}
        {sub && <span style={{ fontSize: 11, color: FAINT }}>{sub}</span>}
      </div>
      <div style={{ height: 34, marginTop: 6 }}>
        <Spark vals={spark} color={color} />
      </div>
    </div>
  )
}

/* BoardUI-style white card on the light canvas */
function Card({ title, sub, right, children }: any) {
  return (
    <div style={{ background: '#fff', border: '1px solid ' + LINE, borderRadius: 16, padding: 16, color: INK, boxShadow: '0 1px 2px rgba(23,23,28,.04)' }}>
      <div className="flex items-start justify-between gap-2">
        <p style={{ fontSize: 16, fontWeight: 800, color: INK }}>{title}</p>
        {right}
      </div>
      {sub && <p style={{ fontSize: 13, color: MUTED, margin: '2px 0 14px' }}>{sub}</p>}
      <div style={{ marginTop: sub ? 0 : 12 }}>{children}</div>
    </div>
  )
}

/* Light combo chart: violet income bars, pale prev-year bars, dark expense line */
function BarChart({ labels, a, b, line, sel, onSel }: any) {
  const W = 340
  const H = 196
  const L = 38
  const R = 6
  const T = 10
  const B = 24
  const n = labels.length
  const mx = Math.max(1, ...a, ...b, ...line)
  const raw = mx / 4
  const p10 = Math.pow(10, Math.floor(Math.log10(raw)))
  const fr = raw / p10
  const step = (fr <= 1 ? 1 : fr <= 2 ? 2 : fr <= 5 ? 5 : 10) * p10
  const top = Math.max(step, Math.ceil(mx / step) * step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const cw = (W - L - R) / n
  const bw = Math.min(13, cw * 0.38)
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const cx = (i: number) => L + cw * i + cw / 2
  const skip = n > 12 ? 2 : 1
  const pts = line.map((v: number, i: number) => cx(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {ticks.map(t => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={INK} strokeOpacity=".07" />
          <text x={L - 5} y={y(t) + 3} textAnchor="end" fontSize="9" fill={MUTED}>{axis(t)}</text>
        </g>
      ))}
      {sel !== null && (
        <rect x={cx(sel) - cw / 2} y={T} width={cw} height={H - T - B} fill={VIOLET} fillOpacity=".06" rx="4" />
      )}
      {a.map((v: number, i: number) => (
        <g key={i}>
          <rect x={cx(i) - bw - 1} y={y(b[i])} width={bw} height={Math.max(0, H - B - y(b[i]))} rx="3" fill="#E4D7FC" />
          <rect x={cx(i) + 1} y={y(v)} width={bw} height={Math.max(0, H - B - y(v))} rx="3" fill={VIOLET} fillOpacity=".9" />
        </g>
      ))}
      {n > 1 && <polyline points={pts} fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {line.map((v: number, i: number) => (
        <circle key={i} cx={cx(i)} cy={y(v)} r="3" fill={INK} stroke="#fff" strokeWidth="1.2" />
      ))}
      {labels.map((l: string, i: number) => i % skip === 0 && (
        <text key={i} x={cx(i)} y={H - 8} textAnchor="middle" fontSize="8.5" fill={MUTED}>{l}</text>
      ))}
      {labels.map((_: string, i: number) => (
        <rect key={'c' + i} x={cx(i) - cw / 2} y={T} width={cw} height={H - T - B} fill="transparent"
          onClick={() => onSel(i)} style={{ cursor: 'pointer' }} />
      ))}
    </svg>
  )
}

function GrowthChart({ labels, mem, rate, accent }: any) {
  const W = 340
  const H = 176
  const L = 32
  const R = 32
  const T = 10
  const B = 22
  const n = labels.length
  const mtop = Math.max(4, Math.ceil(Math.max(1, ...mem) * 1.2))
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + ((W - L - R) * i) / (n - 1))
  const ym = (v: number) => T + (H - T - B) * (1 - v / mtop)
  const yr = (v: number) => T + (H - T - B) * (1 - v / 100)
  const base = H - B
  const area = mem.map((v: number, i: number) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + ym(v).toFixed(1)).join(' ')
  const line = rate.map((v: number, i: number) => x(i).toFixed(1) + ',' + yr(v).toFixed(1)).join(' ')
  const skip = n > 12 ? 2 : 1

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {[0, 0.5, 1].map(f => (
        <g key={f}>
          <line x1={L} x2={W - R} y1={ym(mtop * f)} y2={ym(mtop * f)} stroke="currentColor" strokeOpacity=".12" />
          <text x={L - 5} y={ym(mtop * f) + 3} textAnchor="end" fontSize="9" fill="currentColor" fillOpacity=".5">
            {toBn(Math.round(mtop * f))}
          </text>
          <text x={W - R + 5} y={yr(100 * f) + 3} fontSize="9" fill="#22B573">{toBn(Math.round(100 * f))}%</text>
        </g>
      ))}
      {n > 1 && <path d={`${area} L${x(n - 1).toFixed(1)} ${base} L${x(0).toFixed(1)} ${base} Z`} fill={accent} fillOpacity=".15" />}
      <path d={area} fill="none" stroke={accent} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {n > 1 && <polyline points={line} fill="none" stroke="#22B573" strokeWidth="2" strokeDasharray="4 3" />}
      {rate.map((v: number, i: number) => (
        <circle key={i} cx={x(i)} cy={yr(v)} r="2.4" fill="#22B573" stroke="#fff" strokeWidth="1" />
      ))}
      {labels.map((l: string, i: number) => i % skip === 0 && (
        <text key={i} x={x(i)} y={H - 7} textAnchor="middle" fontSize="8.5" fill="currentColor" fillOpacity=".55">{l}</text>
      ))}
    </svg>
  )
}

/* Donut with preview-style centre label (big % + category name) */
function Donut({ items, total, centerBig, centerSmall }: any) {
  const r = 54
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="relative shrink-0" style={{ width: 150, height: 150 }}>
      <svg viewBox="0 0 150 150" width="150" height="150" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="75" cy="75" r={r} fill="none" stroke={LINE} strokeWidth="22" />
        {total > 0 && items.map((it: any) => {
          const len = (it.v / total) * c
          const el = (
            <circle key={it.name} cx="75" cy="75" r={r} fill="none" stroke={it.color} strokeWidth="22"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />
          )
          acc += len
          return el
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p style={{ fontSize: 20, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{centerBig}</p>
        <p style={{ fontSize: 11, color: MUTED }}>{centerSmall}</p>
      </div>
    </div>
  )
}

export default function Executive({ supabase, settings, member, onNav }: any) {
  const accent = settings?.theme_color || '#AF50FF'
  const role = member?.role || ''
  const [d, setD] = useState<any>(null)
  const [preset, setPreset] = useState('12')
  const [fund, setFund] = useState('all')
  const [selIdx, setSelIdx] = useState<number | null>(null)
  const [stamp, setStamp] = useState('')
  const [busy, setBusy] = useState(false)
  const [srcTab, setSrcTab] = useState('all')

  async function load() {
    setBusy(true)
    const [f, dn, ex, fe, pm, pr, nt, ap, at, dr, pu, fr, te, bd]: any[] = await Promise.all([
      supabase.from('funds').select('id, name'),
      supabase.from('donations').select('amount, fund_id, member_id, donor_name, donated_on, created_at'),
      supabase.from('expenses').select('amount, fund_id, spent_on, category'),
      supabase.from('monthly_fees').select('member_id, year, month, amount, status, paid_on'),
      supabase.from('public_members').select('id, district, role, is_active, joined_at'),
      supabase.from('projects').select('goal, fund_id, status'),
      supabase.from('notices').select('id, title, kind, is_urgent, created_at').neq('kind', 'gallery')
        .order('created_at', { ascending: false }).limit(3),
      supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('applications').select('id', { count: 'exact', head: true }),
      supabase.from('donation_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('public_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('field_reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('testimonials').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('blood_donors_public').select('id, available, created_at, total_donations'),
    ])
    const errs = ([['তহবিল', f], ['অনুদান', dn], ['খরচ', ex], ['ফি', fe], ['সদস্য', pm]] as [string, any][])
      .filter(([, r]) => r.error).map(([n]) => n)
    setD({
      funds: f.data || [],
      don: dn.data || [],
      exp: ex.data || [],
      fees: fe.data || [],
      people: pm.data || [],
      projects: pr.data || [],
      notices: nt.data || [],
      apps: ap.error ? null : ap.count ?? 0,
      appsTotal: at.error ? null : at.count ?? 0,
      reqs: dr.error ? null : dr.count ?? 0,
      pub: pu.error ? null : pu.count ?? 0,
      reports: fr.error ? null : fr.count ?? 0,
      voices: te.error ? null : te.count ?? 0,
      donors: bd.error ? null : (bd.data || []),
      errs,
    })
    setStamp(new Date().toISOString())
    setBusy(false)
  }
  useEffect(() => { load() }, [])

  const M = useMemo(() => {
    if (!d) return null
    const nd = new Date()
    const nowYM = ymOf(nd.getFullYear(), nd.getMonth() + 1)
    const generalId = d.funds.find((f: any) => (f.name || '').includes('সাধারণ'))?.id || d.funds[0]?.id
    const dateYM = (s: string) => {
      const t = (s || '').slice(0, 10)
      return t.length >= 7 ? ymStr(t) : NaN
    }

    const incAll: any[] = []
    d.don.forEach((x: any) => {
      const ym = dateYM(x.donated_on || x.created_at)
      if (!isNaN(ym)) incAll.push({ a: Number(x.amount), f: x.fund_id, ym, m: x.member_id, nm: x.donor_name })
    })
    d.fees.forEach((x: any) => {
      if (x.status !== 'paid') return
      const p = x.paid_on ? dateYM(x.paid_on) : NaN
      incAll.push({ a: Number(x.amount), f: generalId, ym: isNaN(p) ? ymOf(x.year, x.month) : p, m: x.member_id, nm: null, fee: true })
    })
    const expAll: any[] = []
    d.exp.forEach((x: any) => {
      const ym = dateYM(x.spent_on)
      if (!isNaN(ym)) expAll.push({ a: Number(x.amount), f: x.fund_id, ym, c: x.category })
    })

    const inF = incAll.filter(x => fund === 'all' || x.f === fund)
    const exF = expAll.filter(x => fund === 'all' || x.f === fund)
    const firstYM = Math.min(nowYM, ...inF.map(x => x.ym), ...exF.map(x => x.ym))

    let s = nowYM - 11
    if (preset === 'y') s = Math.floor(nowYM / 12) * 12
    else if (preset === 'all') s = firstYM
    else s = nowYM - Number(preset) + 1
    const e = nowYM
    const len = e - s + 1
    const ps = s - len
    const pe = s - 1
    const hasPrev = preset !== 'all'

    const rangeSum = (list: any[], a: number, b: number) => list.reduce((t, x) => (x.ym >= a && x.ym <= b ? t + x.a : t), 0)
    const income = rangeSum(inF, s, e)
    const expense = rangeSum(exF, s, e)
    const pIncome = hasPrev ? rangeSum(inF, ps, pe) : null
    const pExpense = hasPrev ? rangeSum(exF, ps, pe) : null

    const mStart = Math.max(s, e - 23)
    const months = Array.from({ length: e - mStart + 1 }, (_, i) => mStart + i)
    const byMonth = (list: any[]) => months.map(ym => list.reduce((t, x) => (x.ym === ym ? t + x.a : t), 0))
    const incM = byMonth(inF)
    const expM = byMonth(exF)
    const prevYM = months.map(ym => inF.reduce((t, x) => (x.ym === ym - 12 ? t + x.a : t), 0))
    const cum = months.map(ym =>
      inF.reduce((t, x) => (x.ym <= ym ? t + x.a : t), 0) - exF.reduce((t, x) => (x.ym <= ym ? t + x.a : t), 0))
    const balance = inF.reduce((t, x) => t + x.a, 0) - exF.reduce((t, x) => t + x.a, 0)
    const net = income - expense

    const act = d.people.filter((p: any) => p.is_active !== false)
    const joinYM = (p: any) => (p.joined_at ? ymStr(String(p.joined_at).slice(0, 10)) : -Infinity)
    const memAt = (ym: number) => act.filter((p: any) => joinYM(p) <= ym).length
    const memM = months.map(memAt)
    const newIn = (a: number, b: number) => act.filter((p: any) => joinYM(p) >= a && joinYM(p) <= b).length
    const paidSet = (ym: number) =>
      new Set(d.fees.filter((f: any) => f.status === 'paid' && ymOf(f.year, f.month) === ym).map((f: any) => f.member_id))
    const rateAt = (ym: number) => {
      const ids = paidSet(ym)
      const c = act.filter((p: any) => ids.has(p.id)).length
      return Math.round((c / Math.max(1, memAt(ym))) * 100)
    }
    const rateM = months.map(rateAt)
    const paidNow = paidSet(nowYM)
    const paidNowN = act.filter((p: any) => paidNow.has(p.id)).length
    const duesN = Math.max(0, act.length - paidNowN)

    const rate = rateM[rateM.length - 1] ?? 0
    const ratePrev = rateM.length > 1 ? rateM[rateM.length - 2] : null

    const inRange = (list: any[], a: number, b: number) => list.filter(x => x.ym >= a && x.ym <= b)
    const donCur = inRange(inF.filter(x => !x.fee), s, e)
    const donPrev = hasPrev ? inRange(inF.filter(x => !x.fee), ps, pe) : []
    const avgDon = donCur.length ? sumA(donCur.map(x => x.a)) / donCur.length : 0
    const avgDonP = hasPrev && donPrev.length ? sumA(donPrev.map(x => x.a)) / donPrev.length : null
    const donorsOf = (l: any[]) => new Set(l.map(x => x.m || 'n:' + (x.nm || '?'))).size
    const donors = donorsOf(donCur)
    const donorsP = hasPrev ? donorsOf(donPrev) : null
    const newM = newIn(s, e)
    const newP = hasPrev ? newIn(ps, pe) : null
    const avgInc = income / len
    const avgIncP = pIncome === null ? null : pIncome / len
    const ratio = income > 0 ? (expense / income) * 100 : 0
    const ratioP = pIncome && pIncome > 0 && pExpense !== null ? (pExpense / pIncome) * 100 : null

    const fundName = (id: string) => d.funds.find((f: any) => f.id === id)?.name || 'অন্যান্য'
    const byFund: Record<string, number> = {}
    inRange(inF, s, e).forEach(x => { byFund[x.f] = (byFund[x.f] || 0) + x.a })
    const donut = Object.entries(byFund).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      .map(([id, v], i) => ({ name: fundName(id), v, color: PAL[i % PAL.length] }))

    const allIn: Record<string, number> = {}
    const allEx: Record<string, number> = {}
    incAll.forEach(x => { allIn[x.f] = (allIn[x.f] || 0) + x.a })
    expAll.forEach(x => { allEx[x.f] = (allEx[x.f] || 0) + x.a })
    const over = d.funds.filter((f: any) => (allEx[f.id] || 0) > (allIn[f.id] || 0))

    const donorIds = new Set(d.don.map((x: any) => x.member_id).filter(Boolean))
    const last3 = [nowYM, nowYM - 1, nowYM - 2].map(paidSet)
    const regular = act.filter((p: any) => last3.every(st => st.has(p.id))).length
    const funnel: [string, number][] = []
    if (d.appsTotal !== null && d.appsTotal >= act.length) funnel.push(['আবেদন জমা', d.appsTotal])
    funnel.push(['সক্রিয় সদস্য', act.length])
    funnel.push(['এ মাসে ফি দিয়েছেন', paidNowN])
    funnel.push(['দান করেছেন (একবার বা বেশি)', act.filter((p: any) => donorIds.has(p.id)).length])
    funnel.push(['নিয়মিত (শেষ ৩ মাস ফি)', regular])

    const dist: Record<string, number> = {}
    act.forEach((p: any) => {
      const k = (p.district || '').trim() || 'অজানা'
      dist[k] = (dist[k] || 0) + 1
    })
    const districts = Object.entries(dist).sort((a, b) => b[1] - a[1]).slice(0, 5)

    const goal = d.projects.filter((p: any) => p.status === 'active').reduce((t: number, p: any) => t + Number(p.goal || 0), 0)
    const pFunds = Array.from(new Set(d.projects.filter((p: any) => p.status === 'active' && p.fund_id).map((p: any) => p.fund_id)))
    const collected = pFunds.reduce((t: number, id: any) =>
      t + d.don.filter((x: any) => x.fund_id === id).reduce((u: number, x: any) => u + Number(x.amount), 0), 0)

    /* ---- BoardUI widgets, derived from the same loaded data ---- */
    const incNow = rangeSum(inF, nowYM, nowYM)
    const expNow = rangeSum(exF, nowYM, nowYM)
    const incPrevM = rangeSum(inF, nowYM - 1, nowYM - 1)
    const expPrevM = rangeSum(exF, nowYM - 1, nowYM - 1)
    const newThisMonth = newIn(nowYM, nowYM)

    const feeRows = inRange(inF, s, e).filter((x: any) => x.fee)
    const feesRange = sumA(feeRows.map((x: any) => x.a))
    const donByFund: Record<string, number> = {}
    inRange(inF, s, e).filter((x: any) => !x.fee).forEach((x: any) => { donByFund[x.f] = (donByFund[x.f] || 0) + x.a })
    const zakatIds = new Set(d.funds.filter((f: any) => (f.name || '').includes('যাকাত')).map((f: any) => f.id))
    const donRows = Object.entries(donByFund).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      .map(([id, v]) => ({ id, name: fundName(id), v, zakat: zakatIds.has(id) }))
    const zakatRange = donRows.filter(r => r.zakat).reduce((t, r) => t + r.v, 0)

    const catMap: Record<string, number> = {}
    exF.filter((x: any) => x.ym >= s && x.ym <= e).forEach((x: any) => {
      const k = (x.c || '').trim() || fundName(x.f)
      catMap[k] = (catMap[k] || 0) + x.a
    })
    const catSorted = Object.entries(catMap).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    const expCats = catSorted.slice(0, 4).map(([name, v], i) => ({ name, v, color: CATPAL[i % CATPAL.length] }))
    const catRest = catSorted.slice(4).reduce((t, [, v]) => t + v, 0)
    if (catRest > 0) expCats.push({ name: 'অন্যান্য', v: catRest, color: '#94A3B8' })

    const txns: any[] = []
    d.don.forEach((x: any) => {
      if (fund !== 'all' && x.fund_id !== fund) return
      const dt = String(x.donated_on || x.created_at || '').slice(0, 10)
      if (dt.length < 10) return
      txns.push({ title: fundName(x.fund_id), detail: x.donor_name || (x.member_id ? 'সদস্য অনুদান' : 'অনুদান'), type: 'in', date: dt, a: Number(x.amount) })
    })
    d.fees.forEach((x: any) => {
      if (x.status !== 'paid') return
      if (fund !== 'all' && fund !== generalId) return
      const dt = x.paid_on ? String(x.paid_on).slice(0, 10) : `${x.year}-${String(x.month).padStart(2, '0')}-01`
      txns.push({ title: 'মাসিক চাঁদা', detail: MON[x.month - 1] + ' ' + toBn(x.year), type: 'in', date: dt, a: Number(x.amount) })
    })
    d.exp.forEach((x: any) => {
      if (fund !== 'all' && x.fund_id !== fund) return
      const dt = String(x.spent_on || '').slice(0, 10)
      if (dt.length < 10) return
      const cat = (x.category || '').trim()
      txns.push({ title: cat || fundName(x.fund_id), detail: cat ? fundName(x.fund_id) : 'খরচ', type: 'out', date: dt, a: Number(x.amount) })
    })
    txns.sort((a, b) => b.date.localeCompare(a.date))
    const recentTx = txns.slice(0, 8)

    const donorList = d.donors as any[] | null
    const donorTotal = donorList ? donorList.length : null
    const donorAvail = donorList ? donorList.filter((x: any) => x.available !== false).length : 0
    const donorGiven = donorList ? donorList.reduce((t: number, x: any) => t + (Number(x.total_donations) || 0), 0) : 0
    const donorSpark = months.map(ym => (donorList
      ? donorList.filter((x: any) => x.created_at && ymStr(String(x.created_at).slice(0, 10)) <= ym).length
      : 0))

    const insights: string[] = []
    const c1 = chg(income, pIncome)
    if (c1 !== null) insights.push('এই সময়ে আয় আগের সমান সময়ের চেয়ে ' + toBn(Math.abs(c1).toFixed(1)) + '% ' + (c1 >= 0 ? 'বেশি' : 'কম') + '।')
    if (donut.length && income > 0) insights.push('সবচেয়ে বেশি আয় এসেছে "' + donut[0].name + '" খাত থেকে (' + toBn(Math.round((donut[0].v / income) * 100)) + '%)।')
    const bi = incM.indexOf(Math.max(...incM))
    if (incM.length && incM[bi] > 0) insights.push('সর্বোচ্চ মাসিক আয় ' + ymFull(months[bi]) + ' মাসে (' + compact(incM[bi]) + ')।')
    insights.push('এ মাসে ' + toBn(rate) + '% সদস্য ফি দিয়েছেন, ' + bn(duesN) + ' জনের ফি বাকি।')
    if (income > 0) insights.push('প্রতি ১০০ টাকা আয়ে ' + toBn(Math.round(ratio)) + ' টাকা খরচ হয়েছে।')

    return {
      nowYM, s, e, hasPrev, months, labels: months.map(ymLabel),
      income, expense, pIncome, pExpense, balance, net, incM, expM, prevYM, cum,
      act, memM, rateM, rate, ratePrev, paidNowN, duesN, newM, newP,
      avgDon, avgDonP, donors, donorsP, avgInc, avgIncP, ratio, ratioP,
      donut, over, funnel, districts, goal, collected, insights,
      incNow, expNow, incPrevM, expPrevM, newThisMonth,
      feesRange, feeCount: feeRows.length, donRows, zakatRange, expCats, recentTx,
      donorTotal, donorAvail, donorGiven, donorSpark,
    }
  }, [d, preset, fund])

  if (!d || !M) return <p style={{ textAlign: 'center', fontSize: 14, color: MUTED, padding: '40px 0' }}>ড্যাশবোর্ড লোড হচ্ছে...</p>

  const has = (...r: string[]) => r.includes(role)
  const alerts: { tone: string; text: string; tab: string }[] = []
  if (has('admin', 'cashier') && d.reqs) alerts.push({ tone: '#d97706', text: bn(d.reqs) + 'টি অনুদানের তথ্য যাচাইয়ের অপেক্ষায়', tab: 'finance' })
  if (has('admin') && d.apps) alerts.push({ tone: '#2563eb', text: bn(d.apps) + 'টি নতুন সদস্য আবেদন', tab: 'admin' })
  if (has('admin', 'health', 'president', 'general_secretary') && d.pub) {
    alerts.push({ tone: '#dc2626', text: bn(d.pub) + 'টি জনসাধারণের আবেদন বাকি', tab: role === 'health' ? 'blood' : role === 'admin' ? 'admin' : 'volunteers' })
  }
  if (has('admin', 'president', 'general_secretary') && d.reports) alerts.push({ tone: '#d97706', text: bn(d.reports) + 'টি কাজের রিপোর্ট যাচাই বাকি', tab: 'works' })
  if (has('admin', 'president', 'publicity') && d.voices) alerts.push({ tone: '#2563eb', text: bn(d.voices) + 'টি মতামত যাচাই বাকি', tab: role === 'admin' ? 'admin' : 'voices' })
  if (M.duesN > 0) alerts.push({ tone: '#d97706', text: bn(M.duesN) + ' জন সদস্যের এ মাসের ফি বাকি', tab: 'members' })
  M.over.forEach((f: any) => alerts.push({ tone: '#dc2626', text: '"' + f.name + '" খাতে ব্যয় আয়ের চেয়ে বেশি', tab: 'ledger' }))

  const last = M.months.length - 1
  const sel = selIdx !== null && selIdx <= last ? selIdx : last
  const goalPct = M.goal > 0 ? Math.min(100, Math.round((M.collected / M.goal) * 100)) : 0
  const firstFun = M.funnel[0][1] || 1

  const rows: [string, string, string, number | null, 'good' | 'bad'][] = [
    ['গড় দানের পরিমাণ', taka(M.avgDon), M.avgDonP === null ? '—' : taka(M.avgDonP), chg(M.avgDon, M.avgDonP), 'good'],
    ['দানকারীর সংখ্যা', bn(M.donors), M.donorsP === null ? '—' : bn(M.donorsP), chg(M.donors, M.donorsP), 'good'],
    ['নতুন সদস্য', bn(M.newM), M.newP === null ? '—' : bn(M.newP), chg(M.newM, M.newP), 'good'],
    ['গড় মাসিক আয়', compact(M.avgInc), M.avgIncP === null ? '—' : compact(M.avgIncP), chg(M.avgInc, M.avgIncP), 'good'],
    ['ব্যয়ের অনুপাত', toBn(Math.round(M.ratio)) + '%', M.ratioP === null ? '—' : toBn(Math.round(M.ratioP)) + '%', M.ratioP === null ? null : M.ratio - M.ratioP, 'bad'],
  ]

  function exportCsv() {
    const out: (string | number)[][] = [['মাস', 'আয়', 'ব্যয়', 'নিট', 'সদস্য', 'ফি আদায় %']]
    M!.months.forEach((ym, i) => {
      out.push([Math.floor(ym / 12) + '-' + String((ym % 12) + 1).padStart(2, '0'), M!.incM[i], M!.expM[i], M!.incM[i] - M!.expM[i], M!.memM[i], M!.rateM[i]])
    })
    const csv = '\uFEFF' + out.map(r => r.join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'dashboard-report.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const donOther = M.donRows.filter(r => !r.zakat).reduce((t, r) => t + r.v, 0)
  const srcTabs = [
    { key: 'all', label: 'সব', amt: M.income },
    { key: 'fee', label: 'মাসিক চাঁদা', amt: M.feesRange },
    { key: 'don', label: 'অনুদান', amt: donOther },
    { key: 'zakat', label: 'যাকাত', amt: M.zakatRange },
  ]
  const srcRows: { name: string; v: number; color: string }[] =
    srcTab === 'all'
      ? [...(M.feesRange > 0 ? [{ name: 'মাসিক চাঁদা (ফি)', v: M.feesRange, color: VIOLET }] : []),
        ...M.donRows.map((r, i) => ({ name: r.name, v: r.v, color: PAL[(i + 1) % PAL.length] }))]
      : srcTab === 'fee'
        ? (M.feesRange > 0 ? [{ name: 'মাসিক ফি (' + bn(M.feeCount) + 'টি পেমেন্ট)', v: M.feesRange, color: VIOLET }] : [])
        : M.donRows.filter(r => (srcTab === 'zakat' ? r.zakat : !r.zakat))
          .map((r, i) => ({ name: r.name, v: r.v, color: PAL[i % PAL.length] }))

  return (
    <div className="space-y-4" style={{ background: '#F4F4F6', color: INK, borderRadius: 20, padding: 12 }}>
      {/* Header card */}
      <div style={{ background: '#fff', border: '1px solid ' + LINE, borderRadius: 16, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 1px 2px rgba(23,23,28,.04)' }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#AF50FF,#7C3AED)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, flexShrink: 0 }}>
          {(settings?.org_name || 'ফাউন্ডেশন').slice(0, 1)}
        </div>
        <div className="min-w-0">
          <h2 style={{ fontSize: 19, fontWeight: 800, color: INK, lineHeight: 1.3 }}>সম্মিলিত ড্যাশবোর্ড</h2>
          <p style={{ fontSize: 13, color: MUTED }}>আয়-ব্যয়, সদস্য ও কাজের সর্বশেষ চিত্র</p>
        </div>
        <span style={{ marginLeft: 'auto', background: '#F3E8FF', color: VIOLET_D, fontSize: 12, fontWeight: 700, padding: '6px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>
          {ymFull(M.nowYM)}
        </span>
      </div>

      {/* Controls: period presets + fund chips */}
      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {PRESETS.map(([k, l]) => (
            <button key={k} onClick={() => { setPreset(k); setSelIdx(null) }} style={chip(preset === k)}>{l}</button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 items-center">
          <button onClick={() => setFund('all')} style={chip(fund === 'all')}>সব খাত</button>
          {d.funds.map((f: any) => (
            <button key={f.id} onClick={() => setFund(f.id)} style={chip(fund === f.id)}>{f.name}</button>
          ))}
          <button onClick={load} disabled={busy} style={{ ...chip(false), opacity: busy ? 0.5 : 1 }}>
            {busy ? '...' : '↻ রিফ্রেশ'}
          </button>
          <button onClick={exportCsv} style={{ ...chip(false), background: VIOLET_D, borderColor: VIOLET_D, color: '#fff' }}>
            রিপোর্ট ডাউনলোড
          </button>
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="মোট সংগ্রহ (এই মাস)" value={compact(M.incNow)} color={VIOLET} spark={M.incM}
          trend={<Delta v={chg(M.incNow, M.incPrevM)} />} sub="গত মাসের চেয়ে" />
        <KpiCard label="মোট খরচ (এই মাস)" value={compact(M.expNow)} color="#DC2626" spark={M.expM}
          trend={<Delta v={chg(M.expNow, M.expPrevM)} up="bad" />} sub="গত মাসের চেয়ে" />
        <KpiCard label="মোট সদস্য" value={bn(d.people.length) + ' জন'} color={VIOLET} spark={M.memM}
          trend={M.newThisMonth > 0
            ? <span style={{ background: '#F3E8FF', color: VIOLET_D, fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>+{bn(M.newThisMonth)} নতুন</span>
            : <span style={{ background: '#F1F5F9', color: '#64748B', fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>এ মাসে নতুন নেই</span>}
          sub={'সক্রিয় ' + bn(M.act.length) + ' জন'} />
        <KpiCard label="রক্তদাতা" value={M.donorTotal === null ? '—' : bn(M.donorTotal) + ' জন'} color="#16A34A" spark={M.donorSpark}
          trend={M.donorTotal === null
            ? <span style={{ background: '#F1F5F9', color: '#64748B', fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>তথ্য পাওয়া যায়নি</span>
            : <span style={{ background: '#E9FBEF', color: '#16A34A', fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>{bn(M.donorAvail)} জন প্রস্তুত</span>}
          sub={'মোট ' + bn(M.donorGiven) + ' বার রক্তদান'} />
      </div>

      {/* Strategic goal panel (unchanged) */}
      <div className="rounded-2xl p-4 text-white space-y-2.5" style={{ background: 'linear-gradient(135deg,#150A26,#372A7A)', boxShadow: '0 18px 36px -16px rgba(21, 10, 38,.55)' }}>
        <p className="text-[11px] font-semibold tracking-wide opacity-70">কৌশলগত লক্ষ্য · চলমান প্রকল্প</p>
        {M.goal > 0 ? (
          <>
            <p className="text-[15px] tracking-tight">
              মোট লক্ষ্য <b className="text-lg font-extrabold">{compact(M.goal)}</b> · সংগৃহীত <b className="text-lg font-extrabold">{compact(M.collected)}</b>
            </p>
            <div className="h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,.18)' }}>
              <div className="h-full rounded-full" style={{ width: goalPct + '%', background: 'linear-gradient(90deg,#C77DFF,#D09CFF)' }} />
            </div>
            <p className="text-xs opacity-80"><b className="font-extrabold">{toBn(goalPct)}%</b> সম্পন্ন · বাকি {compact(Math.max(0, M.goal - M.collected))}</p>
          </>
        ) : (
          <p className="text-sm opacity-80">লক্ষ্যমাত্রাসহ কোনো চলমান প্রকল্প নেই।</p>
        )}
        <button className="text-xs font-semibold underline" onClick={() => onNav('projects')}>প্রকল্পগুলো দেখুন ›</button>
      </div>

      {/* Funnel + expense donut */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="সদস্য যাত্রা (ফানেল)" sub="আবেদন থেকে নিয়মিত ফি পর্যন্ত — সদস্যদের ধাপ">
          <div className="space-y-2.5">
            {M.funnel.map(([l, v]) => {
              const pct = Math.round((v / firstFun) * 100)
              return (
                <div key={l} className="flex items-center gap-2.5">
                  <span title={l} className="truncate" style={{ width: 112, fontSize: 13, color: INK, flexShrink: 0 }}>{l}</span>
                  <div className="flex-1" style={{ background: '#F1EFF3', borderRadius: 8, height: 26 }}>
                    <div style={{ width: Math.max(9, (v / firstFun) * 100) + '%', minWidth: 44, height: 26, borderRadius: 8, background: 'linear-gradient(90deg,#AF50FF,#7C3AED)', display: 'flex', alignItems: 'center', paddingLeft: 8, color: '#fff', fontSize: 12, fontWeight: 700 }}>
                      {bn(v)}
                    </div>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: INK, width: 40, textAlign: 'right' }}>{toBn(pct)}%</span>
                </div>
              )
            })}
          </div>
          <p style={{ fontSize: 11, color: FAINT, marginTop: 10 }}>"আবেদন জমা" ধাপ শুধু অ্যাডমিনের অ্যাক্সেসে আসে।</p>
        </Card>

        <Card title="খরচের খাত" sub={'মোট খরচ ' + compact(M.expense) + ' • নির্বাচিত সময়ে'}>
          {M.expCats.length === 0 ? (
            <p style={{ fontSize: 14, color: MUTED, textAlign: 'center', padding: '16px 0' }}>এই সময়ে কোনো খরচ নেই</p>
          ) : (
            <div className="flex items-center gap-4 flex-wrap">
              <Donut items={M.expCats} total={M.expense}
                centerBig={toBn(Math.round((M.expCats[0].v / (M.expense || 1)) * 100)) + '%'}
                centerSmall={M.expCats[0].name} />
              <div className="flex-1" style={{ minWidth: 150 }}>
                {M.expCats.map(it => (
                  <div key={it.name} className="flex items-center gap-2" style={{ fontSize: 13, padding: '5px 0' }}>
                    <i style={{ width: 10, height: 10, borderRadius: 3, background: it.color, flexShrink: 0 }} />
                    <span className="flex-1 truncate">{it.name}</span>
                    <span style={{ color: MUTED }}>{toBn(Math.round((it.v / (M.expense || 1)) * 100))}%</span>
                    <b>{compact(it.v)}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Income sources + combo chart */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="আয়ের উৎস" sub="কোথা থেকে সংগ্রহ আসছে — নির্বাচিত সময়ে">
          <div className="flex gap-2 flex-wrap" style={{ marginBottom: 6 }}>
            {srcTabs.map(t => {
              const pct = M.income > 0 ? Math.round((t.amt / M.income) * 100) : 0
              const on = srcTab === t.key
              return (
                <button key={t.key} onClick={() => setSrcTab(t.key)}
                  style={{ padding: '6px 12px', borderRadius: 999, fontSize: 13, border: '1px solid ' + (on ? VIOLET : LINE), background: on ? VIOLET : '#fff', color: on ? '#fff' : MUTED, fontWeight: on ? 700 : 400 }}>
                  {t.label} {toBn(pct)}%
                </button>
              )
            })}
          </div>
          {srcRows.length === 0 ? (
            <p style={{ fontSize: 14, color: MUTED, textAlign: 'center', padding: '16px 0' }}>এই সময়ে কোনো আয় নেই</p>
          ) : srcRows.map((r, i) => (
            <div key={r.name} className="flex items-center gap-2"
              style={{ fontSize: 13, padding: '9px 0', borderBottom: i < srcRows.length - 1 ? '1px dashed ' + LINE : 'none' }}>
              <i style={{ width: 10, height: 10, borderRadius: 3, background: r.color, flexShrink: 0 }} />
              <span className="flex-1 truncate" style={{ fontSize: 14 }}>{r.name}</span>
              <span style={{ color: MUTED }}>{toBn(Math.round((r.v / (M.income || 1)) * 100))}%</span>
              <b>{compact(r.v)}</b>
            </div>
          ))}
        </Card>

        <Card title="আয় বনাম ব্যয়" sub="বার = আয় • রেখা = ব্যয়"
          right={<button style={{ fontSize: 12, fontWeight: 600, color: VIOLET, textDecoration: 'underline' }} onClick={() => onNav('finance')}>বিস্তারিত ›</button>}>
          <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ background: '#F4F4F6', borderRadius: 12, padding: '8px 12px', fontSize: 12, marginBottom: 10 }}>
            <b>{ymFull(M.months[sel])}</b>
            <span style={{ color: VIOLET, fontWeight: 700 }}>আয় {taka(M.incM[sel])}</span>
            <span style={{ color: MUTED }}>গত বছর {taka(M.prevYM[sel])}</span>
            <span style={{ color: INK, fontWeight: 700 }}>ব্যয় {taka(M.expM[sel])}</span>
          </div>
          <BarChart labels={M.labels} a={M.incM} b={M.prevYM} line={M.expM} sel={sel} onSel={setSelIdx} />
          <div className="flex flex-wrap gap-3" style={{ fontSize: 11, color: MUTED, marginTop: 6 }}>
            <span className="flex items-center gap-1"><i style={{ width: 12, height: 12, borderRadius: 3, background: VIOLET, display: 'inline-block' }} /> আয়</span>
            <span className="flex items-center gap-1"><i style={{ width: 12, height: 12, borderRadius: 3, background: '#E4D7FC', display: 'inline-block' }} /> গত বছরের আয়</span>
            <span className="flex items-center gap-1"><i style={{ width: 12, height: 4, borderRadius: 2, background: INK, display: 'inline-block' }} /> ব্যয়</span>
          </div>
          <p style={{ fontSize: 13, marginTop: 10 }}>
            মোট আয় <b>{compact(M.income)}</b> • নিট <b>{M.net >= 0 ? '+' : '−'}{compact(Math.abs(M.net))}</b>
          </p>
        </Card>
      </div>

      {/* Recent transactions */}
      <Card title="সাম্প্রতিক তহবিল ও লেনদেন" sub="সবশেষ আয় ও ব্যয়ের লেনদেন">
        {M.recentTx.length === 0 ? (
          <p style={{ fontSize: 14, color: MUTED, textAlign: 'center', padding: '16px 0' }}>কোনো লেনদেন নেই</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 540 }}>
              <thead>
                <tr>
                  <th style={TH}>তহবিল / কাজ</th>
                  <th style={TH}>ধরন</th>
                  <th style={TH}>তারিখ</th>
                  <th style={TH}>পরিমাণ</th>
                  <th style={TH}>অবস্থা</th>
                </tr>
              </thead>
              <tbody>
                {M.recentTx.map((t: any, i: number) => (
                  <tr key={i}>
                    <td style={TD}><b>{t.title}</b>{t.detail ? <span style={{ color: MUTED }}> · {t.detail}</span> : null}</td>
                    <td style={TD}>{t.type === 'in' ? 'আয়' : 'ব্যয়'}</td>
                    <td style={{ ...TD, whiteSpace: 'nowrap' }}>{fmtDate(t.date)}</td>
                    <td style={{ ...TD, fontWeight: 700, whiteSpace: 'nowrap' }}>{taka(t.a)}</td>
                    <td style={TD}>
                      <span style={t.type === 'in'
                        ? { background: '#E9FBEF', color: '#16A34A', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, whiteSpace: 'nowrap' }
                        : { background: '#FFF4D6', color: '#8A6100', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>
                        {t.type === 'in' ? 'জমা হয়েছে' : 'খরচ হয়েছে'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Growth + districts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="সদস্য বৃদ্ধি ও ফি আদায়">
          <GrowthChart labels={M.labels} mem={M.memM} rate={M.rateM} accent={accent} />
          <div className="flex flex-wrap gap-3" style={{ fontSize: 11, color: MUTED, marginTop: 4 }}>
            <span className="flex items-center gap-1"><i style={{ width: 12, height: 12, borderRadius: 3, background: accent, display: 'inline-block' }} /> সদস্য সংখ্যা (বামে)</span>
            <span className="flex items-center gap-1"><i style={{ width: 12, height: 4, borderRadius: 2, background: '#22B573', display: 'inline-block' }} /> ফি আদায় % (ডানে)</span>
          </div>
        </Card>

        <Card title="জেলা অনুযায়ী সদস্য">
          {M.districts.length === 0 && <p style={{ fontSize: 14, color: MUTED }}>কোনো তথ্য নেই</p>}
          <div className="space-y-2">
            {M.districts.map(([name, n]) => (
              <div key={name} className="flex items-center gap-2" style={{ fontSize: 14 }}>
                <span className="truncate" style={{ width: 80 }}>{name}</span>
                <div className="flex-1" style={{ height: 12, borderRadius: 999, background: 'rgba(100,116,139,.12)' }}>
                  <div style={{ height: '100%', borderRadius: 999, width: (n / Math.max(1, M.act.length)) * 100 + '%', background: accent }} />
                </div>
                <b style={{ width: 32, textAlign: 'right' }}>{bn(n)}</b>
                <span style={{ fontSize: 12, color: MUTED, width: 40, textAlign: 'right' }}>{toBn(Math.round((n / Math.max(1, M.act.length)) * 100))}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Key indicators */}
      <Card title="মূল সূচক">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', fontSize: 14, minWidth: 320, borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={TH}>সূচক</th>
                <th style={TH}>এখন</th>
                <th style={TH}>আগের সময়</th>
                <th style={TH}>পরিবর্তন</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([l, now2, prev, c, up]) => (
                <tr key={l}>
                  <td style={{ ...TD, paddingRight: 8 }}>{l}</td>
                  <td style={{ ...TD, fontWeight: 700, whiteSpace: 'nowrap' }}>{now2}</td>
                  <td style={{ ...TD, color: MUTED, whiteSpace: 'nowrap' }}>{prev}</td>
                  <td style={TD}><Delta v={c} up={up} suffix={l === 'ব্যয়ের অনুপাত' ? ' পয়েন্ট' : '%'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!M.hasPrev && <p style={{ fontSize: 11, color: FAINT, marginTop: 8 }}>"সব" বাছলে আগের সময়ের তুলনা হয় না।</p>}
      </Card>

      {/* Notices + alerts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="সর্বশেষ ঘোষণা"
          right={<button style={{ fontSize: 12, fontWeight: 600, color: accent, textDecoration: 'underline' }} onClick={() => onNav('notices')}>সব ›</button>}>
          {d.notices.length === 0 && <p style={{ fontSize: 14, color: MUTED }}>কোনো ঘোষণা নেই</p>}
          <div className="space-y-3">
            {d.notices.map((n: any, i: number) => (
              <div key={n.id} style={{ borderTop: i ? '1px solid #F1EFF3' : 'none', paddingTop: i ? 8 : 0 }}>
                <p style={{ fontSize: 14, fontWeight: 600, color: INK }}>{n.is_urgent && 'জরুরি: '}{n.title}</p>
                <p style={{ fontSize: 11, color: FAINT }}>{fmtDT(n.created_at)}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="সক্রিয় সতর্কতা"
          right={alerts.length > 0 ? (
            <span style={{ background: '#dc2626', color: '#fff', fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{bn(alerts.length)}</span>
          ) : undefined}>
          {alerts.length === 0 && <p style={{ fontSize: 14, color: MUTED }}>এখন কোনো সতর্কতা নেই</p>}
          {alerts.map((a, i) => (
            <button key={i} onClick={() => onNav(a.tab)}
              className="w-full flex items-center gap-2 text-left"
              style={{ fontSize: 14, color: INK, borderTop: i ? '1px solid #F1EFF3' : 'none', padding: i ? '8px 0 0' : '0', marginTop: i ? 8 : 0, background: 'none' }}>
              <i style={{ width: 10, height: 10, borderRadius: 999, background: a.tone, flexShrink: 0 }} />
              <span className="flex-1">{a.text}</span>
              <span style={{ color: FAINT }}>›</span>
            </button>
          ))}
        </Card>
      </div>

      {/* Data status + insights */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="ডেটা অবস্থা">
          <div style={{ fontSize: 14 }} className="space-y-1">
            <p className="flex items-center gap-2">
              <i style={{ width: 10, height: 10, borderRadius: 999, background: d.errs.length ? '#dc2626' : '#16a34a', flexShrink: 0 }} />
              {d.errs.length ? 'লোড হয়নি: ' + d.errs.join(', ') : 'সব তথ্য ঠিকভাবে লোড হয়েছে'}
            </p>
            <p style={{ fontSize: 12, color: MUTED }}>
              অনুদান {bn(d.don.length)} · খরচ {bn(d.exp.length)} · ফি {bn(d.fees.length)} · সদস্য {bn(d.people.length)}
            </p>
            <p style={{ fontSize: 12, color: FAINT }}>সর্বশেষ আপডেট: {stamp && fmtDT(stamp)}</p>
          </div>
        </Card>

        <Card title="সংক্ষিপ্ত বিশ্লেষণ">
          <ul className="space-y-2" style={{ fontSize: 14 }}>
            {M.insights.map((t, i) => (
              <li key={i} className="flex items-start gap-2">
                <span style={{ width: 8, height: 8, borderRadius: 999, marginTop: 6, flexShrink: 0, background: accent }} />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p style={{ fontSize: 11, color: FAINT, marginTop: 10 }}>এই বাক্যগুলো উপরের সংখ্যা থেকে নিজে তৈরি হয়, কেউ হাতে লেখেননি।</p>
        </Card>
      </div>
    </div>
  )
}
