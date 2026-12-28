import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Shield, Crown, PenTool, Coins, Stethoscope,
  Trophy, Megaphone, Users, Star, Droplet, Check, RotateCw, QrCode
} from 'lucide-react'
import { memberQrUrl } from './memberQr'
import ShareQR from './r5/shareqr'
import { roleLabel } from './roles'
import { Ic } from './UI'
import { feeFor } from './feeRate'

export const ROLE_COLOR: Record<string, string> = {
  admin: '#dc2626',
  president: '#7c3aed',
  general_secretary: '#2563eb',
  cashier: '#d97706',
  health: '#e11d48',
  sports: '#0891b2',
  publicity: '#db2777',
  member: '#16a34a',
}

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const PAL = ['#5e35b1', '#1e88e5', '#26a69a', '#ffb300', '#ef5350', '#8d6e63']

const bd = (s: string | number) => String(s).replace(/\d/g, x => '০১২৩৪৫৬৭৮৯'[Number(x)])
const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')
const dOf = (x: any) => (x.donated_on || x.created_at || '').slice(0, 10)
const sum = (a: any[]) => a.reduce((t, x) => t + Number(x.amount), 0)

export function Photo({ p, size, ring, bg }: { p: any; size: number; ring: string; bg?: string }) {
  const st: any = { width: size, height: size, borderRadius: '50%', border: `3px solid ${ring}`, flex: 'none' }
  return p.photo_url ? (
    <img src={p.photo_url} style={{ ...st, objectFit: 'cover' }} />
  ) : (
    <span style={{
      ...st, background: bg || 'rgba(255,255,255,.2)', color: '#fff', display: 'flex',
      alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: size * 0.4,
    }}>
      {(p.full_name || '?').slice(0, 1)}
    </span>
  )
}

type Theme = { a: string; b: string; acc: string; emblem: LucideIcon; tier: 1 | 2 | 3; tag: string }
const THEME: Record<string, Theme> = {
  admin: { a: '#991b1b', b: '#12060a', acc: '#fcd34d', emblem: Shield, tier: 3, tag: 'সংগঠনের প্রধান পরিচালক' },
  president: { a: '#6d28d9', b: '#0e0a2b', acc: '#fcd34d', emblem: Crown, tier: 3, tag: 'সংগঠনের নেতৃত্বে' },
  general_secretary: { a: '#1d4ed8', b: '#06122e', acc: '#fcd34d', emblem: PenTool, tier: 3, tag: 'সংগঠনের কার্যনির্বাহী' },
  cashier: { a: '#b45309', b: '#1a1004', acc: '#fde68a', emblem: Coins, tier: 2, tag: 'তহবিলের হিসাবরক্ষক' },
  health: { a: '#be123c', b: '#1a0610', acc: '#fecdd3', emblem: Stethoscope, tier: 2, tag: 'স্বাস্থ্য ও রক্তদান সমন্বয়ক' },
  sports: { a: '#0e7490', b: '#041b22', acc: '#a5f3fc', emblem: Trophy, tier: 2, tag: 'ক্রীড়া ও সংস্কৃতির প্রাণ' },
  publicity: { a: '#be185d', b: '#1c0612', acc: '#fbcfe8', emblem: Megaphone, tier: 2, tag: 'সংগঠনের কণ্ঠস্বর' },
  member: { a: '#15803d', b: '#06210f', acc: '#bbf7d0', emblem: Users, tier: 1, tag: 'সংগঠনের স্বেচ্ছাসেবী' },
}

const themeOf = (role: string, fallback: string): Theme =>
  THEME[role] || { a: fallback, b: '#0b1d2e', acc: '#e2e8f0', emblem: Star, tier: 2, tag: '' }


function FlipHero({ p, c, onBack, due = null, blood = null, own = false }: {
  p: any; c: string; onBack: () => void; due?: number | null; blood?: any; own?: boolean
}) {
  const [flip, setFlip] = useState(false)
  const th = themeOf(p.role, c)
  const roleName = roleLabel(p.role)
  const hasPrivate = 'phone' in p
  const place = [p.upazila, p.district].filter(Boolean).join(', ')

  /* একটাই ফ্ল্যাট প্রোফাইল কার্ড: কভার + ছবি + নাম + আইডি + বকেয়া/সদস্য-তারিখ + QR (উল্টালে) */
  return (
    <div style={{ display: 'grid', transformStyle: 'preserve-3d', transition: 'transform .5s ease', transform: flip ? 'rotateY(180deg)' : 'none' }}>
      {/* সামনের পাশ */}
      <div className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-sm"
        style={{ gridArea: '1 / 1', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', pointerEvents: flip ? 'none' : 'auto' }}>
        <div className="relative h-28 sm:h-32" style={{ background: c }}>
          {p.photo_url && <img src={p.photo_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
          {!own && (
            <button onClick={onBack}
              className="absolute top-3 left-3 bg-white/90 text-slate-800 text-xs font-semibold rounded-full px-3 py-1.5">
              ‹ সদস্য মণ্ডলী
            </button>
          )}
          <span className="absolute top-3 right-3 bg-white/90 text-slate-800 text-[11px] font-bold rounded-full px-2.5 py-1">
            {roleName}
          </span>
        </div>
        <div className="px-4 pb-4 relative">
          <div className="-mt-10 mb-2 flex items-end justify-between">
            {p.photo_url ? (
              <img src={p.photo_url} alt={p.full_name} className="w-20 h-20 rounded-full object-cover border-4 border-white" />
            ) : (
              <span className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center text-3xl font-bold text-white" style={{ background: c }}>
                {(p.full_name || '?').slice(0, 1)}
              </span>
            )}
            <button type="button" aria-label="QR কোড দেখুন" onClick={() => setFlip(true)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold border border-slate-200 text-slate-700 inline-flex items-center gap-1">
              <Ic i={QrCode} s={13} /> QR কোড
            </button>
          </div>
          <h2 className="text-xl font-bold leading-tight text-slate-900">{p.full_name}</h2>
          {th.tag && <p className="text-xs text-slate-500 mt-0.5">{th.tag}</p>}
          <p className="text-xs text-slate-500 mt-1">
            আইডি: {p.member_code || '—'}
            {place ? ' · ' + place : ''}
            {blood?.blood_group ? ' · রক্ত: ' + blood.blood_group : ''}
          </p>
          <div className="flex flex-wrap gap-2 text-[11px] mt-3">
            {p.is_active === false && (
              <span className="rounded-full px-2.5 py-1 bg-slate-100 text-slate-600 font-semibold">নিষ্ক্রিয়</span>
            )}
            {due !== null && (
              <span className={'rounded-full px-2.5 py-1 font-semibold inline-flex items-center gap-1 ' +
                (due === 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600')}>
                {due === 0 ? <><Ic i={Check} s={12} /><span>ফি হালনাগাদ</span></> : 'বকেয়া ' + bn(due) + ' মাস'}
              </span>
            )}
            {p.joined_at && (
              <span className="rounded-full px-2.5 py-1 bg-slate-100 text-slate-600">
                সদস্য হয়েছেন: {new Date(p.joined_at).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* পেছনের পাশ — QR */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4"
        style={{ gridArea: '1 / 1', transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', pointerEvents: flip ? 'auto' : 'none' }}>
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">{roleName} পরিচয়পত্র</p>
            <p className="font-bold leading-tight truncate text-slate-900">{p.full_name}</p>
          </div>
          <span className="rounded-full px-3 py-0.5 text-xs font-bold shrink-0 text-white" style={{ background: c }}>{p.member_code}</span>
        </div>
        <div className="flex flex-col items-center text-center">
          <img src={memberQrUrl(p, blood?.blood_group || undefined, 340)} alt="সদস্যের QR কোড" width={158} height={158} style={{ borderRadius: 10 }} loading="lazy" />
          <p className="text-xs font-bold flex items-center gap-1.5 mt-3 text-slate-800">
            <Ic i={QrCode} s={13} /> সদস্যের QR কোড
          </p>
          <p className="text-[11px] text-slate-500 leading-snug mt-1" style={{ maxWidth: 260 }}>
            যেকোনো ফোনের ক্যামেরায় স্ক্যান করলেই নাম, পদবী{hasPrivate ? ', ফোন' : ''} ও রক্তের গ্রুপসহ তথ্য কন্ট্যাক্টে সেভ করা যাবে।
          </p>
          {!hasPrivate && (
            <p className="text-[11px] text-slate-400 mt-1.5">ফোন, ইমেইল ও ব্যক্তিগত তথ্য এখানে প্রকাশ করা হয় না।</p>
          )}
          <button type="button" onClick={() => setFlip(false)}
            className="mt-3 rounded-full px-3 py-1.5 text-xs font-semibold border border-slate-200 text-slate-700 inline-flex items-center gap-1">
            <Ic i={RotateCw} s={12} /> সামনে ফিরুন
          </button>
        </div>
      </div>
    </div>
  )
}

function Card({ title, children }: { title?: string; children: any }) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
      {title && <p className="font-bold">{title}</p>}
      {children}
    </div>
  )
}

export default function MemberView({ supabase, settings, p, selfId, onBack, onNav }: any) {
  const now = new Date()
  const cy = now.getFullYear()
  const cm = now.getMonth() + 1
  const [year, setYear] = useState(cy)
  const [d, setD] = useState<any>(null)
  const c = ROLE_COLOR[p.role] || '#16a34a'

  useEffect(() => {
    let off = false
    setD(null)
    Promise.all([
      supabase.from('monthly_fees').select('year, month, amount, status').eq('member_id', p.id),
      supabase.from('donations')
        .select('id, amount, fund_id, method, receipt_no, donated_on, created_at')
        .eq('member_id', p.id).order('created_at', { ascending: false }),
      supabase.from('funds').select('id, name'),
      supabase.from('attendance').select('present').eq('member_id', p.id),
      supabase.from('duties').select('status').eq('assigned_to', p.id),
      supabase.from('field_reports').select('id').eq('member_id', p.id).eq('status', 'verified'),
      supabase.from('blood_donors').select('blood_group, total_donations').eq('member_id', p.id).maybeSingle(),
    ]).then(([f, dn, fu, at, du, fr, bd2]: any) => {
      if (off) return
      setD({
        fees: f.data || [],
        don: dn.data || [],
        funds: fu.data || [],
        att: at.error ? null : at.data || [],
        duties: du.error ? null : du.data || [],
        reports: fr.error ? null : fr.data || [],
        blood: bd2.data || null,
      })
    })
    return () => { off = true }
  }, [p.id])

  const hero = <FlipHero p={p} c={c} onBack={onBack} own={selfId === null} />

  if (!d) {
    return (
      <div className="space-y-4">
        {hero}
        <p className="text-center text-sm text-gray-500 py-6">তথ্য লোড হচ্ছে...</p>
      </div>
    )
  }

  const joined = p.joined_at ? new Date(p.joined_at) : null
  const jy = joined ? joined.getFullYear() : 0
  const jm = joined ? joined.getMonth() + 1 : 0

  const paidCur = new Set(d.fees.filter((f: any) => f.status === 'paid' && f.year === cy).map((f: any) => f.month))
  let curDue = 0
  for (let m = 1; m <= cm; m++) {
    if (joined && (cy < jy || (cy === jy && m < jm))) continue
    if (!paidCur.has(m)) curDue++
  }

  const paidSet = new Set(d.fees.filter((f: any) => f.status === 'paid' && f.year === year).map((f: any) => f.month))
  const cells: string[] = MONTHS.map((_, i) => {
    const m = i + 1
    if (paidSet.has(m)) return 'paid'
    if (joined && (year < jy || (year === jy && m < jm))) return 'na'
    if (year > cy || (year === cy && m > cm)) return 'future'
    return 'due'
  })
  const paidCount = cells.filter(x => x === 'paid').length
  const dueCount = cells.filter(x => x === 'due').length
  const dueAmt = cells.reduce((t, x, i) => (x === 'due' ? t + feeFor(settings, p.id, year, i + 1) : t), 0)

  const total = sum(d.don)
  const years = Array.from(new Set([
    cy,
    ...d.fees.map((f: any) => f.year),
    ...d.don.map((x: any) => Number(dOf(x).slice(0, 4))),
  ])).filter(Boolean).sort((a: any, b: any) => b - a) as number[]

  const mon = MONTHS.map((_, i) =>
    sum(d.don.filter((x: any) => dOf(x).slice(0, 4) === String(year) && Number(dOf(x).slice(5, 7)) === i + 1)))
  const maxM = Math.max(1, ...mon)

  const byFund: Record<string, number> = {}
  d.don.forEach((x: any) => { byFund[x.fund_id] = (byFund[x.fund_id] || 0) + Number(x.amount) })
  const fundList = Object.entries(byFund).sort((a, b) => b[1] - a[1])
  const fundName = (id: string) => d.funds.find((f: any) => f.id === id)?.name || 'অন্যান্য'

  const kpi: [string, string, string][] = [
    [taka(total), 'মোট দান', '#0f172a'],
    [bn(d.don.length) + ' বার', 'দানের সংখ্যা', '#0f172a'],
    [bn(paidCount) + '/১২', bd(year) + ' সালে ফি', '#0f172a'],
    [bn(dueCount) + ' মাস', dueAmt > 0 ? 'বকেয়া ' + taka(dueAmt) : dueCount ? 'বকেয়া' : 'বকেয়া নেই', dueCount ? '#dc2626' : '#16a34a'],
  ]

  const attPct = d.att && d.att.length ? Math.round((d.att.filter((x: any) => x.present).length / d.att.length) * 100) : null
  const dutyDone = d.duties ? d.duties.filter((x: any) => x.status === 'done').length : null

  const act: [string, string][] = [
    [attPct === null ? '—' : bn(attPct) + '%', 'উপস্থিতির হার'],
    [dutyDone === null ? '—' : bn(dutyDone) + '/' + bn(d.duties.length), 'দায়িত্ব সম্পন্ন'],
    [d.reports === null ? '—' : bn(d.reports.length) + 'টি', 'যাচাইকৃত কাজ'],
    [d.blood ? d.blood.blood_group + ' · ' + bn(d.blood.total_donations || 0) + ' বার' : '—', 'রক্তদাতা'],
  ]

  const cell: Record<string, { bg: string; fg: string; t: string }> = {
    paid: { bg: '#16a34a', fg: '#fff', t: 'পেইড' },
    due: { bg: '#fee2e2', fg: '#dc2626', t: 'বাকি' },
    future: { bg: '#f1f5f9', fg: '#94a3b8', t: '·' },
    na: { bg: '#f8fafc', fg: '#cbd5e1', t: '—' },
  }

  return (
    <div className="space-y-4">
      <FlipHero p={p} c={c} onBack={onBack} due={curDue} blood={d.blood} own={selfId === null} />

      <details className="pl-card p-4">
        <summary className="font-bold text-sm cursor-pointer">QR শেয়ার</summary>
        <div className="pt-3">
          <ShareQR
            title={p.full_name}
            text={[
              'নাম: ' + (p.full_name || ''),
              'পদবি: ' + roleLabel(p.role || ''),
              p.member_code ? 'সদস্য আইডি: ' + p.member_code : '',
              p.phone ? 'ফোন: ' + p.phone : '',
              d.blood?.blood_group ? 'রক্তের গ্রুপ: ' + d.blood.blood_group : '',
              (p.upazila || p.district) ? 'ঠিকানা: ' + [p.upazila, p.district].filter(Boolean).join(', ') : '',
              '— মানবসেবা ফাউন্ডেশন',
            ].filter(Boolean).join('\n')}
          />
        </div>
      </details>

      {selfId === p.id && (
        <button onClick={() => onNav('me')}
          className="w-full rounded-xl py-3 font-semibold text-white" style={{ background: c }}>
          আমার ড্যাশবোর্ড ›
        </button>
      )}

      <div className="grid grid-cols-2 gap-3">
        {kpi.map(([v, l, col]) => (
          <div key={l} className="bg-white rounded-2xl p-3 shadow-sm border border-slate-100">
            <p className="text-lg font-bold" style={{ color: col }}>{v}</p>
            <p className="text-[11px] text-gray-500">{l}</p>
          </div>
        ))}
      </div>

      <Card title="মাসিক ফি">
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500">মাসিক ফি: {taka(feeFor(settings, p.id, cy, cm))}</p>
          <select className="border rounded-lg px-2 py-1 text-sm bg-white" value={year}
            onChange={e => setYear(Number(e.target.value))}>
            {years.map(y => <option key={y} value={y}>{bd(y)}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => {
            const k = cell[cells[i]]
            return (
              <div key={m} className="rounded-xl py-2 text-center"
                style={{ background: k.bg, color: k.fg, border: cells[i] === 'na' ? '1px dashed #cbd5e1' : undefined }}>
                <p className="text-[11px] opacity-90">{m}</p>
                <p className="text-xs font-bold">{k.t}</p>
              </div>
            )
          })}
        </div>
      </Card>

      <Card title={'মাসিক দান (' + bd(year) + ')'}>
        <div className="flex items-end gap-1" style={{ height: 110 }}>
          {mon.map((v, i) => (
            <div key={i} className="flex-1 h-full flex items-end">
              <div className="w-full rounded-t" style={{
                height: (v / maxM) * 100 + '%', minHeight: v > 0 ? 3 : 0,
                background: c,
              }} />
            </div>
          ))}
        </div>
        <div className="flex">
          {MONTHS.map(m => <span key={m} className="flex-1 text-center text-[8px] text-gray-400">{m}</span>)}
        </div>
        {mon.every(v => v === 0) && <p className="text-xs text-gray-400 text-center">এই বছরে কোনো দান নেই</p>}
      </Card>

      {fundList.length > 0 && (
        <Card title="খাত অনুযায়ী দান">
          <div className="flex h-3 rounded-full overflow-hidden">
            {fundList.map(([id, v], i) => (
              <div key={id} style={{ width: (v / total) * 100 + '%', background: PAL[i % PAL.length] }} />
            ))}
          </div>
          {fundList.map(([id, v], i) => (
            <div key={id} className="flex items-center gap-2 text-sm">
              <span className="w-3 h-3 rounded-sm" style={{ background: PAL[i % PAL.length] }} />
              <span className="flex-1">{fundName(id)}</span>
              <b>{taka(v)}</b>
            </div>
          ))}
        </Card>
      )}

      <Card title="সর্বশেষ দান">
        {d.don.length === 0 && <p className="text-sm text-gray-500">এখনও কোনো দান নেই</p>}
        {d.don.slice(0, 8).map((x: any) => (
          <div key={x.id} className="flex items-center gap-3 border-t pt-2 first:border-t-0 first:pt-0">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{fundName(x.fund_id)}</p>
              <p className="text-[11px] text-gray-400">
                {new Date(dOf(x)).toLocaleDateString('bn-BD')}{x.receipt_no ? ' · ' + x.receipt_no : ''}
              </p>
            </div>
            <b className="text-green-700">{taka(x.amount)}</b>
          </div>
        ))}
      </Card>

      <Card title="সংগঠনের কাজে অংশগ্রহণ">
        <div className="grid grid-cols-2 gap-2">
          {act.map(([v, l]) => (
            <div key={l} className="rounded-xl p-3 text-center" style={{ background: 'rgba(100,116,139,.1)' }}>
              <p className="font-bold">{v}</p>
              <p className="text-[11px] text-gray-500">{l}</p>
            </div>
          ))}
        </div>
      </Card>

      <p className="text-[11px] text-gray-400 text-center pb-2">
ফোন ও ব্যক্তিগত তথ্য এখানে দেখানো হয় না।
      </p>
    </div>
  )
}
