import { useEffect, useMemo, useRef, useState } from 'react'
import { bn, inp, lbl, card, VIOLET, money, Num, Result, Big } from './MiniTools'
import type { MiniTool } from './MiniTools'
import { prayerTimes, districtLoc, getLoc, getAsr, fmtClock, PN, hijri, HIJRI_BN } from './prayer'
import { DISTRICTS } from './districts'
import { AYAT, HADITH } from './HomeExtras'
import { playSound } from './sound'

/* আরও ৫০টি টুল — সব হিসাব সত্যিকারের (স্থানীয় গণনা বা কি-ছাড়া ফ্রি API)।
   MINI_TOOLS-এর একই রেজিস্ট্রি ধরন, তাই ড্রিল-ডাউন/পিন/সাজানো স্বয়ংক্রিয়। */

function useLS<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const x = localStorage.getItem(key); return x ? JSON.parse(x) : init } catch { return init } })
  const set = (n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)) } catch {} }
  return [v, set] as const
}
const rnd = (n: number) => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n }
const todayStr = () => new Date().toLocaleDateString('en-CA')
const ta = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500 text-sm'
const btn = 'text-white rounded-xl py-2.5 px-4 font-bold text-sm'
const btnGhost = 'border rounded-xl py-2.5 px-4 font-bold text-sm'
const copy = (s: string) => { try { navigator.clipboard?.writeText(s) } catch {} }

/* ════════ অর্থ ও হিসাব ════════ */

/* 1 ── চক্রবৃদ্ধি সুদ ── */
export function CompoundCalc() {
  const [p, setP] = useState(''); const [r, setR] = useState(''); const [y, setY] = useState(''); const [f, setF] = useState('12')
  const P = Number(p), R = Number(r) / 100, Y = Number(y), F = Number(f)
  const fv = P > 0 && Y > 0 ? P * Math.pow(1 + R / F, F * Y) : 0
  const rows = fv > 0 ? Array.from({ length: Math.min(Y, 10) }, (_, i) => ({ yr: i + 1, v: P * Math.pow(1 + R / F, F * (i + 1)) })) : []
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="মূল টাকা (৳)" v={p} set={setP} /><Num label="সুদ হার (%/বছর)" v={r} set={setR} />
        <Num label="মেয়াদ (বছর)" v={y} set={setY} />
        <div><label className={lbl}>সুদ যুক্ত হয়</label>
          <select className={inp} value={f} onChange={e => setF(e.target.value)}>
            <option value="1">বছরে একবার</option><option value="2">ছয় মাসে</option><option value="4">তিন মাসে</option><option value="12">প্রতি মাসে</option>
          </select></div>
      </div>
      {fv > 0 && (
        <>
          <Result><Big>শেষে পাবেন {money(fv)}</Big><p className="text-sm text-gray-600">শুধু সুদ {money(fv - P)}</p></Result>
          <div className="space-y-1">
            {rows.map(rw => <div key={rw.yr} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{bn(rw.yr)} বছর শেষে</span><b>{money(rw.v)}</b></div>)}
          </div>
        </>
      )}
    </div>
  )
}

/* 2 ── সঞ্চয়ের লক্ষ্য ── */
export function SavingsGoal() {
  const [t, setT] = useState(''); const [r, setR] = useState(''); const [m, setM] = useState('')
  const T = Number(t), M = Number(m), mr = Number(r) / 1200
  const dep = T > 0 && M > 0 ? (mr > 0 ? (T * mr) / (Math.pow(1 + mr, M) - 1) : T / M) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="লক্ষ্য টাকা (৳)" v={t} set={setT} /><Num label="সুদ হার (%/বছর)" v={r} set={setR} /><Num label="মেয়াদ (মাস)" v={m} set={setM} />
      </div>
      {dep > 0 && <Result><Big>প্রতি মাসে রাখুন {money(dep)}</Big><p className="text-sm text-gray-600">মোট নিজে রাখবেন {money(dep * M)} · সুদে আসবে {money(Math.max(0, T - dep * M))}</p></Result>}
      <p className="text-[11px] text-gray-400">সুদ হার ০ দিলে শুধু ভাগ করে দেখাবে।</p>
    </div>
  )
}

/* 3 ── ভ্যাট ── */
export function VatCalc() {
  const [a, setA] = useState(''); const [r, setR] = useState('15'); const [mode, setMode] = useState('add')
  const A = Number(a), R = Number(r)
  const vat = A > 0 && R > 0 ? (mode === 'add' ? (A * R) / 100 : (A * R) / (100 + R)) : 0
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['add', 'দামের উপর ভ্যাট যোগ'], ['incl', 'ভ্যাটসহ দাম থেকে']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className={'flex-1 py-2 rounded-xl text-[13px] font-bold ' + (mode === k ? 'text-white' : 'border')} style={mode === k ? { background: VIOLET } : undefined}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2"><Num label="টাকার পরিমাণ (৳)" v={a} set={setA} /><Num label="ভ্যাট হার (%)" v={r} set={setR} /></div>
      {vat > 0 && <Result><Big>ভ্যাট {money(vat)}</Big><p className="text-sm text-gray-600">{mode === 'add' ? 'মোট দাম ' + money(A + vat) : 'ভ্যাট ছাড়া দাম ' + money(A - vat)}</p></Result>}
      <p className="text-[11px] text-gray-400">বাংলাদেশে সাধারণ ভ্যাট হার ১৫% — পণ্যভেদে কম হারও হতে পারে।</p>
    </div>
  )
}

/* 4 ── আয়কর (আনুমানিক, বাংলাদেশ) ── */
export function TaxCalc() {
  const [inc, setInc] = useState(''); const [cat, setCat] = useState('350000')
  const I = Number(inc), th = Number(cat)
  let tax = 0
  if (I > th) {
    let rest = I - th
    const slabs: [number, number][] = [[100000, 0.05], [400000, 0.10], [500000, 0.15], [500000, 0.20], [Infinity, 0.25]]
    for (const [cap, rate] of slabs) { const take = Math.min(rest, cap); if (take <= 0) break; tax += take * rate; rest -= take }
  }
  return (
    <div className={card}>
      <Num label="বছরে মোট আয় (৳)" v={inc} set={setInc} />
      <div><label className={lbl}>করদাতার ধরন (করমুক্ত সীমা)</label>
        <select className={inp} value={cat} onChange={e => setCat(e.target.value)}>
          <option value="350000">সাধারণ (৩,৫০,০০০)</option>
          <option value="400000">নারী / ৬৫+ বয়সী (৪,০০,০০০)</option>
          <option value="475000">প্রতিবন্ধী ব্যক্তি (৪,৭৫,০০০)</option>
          <option value="500000">মুক্তিযোদ্ধা (৫,০০,০০০)</option>
        </select></div>
      {I > 0 && <Result><Big>আনুমানিক কর {money(tax)}</Big><p className="text-sm text-gray-600">কার্যকর হার {bn(I ? ((tax / I) * 100).toFixed(2) : 0)}% · করের পর হাতে থাকবে {money(I - tax)}</p></Result>}
      <p className="text-[11px] text-gray-400">২০২৪-২৫ অর্থবছরের স্ল্যাব অনুযায়ী আনুমানিক হিসাব। বিনিয়োগ রিবেট, উৎসে কর ও ন্যূনতম কর (এলাকাভেদে ৩,০০০–৫,০০০ টাকা) এতে ধরা হয়নি — সঠিক হিসাবের জন্য কর উপদেষ্টার সাহায্য নিন।</p>
    </div>
  )
}

/* 5 ── বেতন রূপান্তর ── */
export function SalaryConv() {
  const [m, setM] = useState(''); const [days, setDays] = useState('26'); const [hrs, setHrs] = useState('8')
  const M = Number(m), D = Number(days) || 26, H = Number(hrs) || 8
  return (
    <div className={card}>
      <Num label="মাসিক বেতন (৳)" v={m} set={setM} />
      <div className="grid grid-cols-2 gap-2"><Num label="মাসে কর্মদিবস" v={days} set={setDays} /><Num label="দিনে ঘণ্টা" v={hrs} set={setHrs} /></div>
      {M > 0 && (
        <Result>
          <Big>ঘণ্টায় {money(M / (D * H))}</Big>
          <p className="text-sm text-gray-600">দিনে {money(M / D)} · সপ্তাহে {money((M * 12) / 52)} · বছরে {money(M * 12)}</p>
        </Result>
      )}
    </div>
  )
}

/* 6 ── সোনার হিসাব ── */
export function GoldCalc() {
  const [v, setV] = useState(''); const [u, setU] = useState('vori'); const [rate, setRate] = useState('')
  const G_PER: Record<string, number> = { vori: 11.664, ana: 11.664 / 16, roti: 11.664 / 96, gram: 1 }
  const grams = Number(v) > 0 ? Number(v) * G_PER[u] : 0
  const vori = grams / 11.664
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ওজন" v={v} set={setV} />
        <div><label className={lbl}>একক</label>
          <select className={inp} value={u} onChange={e => setU(e.target.value)}>
            <option value="vori">ভরি</option><option value="ana">আনা</option><option value="roti">রতি</option><option value="gram">গ্রাম</option>
          </select></div>
      </div>
      <Num label="আজকের দাম — প্রতি ভরি (৳, নিজে বসান)" v={rate} set={setRate} />
      {grams > 0 && (
        <Result>
          <Big>{bn(vori.toFixed(3))} ভরি = {bn(grams.toFixed(3))} গ্রাম</Big>
          <p className="text-sm text-gray-600">{bn((vori * 16).toFixed(2))} আনা · {bn((vori * 96).toFixed(1))} রতি</p>
          {Number(rate) > 0 && <p className="text-sm font-bold">দাম প্রায় {money(vori * Number(rate))}</p>}
        </Result>
      )}
      <p className="text-[11px] text-gray-400">১ ভরি = ১১.৬৬৪ গ্রাম = ১৬ আনা = ৯৬ রতি। দাম প্রতিদিন বদলায় — বাজুসের আজকের দাম বসান।</p>
    </div>
  )
}

/* 7 ── জমির হিসাব ── */
export function LandCalc() {
  const [v, setV] = useState(''); const [u, setU] = useState('katha'); const [price, setPrice] = useState('')
  const SQFT: Record<string, number> = { shotok: 435.6, katha: 720, bigha: 14400, acre: 43560, sqft: 1, sqm: 10.7639 }
  const sqft = Number(v) > 0 ? Number(v) * SQFT[u] : 0
  const row = (label: string, val: number, d = 3) => (
    <div className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{label}</span><b>{bn(val.toLocaleString('bn-BD', { maximumFractionDigits: d }))}</b></div>
  )
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="জমির পরিমাণ" v={v} set={setV} />
        <div><label className={lbl}>একক</label>
          <select className={inp} value={u} onChange={e => setU(e.target.value)}>
            <option value="shotok">শতক/শতাংশ</option><option value="katha">কাঠা</option><option value="bigha">বিঘা</option><option value="acre">একর</option><option value="sqft">বর্গফুট</option><option value="sqm">বর্গমিটার</option>
          </select></div>
      </div>
      <Num label="প্রতি কাঠার দাম (৳, ঐচ্ছিক)" v={price} set={setPrice} />
      {sqft > 0 && (
        <div>
          {row('শতক', sqft / 435.6)}{row('কাঠা', sqft / 720)}{row('বিঘা', sqft / 14400)}{row('একর', sqft / 43560, 4)}{row('বর্গফুট', sqft, 1)}{row('বর্গমিটার', sqft / 10.7639, 2)}
          {Number(price) > 0 && <Result><Big>মোট দাম {money((sqft / 720) * Number(price))}</Big></Result>}
        </div>
      )}
      <p className="text-[11px] text-gray-400">ঢাকা অঞ্চলের প্রচলিত মাপ: ১ কাঠা = ৭২০ বর্গফুট, ১ বিঘা = ২০ কাঠা, ১ একর = ১০০ শতক। এলাকাভেদে কাঠার মাপে ফারাক হতে পারে।</p>
    </div>
  )
}

/* 43 ── খরচ ভাগাভাগি ── */
export function SplitCalc() {
  const [rows, setRows] = useState<{ n: string; paid: string }[]>([{ n: '', paid: '' }, { n: '', paid: '' }])
  const valid = rows.filter(r => r.n.trim())
  const total = valid.reduce((s, r) => s + (Number(r.paid) || 0), 0)
  const share = valid.length ? total / valid.length : 0
  const settle: string[] = []
  if (valid.length > 1 && total > 0) {
    const bal = valid.map(r => ({ n: r.n.trim(), b: (Number(r.paid) || 0) - share })).filter(x => Math.abs(x.b) > 0.5)
    const debtors = bal.filter(x => x.b < 0).map(x => ({ ...x, b: -x.b }))
    const creditors = bal.filter(x => x.b > 0)
    for (const d of debtors) {
      let owe = d.b
      for (const c of creditors) {
        if (owe <= 0.5 || c.b <= 0.5) continue
        const pay = Math.min(owe, c.b)
        settle.push(`${d.n} → ${c.n}: ${money(pay)}`)
        owe -= pay; c.b -= pay
      }
    }
  }
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">বন্ধুদের নাম আর কে কত টাকা খরচ করেছে লিখুন — কার কাকে কত দিতে হবে হিসাব হয়ে যাবে।</p>
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          <input className={inp} placeholder="নাম" value={r.n} onChange={e => { const n = rows.slice(); n[i] = { ...n[i], n: e.target.value }; setRows(n) }} />
          <input className={inp} type="number" placeholder="খরচ (৳)" value={r.paid} onChange={e => { const n = rows.slice(); n[i] = { ...n[i], paid: e.target.value }; setRows(n) }} />
          <button type="button" className="text-red-500 font-bold px-1" onClick={() => setRows(rows.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      <button type="button" className={btnGhost + ' w-full'} onClick={() => setRows([...rows, { n: '', paid: '' }])}>+ আরেকজন যোগ করুন</button>
      {total > 0 && valid.length > 1 && (
        <Result>
          <Big>মোট {money(total)} · জনপ্রতি {money(share)}</Big>
          {settle.length ? settle.map((s, i) => <p key={i} className="text-sm text-gray-700">{s}</p>) : <p className="text-sm text-gray-600">সবার হিসাব মিলে গেছে — কাউকে কিছু দিতে হবে না।</p>}
        </Result>
      )}
    </div>
  )
}

/* ════════ ক্যালকুলেটর (আরও) ════════ */

/* 8 ── নম্বর থেকে গ্রেড/GPA ── */
const GRADE_SCALE: [number, string, number][] = [[80, 'A+', 5], [70, 'A', 4], [60, 'A-', 3.5], [50, 'B', 3], [40, 'C', 2], [33, 'D', 1], [0, 'F', 0]]
export function MarksGpa() {
  const [rows, setRows] = useState<{ full: string; got: string }[]>([{ full: '100', got: '' }, { full: '100', got: '' }, { full: '100', got: '' }])
  const done = rows.filter(r => r.got !== '' && Number(r.full) > 0)
  const graded = done.map(r => {
    const pct = (Number(r.got) / Number(r.full)) * 100
    const g = GRADE_SCALE.find(([min]) => pct >= min) || GRADE_SCALE[6]
    return { pct, letter: g[1], pt: g[2] }
  })
  const hasF = graded.some(g => g.pt === 0)
  const gpa = graded.length ? (hasF ? 0 : graded.reduce((s, g) => s + g.pt, 0) / graded.length) : null
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">প্রতিটি বিষয়ের পূর্ণ নম্বর ও প্রাপ্ত নম্বর বসান — গ্রেড ও GPA বের হয়ে যাবে (বাংলাদেশের স্কেল)।</p>
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2 items-center">
          <span className="text-sm font-bold w-14 shrink-0">বিষয় {bn(i + 1)}</span>
          <input className={inp} type="number" placeholder="পূর্ণ" value={r.full} onChange={e => { const n = rows.slice(); n[i] = { ...n[i], full: e.target.value }; setRows(n) }} />
          <input className={inp} type="number" placeholder="প্রাপ্ত" value={r.got} onChange={e => { const n = rows.slice(); n[i] = { ...n[i], got: e.target.value }; setRows(n) }} />
          {graded[i] && <span className="font-extrabold shrink-0 w-10 text-center" style={{ color: graded[i].pt === 0 ? '#dc2626' : VIOLET }}>{graded[i].letter}</span>}
          <button type="button" className="text-red-500 font-bold px-1" onClick={() => setRows(rows.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      <button type="button" className={btnGhost + ' w-full'} onClick={() => setRows([...rows, { full: '100', got: '' }])}>+ বিষয় যোগ করুন</button>
      {gpa !== null && <Result><Big>GPA {bn(gpa.toFixed(2))}</Big><p className="text-xs text-gray-500">যেকোনো বিষয়ে F (৩৩%-এর কম) হলে GPA ০ ধরা হয়।</p></Result>}
    </div>
  )
}

/* 9 ── উপস্থিতি % ── */
export function AttendanceCalc() {
  const [tot, setTot] = useState(''); const [att, setAtt] = useState(''); const [target, setTarget] = useState('75')
  const T = Number(tot), A = Number(att), tg = Number(target) / 100
  const pct = T > 0 ? (A / T) * 100 : null
  const canMiss = pct !== null && tg > 0 ? Math.max(0, Math.floor(A / tg - T)) : 0
  const need = pct !== null && tg < 1 ? Math.max(0, Math.ceil((tg * T - A) / (1 - tg))) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="মোট ক্লাস" v={tot} set={setTot} /><Num label="উপস্থিত ক্লাস" v={att} set={setAtt} /><Num label="লক্ষ্য (%)" v={target} set={setTarget} />
      </div>
      {pct !== null && (
        <Result>
          <Big>উপস্থিতি {bn(pct.toFixed(1))}%</Big>
          {pct >= Number(target)
            ? <p className="text-sm text-gray-600">লক্ষ্য পূরণ হয়েছে। আরও {bn(canMiss)}টি ক্লাস মিস দিলেও {bn(target)}% থাকবে।</p>
            : <p className="text-sm text-gray-600">{bn(target)}% করতে টানা আরও {bn(need)}টি ক্লাসে উপস্থিত থাকতে হবে।</p>}
        </Result>
      )}
    </div>
  )
}

/* 44 ── ডেটা একক + ডাউনলোড সময় ── */
export function DataConv() {
  const [v, setV] = useState(''); const [u, setU] = useState('GB'); const [speed, setSpeed] = useState('10')
  const BYTES: Record<string, number> = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }
  const bytes = Number(v) > 0 ? Number(v) * BYTES[u] : 0
  const secs = bytes > 0 && Number(speed) > 0 ? (bytes * 8) / (Number(speed) * 1e6) : 0
  const dur = secs >= 3600 ? bn(Math.floor(secs / 3600)) + ' ঘণ্টা ' + bn(Math.round((secs % 3600) / 60)) + ' মিনিট'
    : secs >= 60 ? bn(Math.floor(secs / 60)) + ' মিনিট ' + bn(Math.round(secs % 60)) + ' সেকেন্ড' : bn(Math.round(secs)) + ' সেকেন্ড'
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ফাইলের আকার" v={v} set={setV} />
        <div><label className={lbl}>একক</label>
          <select className={inp} value={u} onChange={e => setU(e.target.value)}>{Object.keys(BYTES).map(k => <option key={k}>{k}</option>)}</select></div>
      </div>
      <Num label="ইন্টারনেট গতি (Mbps)" v={speed} set={setSpeed} />
      {bytes > 0 && (
        <Result>
          <Big>{bn((bytes / BYTES.MB).toLocaleString('bn-BD', { maximumFractionDigits: 1 }))} MB</Big>
          <p className="text-sm text-gray-600">{bn((bytes / BYTES.GB).toFixed(3))} GB · {bn((bytes / BYTES.KB).toLocaleString('bn-BD'))} KB</p>
          {secs > 0 && <p className="text-sm font-bold">ডাউনলোডে লাগবে প্রায় {dur}</p>}
        </Result>
      )}
    </div>
  )
}

/* ════════ সময় ও তারিখ (আরও) ════════ */

/* 10 ── কর্মদিবস হিসাব ── */
export function WorkDays() {
  const [a, setA] = useState(''); const [b, setB] = useState('')
  let out: { total: number; wknd: number; work: number } | null = null
  if (a && b) {
    const x = new Date(a + 'T00:00:00'), y = new Date(b + 'T00:00:00')
    if (!isNaN(x.getTime()) && !isNaN(y.getTime())) {
      const lo = x <= y ? x : y, hi = x <= y ? y : x
      let total = 0, wknd = 0
      const d = new Date(lo)
      while (d <= hi && total < 4000) { total++; const g = d.getDay(); if (g === 5 || g === 6) wknd++; d.setDate(d.getDate() + 1) }
      out = { total, wknd, work: total - wknd }
    }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>শুরুর তারিখ</label><input className={inp} type="date" value={a} onChange={e => setA(e.target.value)} /></div>
        <div><label className={lbl}>শেষের তারিখ</label><input className={inp} type="date" value={b} onChange={e => setB(e.target.value)} /></div>
      </div>
      {out && (
        <Result>
          <Big>কর্মদিবস {bn(out.work)} দিন</Big>
          <p className="text-sm text-gray-600">মোট {bn(out.total)} দিন · সাপ্তাহিক ছুটি (শুক্র+শনি) {bn(out.wknd)} দিন</p>
        </Result>
      )}
      <p className="text-[11px] text-gray-400">সরকারি ছুটি এতে ধরা হয়নি — ছুটির টুল থেকে মিলিয়ে নিন।</p>
    </div>
  )
}

/* 11 ── টাইমজোন রূপান্তর ── */
const TZONES: [string, string][] = [['Asia/Dhaka', 'ঢাকা'], ['Asia/Kolkata', 'কলকাতা'], ['Asia/Dubai', 'দুবাই'], ['Asia/Riyadh', 'রিয়াদ'], ['Asia/Kuala_Lumpur', 'কুয়ালালামপুর'], ['Asia/Tokyo', 'টোকিও'], ['Europe/London', 'লন্ডন'], ['America/New_York', 'নিউ ইয়র্ক'], ['Australia/Sydney', 'সিডনি'], ['UTC', 'UTC']]
function wallToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string) {
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false }).formatToParts(new Date(guess))
  const g = (t: string) => Number(parts.find(p => p.type === t)?.value || 0)
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'))
  return guess - (asUtc - guess)
}
export function TzConv() {
  const [date, setDate] = useState(todayStr()); const [time, setTime] = useState('12:00')
  const [from, setFrom] = useState('Asia/Dhaka'); const [to, setTo] = useState('Asia/Riyadh')
  let out = ''
  if (date && time) {
    const [Y, Mo, D] = date.split('-').map(Number); const [H, Mi] = time.split(':').map(Number)
    const utc = wallToUtc(Y, Mo, D, H, Mi, from)
    out = new Date(utc).toLocaleString('bn-BD', { timeZone: to, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        <div><label className={lbl}>সময়</label><input className={inp} type="time" value={time} onChange={e => setTime(e.target.value)} /></div>
        <div><label className={lbl}>যে শহরের সময়</label><select className={inp} value={from} onChange={e => setFrom(e.target.value)}>{TZONES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></div>
        <div><label className={lbl}>যে শহরে দেখবেন</label><select className={inp} value={to} onChange={e => setTo(e.target.value)}>{TZONES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></div>
      </div>
      {out && <Result><Big>{out}</Big></Result>}
    </div>
  )
}

/* 12 ── বিশ্ব ঘড়ি ── */
export function WorldClock() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const cities: [string, string][] = [['ঢাকা', 'Asia/Dhaka'], ['মক্কা', 'Asia/Riyadh'], ['দুবাই', 'Asia/Dubai'], ['কুয়ালালামপুর', 'Asia/Kuala_Lumpur'], ['লন্ডন', 'Europe/London'], ['নিউ ইয়র্ক', 'America/New_York']]
  return (
    <div className={card}>
      {cities.map(([name, tz]) => (
        <div key={tz} className="flex justify-between items-center border-b border-slate-50 py-2">
          <span className="font-bold text-sm">{name}</span>
          <span className="text-right">
            <span className="block font-extrabold tabular-nums">{new Date(now).toLocaleTimeString('bn-BD', { timeZone: tz, hour: 'numeric', minute: '2-digit', second: '2-digit' })}</span>
            <span className="block text-[11px] text-gray-400">{new Date(now).toLocaleDateString('bn-BD', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/* 13 ── চাঁদের কলা ── */
export function MoonPhase() {
  const [date, setDate] = useState(todayStr())
  const d = date ? new Date(date + 'T12:00:00') : new Date()
  const synodic = 29.530588853
  const refDays = Date.UTC(2000, 0, 6, 18, 14) / 86400000
  const days = d.getTime() / 86400000
  const age = (((days - refDays) % synodic) + synodic) % synodic
  const illum = Math.round(((1 - Math.cos((2 * Math.PI * age) / synodic)) / 2) * 100)
  const phases: [number, string, string][] = [
    [1.8, 'অমাবস্যা', '🌑'], [5.5, 'নতুন বাঁকা চাঁদ', '🌒'], [9.2, 'অর্ধচন্দ্র (প্রথম)', '🌓'], [12.9, 'উত্তল চাঁদ', '🌔'],
    [16.6, 'পূর্ণিমা', '🌕'], [20.3, 'ক্ষীয়মাণ উত্তল', '🌖'], [24, 'অর্ধচন্দ্র (শেষ)', '🌗'], [27.7, 'শেষ বাঁকা চাঁদ', '🌘'], [29.6, 'অমাবস্যা', '🌑'],
  ]
  const ph = phases.find(([lim]) => age < lim) || phases[0]
  const toFull = age <= synodic / 2 ? synodic / 2 - age : synodic * 1.5 - age
  return (
    <div className={card + ' text-center'}>
      <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <p className="text-7xl py-2">{ph[2]}</p>
      <Result>
        <Big>{ph[1]}</Big>
        <p className="text-sm text-gray-600">চাঁদের বয়স {bn(age.toFixed(1))} দিন · আলোকিত {bn(illum)}%</p>
        <p className="text-sm text-gray-600">পরবর্তী পূর্ণিমা প্রায় {bn(Math.ceil(toFull))} দিন পর</p>
      </Result>
      <p className="text-[11px] text-gray-400">জ্যোতির্বিজ্ঞানের হিসাব অনুযায়ী আনুমানিক — হিজরি তারিখ চাঁদ দেখার উপর নির্ভর করে।</p>
    </div>
  )
}

/* 14 ── সূর্যোদয়-সূর্যাস্ত ── */
export function SunTimes() {
  const [dist, setDist] = useState(getLoc().name)
  const [date, setDate] = useState(todayStr())
  const loc = districtLoc(dist)
  const d = date ? new Date(date + 'T12:00:00') : new Date()
  const t = prayerTimes(new Date(d.getFullYear(), d.getMonth(), d.getDate()), loc, getAsr())
  const lenMin = Math.round((t.maghrib - t.sunrise) / 60000)
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>জেলা</label>
          <select className={inp} value={dist} onChange={e => setDist(e.target.value)}>{DISTRICTS.map(x => <option key={x[1]} value={x[1]}>{x[1]}</option>)}</select></div>
        <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-amber-50 border border-amber-100 py-3"><p className="text-2xl">🌅</p><p className="font-extrabold">{fmtClock(t.sunrise, 6)}</p><p className="text-[11px] text-gray-500">সূর্যোদয়</p></div>
        <div className="rounded-xl bg-orange-50 border border-orange-100 py-3"><p className="text-2xl">🌇</p><p className="font-extrabold">{fmtClock(t.maghrib, 6)}</p><p className="text-[11px] text-gray-500">সূর্যাস্ত</p></div>
      </div>
      <Result><Big>দিনের দৈর্ঘ্য {bn(Math.floor(lenMin / 60))} ঘণ্টা {bn(lenMin % 60)} মিনিট</Big>
        <p className="text-sm text-gray-600">সেহরির শেষ (ফজর) {fmtClock(t.fajr, 6)} · যোহর {fmtClock(t.dhuhr, 6)}</p></Result>
    </div>
  )
}

/* 41 ── পরীক্ষার কাউন্টডাউন ── */
export function ExamCountdown() {
  const [list, setList] = useLS<{ name: string; at: string }[]>('tool-exams', [])
  const [name, setName] = useState(''); const [at, setAt] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const fmt = (ms: number) => {
    if (ms <= 0) return 'সময় হয়ে গেছে!'
    const s = Math.floor(ms / 1000)
    return bn(Math.floor(s / 86400)) + ' দিন ' + bn(Math.floor((s % 86400) / 3600)) + ' ঘণ্টা ' + bn(Math.floor((s % 3600) / 60)) + ' মিনিট ' + bn(s % 60) + ' সেকেন্ড'
  }
  return (
    <div className={card}>
      <div className="flex gap-2">
        <input className={inp} placeholder="পরীক্ষার নাম" value={name} onChange={e => setName(e.target.value)} />
        <input className={inp} type="datetime-local" value={at} onChange={e => setAt(e.target.value)} />
      </div>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
        onClick={() => { if (name.trim() && at) { setList([...list, { name: name.trim(), at }]); setName(''); setAt('') } }}>কাউন্টডাউন যোগ করুন</button>
      {list.map((x, i) => {
        const target = new Date(x.at).getTime()
        return (
          <div key={i} className="border rounded-xl p-3">
            <div className="flex justify-between items-start gap-2">
              <p className="font-extrabold">{x.name}</p>
              <button type="button" className="text-red-500 font-bold" onClick={() => setList(list.filter((_, y) => y !== i))}>×</button>
            </div>
            <p className="text-xs text-gray-400">{new Date(x.at).toLocaleString('bn-BD', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>
            <p className="font-extrabold mt-1 tabular-nums" style={{ color: VIOLET }}>{fmt(target - now)}</p>
          </div>
        )
      })}
      {list.length === 0 && <p className="text-sm text-gray-400 text-center">তালিকা শুধু আপনার ফোনে থাকে।</p>}
    </div>
  )
}

/* ════════ স্বাস্থ্য ════════ */

/* 17 ── পানির হিসাব ── */
export function WaterCalc() {
  const [w, setW] = useState(''); const [act, setAct] = useState('35')
  const ml = Number(w) > 0 ? Number(w) * Number(act) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ওজন (কেজি)" v={w} set={setW} />
        <div><label className={lbl}>কাজের ধরন</label>
          <select className={inp} value={act} onChange={e => setAct(e.target.value)}>
            <option value="33">সাধারণ</option><option value="38">বেশি চলাফেরা / গরম</option><option value="42">ভারী পরিশ্রম / খেলোয়াড়</option>
          </select></div>
      </div>
      {ml > 0 && <Result><Big>প্রতিদিন প্রায় {bn((ml / 1000).toFixed(2))} লিটার পানি</Big><p className="text-sm text-gray-600">২৫০ মিলির গ্লাসে প্রায় {bn(Math.round(ml / 250))} গ্লাস</p></Result>}
      <p className="text-[11px] text-gray-400">সাধারণ নির্দেশনা — অসুস্থতা থাকলে ডাক্তারের পরামর্শ মানুন।</p>
    </div>
  )
}

/* 18 ── লক্ষ্য অনুযায়ী ক্যালরি ── */
export function CalorieGoal() {
  const [w, setW] = useState(''); const [h, setH] = useState(''); const [a, setA] = useState(''); const [g, setG] = useState('m')
  const [act, setAct] = useState('1.375'); const [goal, setGoal] = useState('0')
  const ok = Number(w) > 0 && Number(h) > 0 && Number(a) > 0
  const bmr = ok ? 10 * Number(w) + 6.25 * Number(h) - 5 * Number(a) + (g === 'm' ? 5 : -161) : 0
  const target = ok ? Math.round(bmr * Number(act)) + Number(goal) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="ওজন (কেজি)" v={w} set={setW} /><Num label="উচ্চতা (সেমি)" v={h} set={setH} /><Num label="বয়স" v={a} set={setA} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className={lbl}>লিঙ্গ</label><select className={inp} value={g} onChange={e => setG(e.target.value)}><option value="m">পুরুষ</option><option value="f">মহিলা</option></select></div>
        <div><label className={lbl}>কাজের ধরন</label>
          <select className={inp} value={act} onChange={e => setAct(e.target.value)}>
            <option value="1.2">বসে কাজ</option><option value="1.375">হালকা</option><option value="1.55">মাঝারি</option><option value="1.725">ভারী</option>
          </select></div>
        <div><label className={lbl}>লক্ষ্য</label>
          <select className={inp} value={goal} onChange={e => setGoal(e.target.value)}>
            <option value="-500">ওজন কমানো</option><option value="0">ওজন ধরে রাখা</option><option value="300">ওজন বাড়ানো</option>
          </select></div>
      </div>
      {ok && target > 0 && (
        <Result>
          <Big>প্রতিদিন {bn(target)} ক্যালরি</Big>
          <p className="text-sm text-gray-600">প্রোটিন {bn(Math.round((target * 0.3) / 4))} গ্রাম · চর্বি {bn(Math.round((target * 0.25) / 9))} গ্রাম · শর্করা {bn(Math.round((target * 0.45) / 4))} গ্রাম</p>
        </Result>
      )}
    </div>
  )
}

/* 19 ── হৃদস্পন্দনের জোন ── */
export function HrZones() {
  const [age, setAge] = useState('')
  const max = Number(age) > 0 ? 220 - Number(age) : 0
  const zones: [string, number, number, string][] = [
    ['জোন ১ — হালকা হাঁটা', 50, 60, 'ওয়ার্ম আপ ও পুনরুদ্ধার'],
    ['জোন ২ — চর্বি গলা', 60, 70, 'দীর্ঘক্ষণ চালিয়ে যাওয়া যায়'],
    ['জোন ৩ — মাঝারি', 70, 80, 'হৃদযন্ত্রের ফিটনেস বাড়ে'],
    ['জোন ৪ — কঠিন', 80, 90, 'গতি ও ধারণক্ষমতা বাড়ে'],
    ['জোন ৫ — সর্বোচ্চ', 90, 100, 'শুধু অল্প সময়ের জন্য'],
  ]
  return (
    <div className={card}>
      <Num label="আপনার বয়স" v={age} set={setAge} />
      {max > 0 && (
        <>
          <Result><Big>সর্বোচ্চ হৃদস্পন্দন প্রায় {bn(max)}/মিনিট</Big></Result>
          {zones.map(([n, lo, hi, desc]) => (
            <div key={n} className="flex justify-between items-center text-sm border-b border-slate-50 py-1.5">
              <span><b>{n}</b><span className="block text-[11px] text-gray-400">{desc}</span></span>
              <b style={{ color: VIOLET }}>{bn(Math.round((max * lo) / 100))}–{bn(Math.round((max * hi) / 100))}</b>
            </div>
          ))}
        </>
      )}
      <p className="text-[11px] text-gray-400">২২০ − বয়স সূত্রের আনুমানিক হিসাব। বুক ব্যথা/অস্বস্তি হলে থামুন ও ডাক্তার দেখান।</p>
    </div>
  )
}

/* 20 ── পদক্ষেপ → দূরত্ব/ক্যালরি ── */
export function StepsCalc() {
  const [steps, setSteps] = useState(''); const [h, setH] = useState(''); const [w, setW] = useState('')
  const S = Number(steps)
  const stride = Number(h) > 0 ? (Number(h) * 0.415) / 100 : 0.75
  const km = S > 0 ? (S * stride) / 1000 : 0
  const kcal = km > 0 ? km * (Number(w) > 0 ? Number(w) : 70) * 0.95 : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="পদক্ষেপ" v={steps} set={setSteps} /><Num label="উচ্চতা (সেমি)" v={h} set={setH} /><Num label="ওজন (কেজি)" v={w} set={setW} />
      </div>
      {km > 0 && <Result><Big>{bn(km.toFixed(2))} কিলোমিটার হাঁটা</Big><p className="text-sm text-gray-600">ক্যালরি ঝরেছে প্রায় {bn(Math.round(kcal))} · প্রতি ধাপ {bn(stride.toFixed(2))} মিটার</p></Result>}
      <p className="text-[11px] text-gray-400">উচ্চতা না দিলে গড় ধাপের দৈর্ঘ্য ০.৭৫ মিটার ধরা হয়েছে। ক্যালরি আনুমানিক।</p>
    </div>
  )
}

/* 21 ── গর্ভাবস্থার সম্ভাব্য তারিখ ── */
export function DueDate() {
  const [lmp, setLmp] = useState('')
  let out: any = null
  if (lmp) {
    const d = new Date(lmp + 'T00:00:00')
    if (!isNaN(d.getTime())) {
      const due = new Date(d); due.setDate(due.getDate() + 280)
      const days = Math.floor((Date.now() - d.getTime()) / 86400000)
      out = { due, weeks: Math.floor(days / 7), rem: days % 7, days, valid: days >= 0 && days <= 300 }
    }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>শেষ মাসিকের প্রথম দিন</label><input className={inp} type="date" value={lmp} onChange={e => setLmp(e.target.value)} /></div>
      {out && out.valid && (
        <Result>
          <Big>সম্ভাব্য প্রসবের তারিখ: {out.due.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</Big>
          <p className="text-sm text-gray-600">এখন চলছে {bn(out.weeks)} সপ্তাহ {bn(out.rem)} দিন ({out.weeks < 14 ? 'প্রথম' : out.weeks < 28 ? 'দ্বিতীয়' : 'তৃতীয়'} ট্রাইমেস্টার) · অগ্রগতি {bn(Math.min(100, Math.round((out.days / 280) * 100)))}%</p>
        </Result>
      )}
      {out && !out.valid && <p className="text-sm text-red-600">তারিখটি ঠিকমতো বসান।</p>}
      <p className="text-[11px] text-gray-400">শুধু আনুমানিক ধারণা (শেষ মাসিক + ২৮০ দিন) — সঠিক তারিখ ও যত্নের জন্য অবশ্যই ডাক্তারের পরামর্শ নিন।</p>
    </div>
  )
}

/* 46 ── রক্তচাপের খাতা ── */
function bpCat(sys: number, dia: number): [string, string] {
  if (sys > 180 || dia > 120) return ['সংকটজনক — এখনই ডাক্তার দেখান', '#dc2626']
  if (sys >= 140 || dia >= 90) return ['উচ্চ (পর্যায় ২)', '#dc2626']
  if (sys >= 130 || dia >= 80) return ['উচ্চ (পর্যায় ১)', '#f59e0b']
  if (sys >= 120) return ['কিছুটা বেশি', '#f59e0b']
  return ['স্বাভাবিক', '#059669']
}
export function BpLog() {
  const [list, setList] = useLS<{ at: number; sys: number; dia: number; pulse?: number }[]>('tool-bp', [])
  const [sys, setSys] = useState(''); const [dia, setDia] = useState(''); const [pulse, setPulse] = useState('')
  const avg = list.length ? { s: Math.round(list.reduce((x, y) => x + y.sys, 0) / list.length), d: Math.round(list.reduce((x, y) => x + y.dia, 0) / list.length) } : null
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="উপরের (সিস্টোলিক)" v={sys} set={setSys} /><Num label="নিচের (ডায়াস্টোলিক)" v={dia} set={setDia} /><Num label="পালস (ঐচ্ছিক)" v={pulse} set={setPulse} />
      </div>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
        onClick={() => { if (Number(sys) > 0 && Number(dia) > 0) { setList([{ at: Date.now(), sys: Number(sys), dia: Number(dia), pulse: Number(pulse) || undefined }, ...list]); setSys(''); setDia(''); setPulse('') } }}>মাপ যোগ করুন</button>
      {avg && <p className="text-sm text-center text-gray-600">গড়: <b>{bn(avg.s)}/{bn(avg.d)}</b> ({bn(list.length)}টি মাপ)</p>}
      {list.map((x, i) => {
        const [labelTxt, color] = bpCat(x.sys, x.dia)
        return (
          <div key={i} className="border rounded-xl p-3 flex items-center gap-3">
            <p className="text-xl font-extrabold">{bn(x.sys)}/{bn(x.dia)}</p>
            <div className="flex-1">
              <p className="text-xs font-bold" style={{ color }}>{labelTxt}</p>
              <p className="text-[11px] text-gray-400">{new Date(x.at).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{x.pulse ? ' · পালস ' + bn(x.pulse) : ''}</p>
            </div>
            <button type="button" className="text-red-500 font-bold" onClick={() => setList(list.filter((_, y) => y !== i))}>×</button>
          </div>
        )
      })}
      {list.length === 0 && <p className="text-sm text-gray-400 text-center">মাপগুলো শুধু আপনার ফোনে থাকে। এটি চিকিৎসা পরামর্শ নয়।</p>}
    </div>
  )
}

/* ════════ লেখা ও টেক্সট ════════ */

/* 22 ── লেখার কেস বদল ── */
export function CaseConv() {
  const [t, setT] = useState('')
  const modes: [string, (s: string) => string][] = [
    ['বড় হাতের (UPPER)', s => s.toUpperCase()],
    ['ছোট হাতের (lower)', s => s.toLowerCase()],
    ['প্রতি শব্দের প্রথম অক্ষর', s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase())],
    ['বাক্যের ধরন', s => s.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, c => c.toUpperCase())],
    ['মজার কেস (aLtErNaTiNg)', s => s.split('').map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('')],
  ]
  return (
    <div className={card}>
      <textarea className={ta} rows={4} value={t} onChange={e => setT(e.target.value)} placeholder="ইংরেজি লেখা লিখুন বা পেস্ট করুন..." />
      <div className="flex flex-wrap gap-2">
        {modes.map(([labelTxt, fn]) => (
          <button key={labelTxt} type="button" className={btnGhost + ' !py-2 text-xs'} onClick={() => setT(fn(t))}>{labelTxt}</button>
        ))}
        <button type="button" className={btn + ' !py-2 text-xs'} style={{ background: VIOLET }} onClick={() => copy(t)}>কপি</button>
      </div>
      <p className="text-[11px] text-gray-400">{bn(t.length)} অক্ষর · {bn(t.trim() ? t.trim().split(/\s+/).length : 0)} শব্দ</p>
    </div>
  )
}

/* 23 ── লেখা উল্টানো ── */
export function ReverseText() {
  const [t, setT] = useState(''); const [byWord, setByWord] = useState(false)
  const out = byWord ? t.split(/\s+/).reverse().join(' ') : [...t].reverse().join('')
  return (
    <div className={card}>
      <textarea className={ta} rows={3} value={t} onChange={e => setT(e.target.value)} placeholder="লেখা দিন..." />
      <label className="text-sm font-bold flex items-center gap-2"><input type="checkbox" checked={byWord} onChange={e => setByWord(e.target.checked)} /> শব্দ অনুযায়ী উল্টান</label>
      {t && <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-sm whitespace-pre-wrap break-words">{out}</div>}
      {t && <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => copy(out)}>উল্টানো লেখা কপি করুন</button>}
    </div>
  )
}

/* 24 ── ডুপ্লিকেট লাইন বাদ ── */
export function DedupeLines() {
  const [t, setT] = useState(''); const [dropEmpty, setDropEmpty] = useState(true)
  const lines = t.split('\n')
  const seen = new Set<string>(); const kept: string[] = []
  for (const l of lines) { const k = l.trim(); if (dropEmpty && !k) continue; if (!seen.has(k)) { seen.add(k); kept.push(l) } }
  const out = kept.join('\n')
  return (
    <div className={card}>
      <textarea className={ta} rows={6} value={t} onChange={e => setT(e.target.value)} placeholder="প্রতি লাইনে একটি করে আইটেম..." />
      <label className="text-sm font-bold flex items-center gap-2"><input type="checkbox" checked={dropEmpty} onChange={e => setDropEmpty(e.target.checked)} /> খালি লাইনও বাদ দিন</label>
      {t && <p className="text-sm text-gray-600">{bn(lines.length)} লাইন → <b>{bn(kept.length)} লাইন</b> ({bn(lines.length - kept.length)}টি ডুপ্লিকেট বাদ)</p>}
      {t && <><textarea className={ta} rows={5} readOnly value={out} /><button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => copy(out)}>ফলাফল কপি করুন</button></>}
    </div>
  )
}

/* 25 ── স্লাগ তৈরি ── */
export function SlugGen() {
  const [t, setT] = useState('')
  const slug = t.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  return (
    <div className={card}>
      <input className={inp} value={t} onChange={e => setT(e.target.value)} placeholder="শিরোনাম লিখুন — যেমন: My First Blog Post" />
      {slug && <div className="rounded-xl bg-slate-900 text-white font-mono text-sm p-3 break-all">{slug}</div>}
      {slug && <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => copy(slug)}>কপি করুন</button>}
    </div>
  )
}

/* 26 ── Base64 ── */
export function Base64Tool() {
  const [t, setT] = useState(''); const [out, setOut] = useState(''); const [err, setErr] = useState('')
  function enc() {
    setErr('')
    try { const bytes = new TextEncoder().encode(t); let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b) }); setOut(btoa(bin)) }
    catch { setErr('এনকোড করা যায়নি।') }
  }
  function dec() {
    setErr('')
    try { const bin = atob(t.trim()); const bytes = Uint8Array.from(bin, c => c.charCodeAt(0)); setOut(new TextDecoder().decode(bytes)) }
    catch { setErr('সঠিক Base64 নয় — লেখাটি যাচাই করুন।') }
  }
  return (
    <div className={card}>
      <textarea className={ta} rows={4} value={t} onChange={e => setT(e.target.value)} placeholder="লেখা বা Base64 দিন..." />
      <div className="flex gap-2">
        <button type="button" className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={enc}>এনকোড →</button>
        <button type="button" className={btnGhost + ' flex-1'} onClick={dec}>← ডিকোড</button>
      </div>
      {err && <p className="text-sm text-red-600 font-bold">{err}</p>}
      {out && <><textarea className={ta} rows={4} readOnly value={out} /><button type="button" className={btnGhost + ' w-full'} onClick={() => copy(out)}>ফলাফল কপি করুন</button></>}
      <p className="text-[11px] text-gray-400">বাংলা লেখাও ঠিকমতো এনকোড হয় — সব কাজ আপনার ফোনেই হয়।</p>
    </div>
  )
}

/* 27 ── URL এনকোড/ডিকোড ── */
export function UrlTool() {
  const [t, setT] = useState(''); const [out, setOut] = useState(''); const [err, setErr] = useState('')
  function run(encMode: boolean) {
    setErr('')
    try { setOut(encMode ? encodeURIComponent(t) : decodeURIComponent(t.trim())) }
    catch { setErr('ডিকোড করা যায়নি — লেখাটি সঠিক URL-এনকোডেড নয়।') }
  }
  return (
    <div className={card}>
      <textarea className={ta} rows={3} value={t} onChange={e => setT(e.target.value)} placeholder="লিংক বা লেখা দিন..." />
      <div className="flex gap-2">
        <button type="button" className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => run(true)}>এনকোড →</button>
        <button type="button" className={btnGhost + ' flex-1'} onClick={() => run(false)}>← ডিকোড</button>
      </div>
      {err && <p className="text-sm text-red-600 font-bold">{err}</p>}
      {out && <><textarea className={ta} rows={3} readOnly value={out} /><button type="button" className={btnGhost + ' w-full'} onClick={() => copy(out)}>কপি করুন</button></>}
    </div>
  )
}

/* 28 ── JSON সাজানো ── */
export function JsonTool() {
  const [t, setT] = useState(''); const [out, setOut] = useState(''); const [err, setErr] = useState('')
  function run(mini: boolean) {
    setErr('')
    try { const obj = JSON.parse(t); setOut(mini ? JSON.stringify(obj) : JSON.stringify(obj, null, 2)) }
    catch (e: any) { setOut(''); setErr('JSON-এ ভুল আছে: ' + (e?.message || '')) }
  }
  return (
    <div className={card}>
      <textarea className={ta + ' font-mono'} rows={7} value={t} onChange={e => setT(e.target.value)} placeholder='{"name": "..."} — JSON পেস্ট করুন' />
      <div className="flex gap-2">
        <button type="button" className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => run(false)}>সাজিয়ে দেখুন</button>
        <button type="button" className={btnGhost + ' flex-1'} onClick={() => run(true)}>ছোট করুন</button>
      </div>
      {err && <p className="text-sm text-red-600 font-bold">{err}</p>}
      {out && <><pre className="rounded-xl bg-slate-900 text-green-200 text-xs p-3 overflow-auto max-h-72 whitespace-pre-wrap break-words">{out}</pre><button type="button" className={btnGhost + ' w-full'} onClick={() => copy(out)}>কপি করুন</button></>}
    </div>
  )
}

/* 29 ── রঙ রূপান্তর ── */
function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(m)) return null
  return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)]
}
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, Math.round(l * 100)]
  const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  let h = 0
  if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)]
}
function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return '#' + [f(0), f(8), f(4)].map(x => x.toString(16).padStart(2, '0')).join('')
}
export function ColorConv() {
  const [hex, setHex] = useState('#6349EB')
  const rgb = hexToRgb(hex)
  const hsl = rgb ? rgbToHsl(...rgb) : null
  return (
    <div className={card}>
      <div className="flex gap-3 items-center">
        <input type="color" value={rgb ? hex : '#6349EB'} onChange={e => setHex(e.target.value)} className="w-16 h-14 rounded-xl border cursor-pointer bg-white" />
        <div className="flex-1"><label className={lbl}>HEX কোড</label><input className={inp + ' font-mono'} value={hex} onChange={e => setHex(e.target.value)} placeholder="#6349EB" /></div>
      </div>
      {rgb && hsl ? (
        <div className="space-y-2">
          {([['HEX', hex.toUpperCase()], ['RGB', `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`], ['HSL', `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`]] as [string, string][]).map(([k, v]) => (
            <button key={k} type="button" className="w-full flex justify-between items-center rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5" onClick={() => copy(v)}>
              <span className="text-xs font-bold text-gray-400">{k}</span><span className="font-mono text-sm font-bold">{v}</span><span className="text-[11px] text-gray-400">কপি</span>
            </button>
          ))}
          <div className="h-16 rounded-xl border" style={{ background: hex }} />
        </div>
      ) : <p className="text-sm text-red-600">সঠিক HEX কোড দিন (যেমন #FF5733)।</p>}
    </div>
  )
}

/* 30 ── রঙের প্যালেট ── */
export function PaletteGen() {
  const [base, setBase] = useState('#6349EB')
  const rgb = hexToRgb(base) || [99, 73, 235]
  const [h, s, l] = rgbToHsl(...rgb)
  const groups: [string, string[]][] = [
    ['একই রঙের ছায়া', [90, 75, 60, 45, 30].map(x => hslToHex(h, s, x))],
    ['সম্পূরক (বিপরীত রঙসহ)', [0, 180, 30, 210].map(x => hslToHex((h + x) % 360, s, l))],
    ['অনুরূপ (পাশের রঙ)', [-30, 0, 30, 60].map(x => hslToHex((h + x + 360) % 360, s, l))],
    ['ত্রিভুজ (ট্রায়াডিক)', [0, 120, 240].map(x => hslToHex((h + x) % 360, s, l))],
  ]
  return (
    <div className={card}>
      <div className="flex gap-3 items-center">
        <input type="color" value={base} onChange={e => setBase(e.target.value)} className="w-16 h-14 rounded-xl border cursor-pointer bg-white" />
        <div className="flex-1"><label className={lbl}>মূল রঙ</label><input className={inp + ' font-mono'} value={base} onChange={e => setBase(e.target.value)} /></div>
        <button type="button" className={btnGhost} onClick={() => { const c = '#' + [rnd(256), rnd(256), rnd(256)].map(x => x.toString(16).padStart(2, '0')).join(''); setBase(c) }}>🎲 র‍্যান্ডম</button>
      </div>
      {groups.map(([name, colors]) => (
        <div key={name}>
          <p className="text-xs font-bold text-gray-500 mb-1.5">{name}</p>
          <div className="flex rounded-xl overflow-hidden border">
            {colors.map(c => (
              <button key={c} type="button" className="flex-1 h-14 relative" style={{ background: c }} onClick={() => copy(c)} title={c}>
                <span className="absolute inset-x-0 bottom-0 text-[9px] font-mono text-white text-center" style={{ textShadow: '0 1px 3px rgba(0,0,0,.7)' }}>{c}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-gray-400">যেকোনো রঙে চাপ দিলে HEX কোড কপি হয়ে যাবে।</p>
    </div>
  )
}

/* 31 ── UUID তৈরি ── */
export function UuidGen() {
  const [list, setList] = useState<string[]>([])
  function gen() {
    const one = () => (crypto as any).randomUUID ? (crypto as any).randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = rnd(16); return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16) })
    setList([one(), one(), one(), one(), one()])
  }
  useEffect(() => { gen() }, [])
  return (
    <div className={card}>
      {list.map(u => (
        <button key={u} type="button" className="w-full rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 font-mono text-[13px] text-left break-all" onClick={() => copy(u)}>{u}</button>
      ))}
      <div className="flex gap-2">
        <button type="button" className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => { playSound('tap'); gen() }}>নতুন ৫টি</button>
        <button type="button" className={btnGhost + ' flex-1'} onClick={() => copy(list.join('\n'))}>সব কপি</button>
      </div>
    </div>
  )
}

/* 32 ── PIN তৈরি ── */
export function PinGen() {
  const [len, setLen] = useState(4)
  const [list, setList] = useState<string[]>([])
  function gen() { setList(Array.from({ length: 6 }, () => Array.from({ length: len }, () => rnd(10)).join(''))) }
  useEffect(() => { gen() }, [len])
  return (
    <div className={card + ' text-center'}>
      <div className="flex gap-2 justify-center">
        {[4, 6].map(n => (
          <button key={n} type="button" onClick={() => setLen(n)} className={'px-4 py-2 rounded-xl text-sm font-bold ' + (len === n ? 'text-white' : 'border')} style={len === n ? { background: VIOLET } : undefined}>{bn(n)} সংখ্যার</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {list.map((p, i) => <p key={i} className="text-2xl font-extrabold tracking-[.2em] rounded-xl bg-slate-50 border border-slate-100 py-3">{bn(p)}</p>)}
      </div>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { playSound('tap'); gen() }}>নতুন PIN</button>
      <p className="text-[11px] text-gray-400">জন্মতারিখের মতো সহজ PIN ব্যবহার করবেন না।</p>
    </div>
  )
}

/* ════════ খেলা ও মজা ════════ */

/* 33 ── দল তৈরি ── */
export function TeamMaker() {
  const [t, setT] = useState(''); const [n, setN] = useState('2'); const [teams, setTeams] = useState<string[][]>([])
  function make() {
    const names = t.split('\n').map(x => x.trim()).filter(Boolean)
    if (!names.length) return
    const shuffled = [...names]
    for (let i = shuffled.length - 1; i > 0; i--) { const j = rnd(i + 1); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]] }
    const cnt = Math.max(1, Math.min(Number(n) || 2, names.length))
    const out: string[][] = Array.from({ length: cnt }, () => [])
    shuffled.forEach((name, i) => out[i % cnt].push(name))
    setTeams(out)
    playSound('success')
  }
  return (
    <div className={card}>
      <textarea className={ta} rows={6} value={t} onChange={e => setT(e.target.value)} placeholder={'প্রতি লাইনে একজনের নাম...\nকরিম\nরহিম\nজামাল'} />
      <div className="flex gap-2 items-end">
        <div className="flex-1"><Num label="কয়টি দল?" v={n} set={setN} /></div>
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={make}>দল বানান</button>
      </div>
      {teams.map((tm, i) => (
        <div key={i} className="rounded-xl border p-3">
          <p className="font-extrabold mb-1" style={{ color: VIOLET }}>দল {bn(i + 1)} ({bn(tm.length)} জন)</p>
          <p className="text-sm text-gray-700">{tm.join(' · ')}</p>
        </div>
      ))}
    </div>
  )
}

/* 34 ── র‍্যান্ডম বাছাই ── */
export function RandomPicker() {
  const [t, setT] = useState(''); const [show, setShow] = useState(''); const [busy, setBusy] = useState(false)
  function pick() {
    const items = t.split('\n').map(x => x.trim()).filter(Boolean)
    if (!items.length || busy) return
    setBusy(true)
    let count = 0
    const id = setInterval(() => {
      setShow(items[rnd(items.length)])
      if (++count > 14) { clearInterval(id); setShow(items[rnd(items.length)]); setBusy(false); playSound('success') }
    }, 70)
  }
  return (
    <div className={card + ' text-center'}>
      <textarea className={ta + ' text-left'} rows={5} value={t} onChange={e => setT(e.target.value)} placeholder="প্রতি লাইনে একটি করে বিকল্প..." />
      <p className="text-3xl font-extrabold min-h-[44px] flex items-center justify-center" style={{ color: VIOLET }}>{show || '🎁'}</p>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={pick} disabled={busy}>{busy ? 'বাছাই হচ্ছে...' : 'একটি বাছুন'}</button>
    </div>
  )
}

/* 35 ── সিদ্ধান্তের চাকা ── */
const WHEEL_COLORS = ['#6349EB', '#f59e0b', '#059669', '#db2777', '#0284c7', '#dc2626', '#7c3aed', '#0d9488']
export function DecisionWheel() {
  const [t, setT] = useState('হ্যাঁ\nনা\nআবার ভাবুন')
  const [rot, setRot] = useState(0); const [spin, setSpin] = useState(false); const [win, setWin] = useState('')
  const opts = t.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8)
  const seg = opts.length ? 360 / opts.length : 360
  const bg = opts.length ? `conic-gradient(${opts.map((_, i) => `${WHEEL_COLORS[i % 8]} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ')})` : '#e2e8f0'
  function go() {
    if (opts.length < 2 || spin) return
    setWin(''); setSpin(true)
    const extra = 360 * 5 + rnd(360)
    const target = rot + extra
    setRot(target)
    setTimeout(() => {
      const eff = (360 - (target % 360)) % 360
      setWin(opts[Math.floor(eff / seg) % opts.length])
      setSpin(false); playSound('success')
    }, 4200)
  }
  return (
    <div className={card + ' text-center'}>
      <textarea className={ta + ' text-left'} rows={4} value={t} onChange={e => setT(e.target.value)} placeholder="প্রতি লাইনে একটি করে বিকল্প (সর্বোচ্চ ৮টি)" />
      <div className="relative w-56 h-56 mx-auto">
        <div className="absolute left-1/2 -translate-x-1/2 -top-1 z-10 text-2xl">▼</div>
        <div className="w-full h-full rounded-full border-4 border-white shadow-lg" style={{ background: bg, transform: `rotate(${rot}deg)`, transition: spin ? 'transform 4.1s cubic-bezier(.12,.8,.16,1)' : 'none' }} />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-14 h-14 rounded-full bg-white shadow flex items-center justify-center text-xl">🎯</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 justify-center">
        {opts.map((o, i) => <span key={i} className="text-[11px] font-bold px-2 py-1 rounded-full text-white" style={{ background: WHEEL_COLORS[i % 8] }}>{o}</span>)}
      </div>
      {win && <p className="text-xl font-extrabold" style={{ color: VIOLET }}>ফলাফল: {win}</p>}
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={go} disabled={spin}>{spin ? 'ঘুরছে...' : 'চাকা ঘোরান'}</button>
    </div>
  )
}

/* 36 ── টাইপিং গতি পরীক্ষা ── */
const TYPE_SAMPLES: Record<string, string> = {
  bn: 'বাংলা আমার মায়ের ভাষা। পড়াশোনা করলে জীবনে সফল হওয়া যায়। প্রতিদিন অল্প অল্প করে অনুশীলন করলেই টাইপিং গতি বাড়বে।',
  en: 'The quick brown fox jumps over the lazy dog. Practice makes a man perfect, so keep typing every single day.',
}
export function TypingTest() {
  const [lang, setLang] = useState<'bn' | 'en'>('bn')
  const [typed, setTyped] = useState(''); const [start, setStart] = useState<number | null>(null); const [done, setDone] = useState(false)
  const sample = TYPE_SAMPLES[lang]
  const correct = [...typed].filter((c, i) => c === sample[i]).length
  const mins = start ? (Date.now() - start) / 60000 : 0
  const wpm = mins > 0 ? Math.round(correct / 5 / mins) : 0
  const acc = typed.length ? Math.round((correct / typed.length) * 100) : 100
  function reset(l: 'bn' | 'en') { setLang(l); setTyped(''); setStart(null); setDone(false) }
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['bn', 'বাংলা'], ['en', 'English']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => reset(k)} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (lang === k ? 'text-white' : 'border')} style={lang === k ? { background: VIOLET } : undefined}>{l}</button>
        ))}
      </div>
      <p className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-[15px] leading-relaxed">
        {[...sample].map((c, i) => (
          <span key={i} style={{ color: i < typed.length ? (typed[i] === c ? '#059669' : '#dc2626') : '#94a3b8', background: i < typed.length && typed[i] !== c ? '#fee2e2' : undefined }}>{c}</span>
        ))}
      </p>
      <textarea className={ta} rows={3} value={typed} disabled={done}
        onChange={e => { if (!start) setStart(Date.now()); setTyped(e.target.value); if (e.target.value.length >= sample.length) setDone(true) }}
        placeholder="এখানে টাইপ শুরু করুন — সময় নিজে থেকেই চলবে..." />
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[bn(wpm), 'গতি (WPM)'], [bn(acc) + '%', 'নির্ভুলতা'], [bn(typed.length) + '/' + bn(sample.length), 'অক্ষর']].map(([v, l]) => (
          <div key={l} className="rounded-xl bg-slate-50 border border-slate-100 py-2"><p className="font-extrabold">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>
        ))}
      </div>
      {done && <p className="text-center font-extrabold text-green-700">শেষ! গতি {bn(wpm)} WPM, নির্ভুলতা {bn(acc)}%</p>}
      <button type="button" className={btnGhost + ' w-full'} onClick={() => reset(lang)}>আবার চেষ্টা</button>
    </div>
  )
}

/* 37 ── প্রতিক্রিয়া সময় ── */
export function ReactionTest() {
  const [state, setState] = useState<'idle' | 'wait' | 'go' | 'early'>('idle')
  const [ms, setMs] = useState<number | null>(null)
  const [history, setHistory] = useState<number[]>([])
  const timer = useRef<any>(null); const goAt = useRef(0)
  function begin() {
    setState('wait'); setMs(null)
    timer.current = setTimeout(() => { goAt.current = Date.now(); setState('go') }, 1200 + rnd(3000))
  }
  function tap() {
    if (state === 'wait') { clearTimeout(timer.current); setState('early') }
    else if (state === 'go') { const v = Date.now() - goAt.current; setMs(v); setHistory([v, ...history].slice(0, 10)); setState('idle'); playSound('success') }
    else begin()
  }
  const best = history.length ? Math.min(...history) : null
  const avg = history.length ? Math.round(history.reduce((a, b) => a + b, 0) / history.length) : null
  return (
    <div className={card}>
      <button type="button" onClick={tap}
        className="w-full h-44 rounded-2xl text-white font-extrabold text-xl transition-colors"
        style={{ background: state === 'go' ? '#059669' : state === 'wait' ? '#dc2626' : VIOLET }}>
        {state === 'go' ? 'এখন চাপ দিন!' : state === 'wait' ? 'অপেক্ষা করুন... সবুজ হলে চাপ দেবেন' : state === 'early' ? 'আগেই চাপ দিয়েছেন! আবার চেষ্টা করুন' : ms !== null ? bn(ms) + ' মিলিসেকেন্ড — আবার খেলতে চাপ দিন' : 'শুরু করতে চাপ দিন'}
      </button>
      {best !== null && <p className="text-sm text-center text-gray-600">সেরা: <b>{bn(best)} ms</b> · গড়: <b>{bn(avg || 0)} ms</b> · চেষ্টা: {bn(history.length)} বার</p>}
      <p className="text-[11px] text-gray-400 text-center">মানুষের গড় প্রতিক্রিয়া সময় প্রায় ২৫০ মিলিসেকেন্ড।</p>
    </div>
  )
}

/* 38 ── সংখ্যা মনে রাখার খেলা ── */
export function MemoryGame() {
  const [level, setLevel] = useState(3); const [num, setNum] = useState(''); const [phase, setPhase] = useState<'idle' | 'show' | 'ask' | 'done'>('idle')
  const [guess, setGuess] = useState(''); const [ok, setOk] = useState<boolean | null>(null); const [best, setBest] = useState(3)
  function start() {
    const n = Array.from({ length: level }, () => rnd(10)).join('')
    setNum(n); setGuess(''); setOk(null); setPhase('show')
    setTimeout(() => setPhase('ask'), Math.max(1200, 3200 - level * 150))
  }
  function check() {
    const good = guess.trim() === num
    setOk(good); setPhase('done')
    if (good) { setBest(Math.max(best, level + 1)); setLevel(level + 1); playSound('success') }
    else setLevel(Math.max(3, level - 1))
  }
  return (
    <div className={card + ' text-center'}>
      <p className="text-sm text-gray-500">ধাপ {bn(level)} সংখ্যা · আপনার সেরা ধাপ {bn(best)}</p>
      {phase === 'show' && <p className="text-5xl font-extrabold tracking-[.25em] py-6" style={{ color: VIOLET }}>{bn(num)}</p>}
      {phase === 'ask' && (
        <>
          <p className="font-bold py-2">সংখ্যাটি মনে করে লিখুন:</p>
          <input className={inp + ' text-center text-2xl tracking-[.25em]'} inputMode="numeric" value={guess} onChange={e => setGuess(e.target.value)} />
          <button type="button" className={btn + ' w-full mt-2'} style={{ background: VIOLET }} onClick={check}>মিলিয়ে দেখুন</button>
        </>
      )}
      {phase === 'done' && <p className={'text-xl font-extrabold py-4 ' + (ok ? 'text-green-700' : 'text-red-600')}>{ok ? 'ঠিক হয়েছে! পরের ধাপে আরও লম্বা সংখ্যা।' : 'ভুল — সঠিক ছিল ' + bn(num)}</p>}
      {(phase === 'idle' || phase === 'done') && <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={start}>{phase === 'idle' ? 'খেলা শুরু' : 'আবার খেলুন'}</button>}
      <p className="text-[11px] text-gray-400">সংখ্যাটি অল্প সময় দেখানো হবে — মনোযোগ দিয়ে মনে রাখুন।</p>
    </div>
  )
}

/* ════════ পড়াশোনা ════════ */

/* 39 ── ফ্ল্যাশকার্ড ── */
export function Flashcards() {
  const [cards, setCards] = useLS<{ q: string; a: string }[]>('tool-flashcards', [])
  const [q, setQ] = useState(''); const [a, setA] = useState('')
  const [idx, setIdx] = useState(0); const [flip, setFlip] = useState(false)
  const cur = cards.length ? cards[Math.min(idx, cards.length - 1)] : null
  return (
    <div className={card}>
      {cur ? (
        <>
          <button type="button" className="w-full min-h-[150px] rounded-2xl p-5 text-center text-white shadow" style={{ background: 'linear-gradient(150deg,#8B66FF,#6349EB)' }} onClick={() => setFlip(!flip)}>
            <p className="text-[11px] font-bold opacity-80">{flip ? 'উত্তর' : 'প্রশ্ন'} · চাপ দিলে {flip ? 'প্রশ্ন' : 'উত্তর'} দেখাবে</p>
            <p className="text-xl font-extrabold mt-2 whitespace-pre-wrap">{flip ? cur.a : cur.q}</p>
          </button>
          <div className="flex gap-2 items-center">
            <button type="button" className={btnGhost + ' flex-1'} onClick={() => { setIdx((idx - 1 + cards.length) % cards.length); setFlip(false) }}>← আগের</button>
            <span className="text-sm font-bold">{bn(Math.min(idx, cards.length - 1) + 1)}/{bn(cards.length)}</span>
            <button type="button" className={btnGhost + ' flex-1'} onClick={() => { setIdx((idx + 1) % cards.length); setFlip(false) }}>পরের →</button>
            <button type="button" className={btnGhost} onClick={() => { setIdx(rnd(cards.length)); setFlip(false) }}>🔀</button>
            <button type="button" className="text-red-500 font-bold px-1" onClick={() => { setCards(cards.filter((_, i) => i !== Math.min(idx, cards.length - 1))); setIdx(0); setFlip(false) }}>×</button>
          </div>
        </>
      ) : <p className="text-sm text-gray-400 text-center">নিচে নিজের প্রশ্ন-উত্তর যোগ করুন — পড়া মুখস্থ করতে কাজে লাগবে।</p>}
      <div className="border-t pt-3 space-y-2">
        <input className={inp} placeholder="প্রশ্ন" value={q} onChange={e => setQ(e.target.value)} />
        <input className={inp} placeholder="উত্তর" value={a} onChange={e => setA(e.target.value)} />
        <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
          onClick={() => { if (q.trim() && a.trim()) { setCards([...cards, { q: q.trim(), a: a.trim() }]); setQ(''); setA('') } }}>কার্ড যোগ করুন</button>
      </div>
      <p className="text-[11px] text-gray-400">কার্ডগুলো শুধু আপনার ফোনে থাকে।</p>
    </div>
  )
}

/* 40 ── পড়ার রুটিন ── */
const WEEKDAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার']
export function StudyPlanner() {
  const [subs, setSubs] = useState<{ n: string; h: string }[]>([{ n: '', h: '3' }, { n: '', h: '2' }])
  const [start, setStart] = useState('17:00')
  const valid = subs.filter(s => s.n.trim() && Number(s.h) > 0)
  const plan = useMemo(() => {
    if (!valid.length) return null
    const blocks: { n: string; left: number }[] = valid.map(s => ({ n: s.n.trim(), left: Math.round(Number(s.h) * 2) }))
    const days: { n: string; mins: number }[][] = WEEKDAYS.map(() => [])
    let guard = 0
    let bi = 0
    while (blocks.some(b => b.left > 0) && guard++ < 500) {
      const b = blocks[bi % blocks.length]; bi++
      if (b.left <= 0) continue
      let bestDay = 0
      days.forEach((d, i) => { if (d.reduce((s, x) => s + x.mins, 0) < days[bestDay].reduce((s, x) => s + x.mins, 0)) bestDay = i })
      const existing = days[bestDay].find(x => x.n === b.n)
      if (existing) existing.mins += 30; else days[bestDay].push({ n: b.n, mins: 30 })
      b.left--
    }
    return days
  }, [subs.map(s => s.n + s.h).join('|')])
  const slotTimes = (items: { n: string; mins: number }[]) => {
    const [H, M] = start.split(':').map(Number)
    let cur = (H || 17) * 60 + (M || 0)
    return items.map(it => {
      const from = cur; cur += it.mins
      const f = (x: number) => bn(String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'))
      return { ...it, label: f(from) + '–' + f(cur) }
    })
  }
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">বিষয় আর সপ্তাহে কত ঘণ্টা পড়তে চান লিখুন — ৭ দিনে ভাগ করে রুটিন বানিয়ে দেবে।</p>
      {subs.map((s, i) => (
        <div key={i} className="flex gap-2">
          <input className={inp} placeholder="বিষয়ের নাম" value={s.n} onChange={e => { const n = subs.slice(); n[i] = { ...n[i], n: e.target.value }; setSubs(n) }} />
          <input className={inp + ' !w-24'} type="number" placeholder="ঘণ্টা/সপ্তাহ" value={s.h} onChange={e => { const n = subs.slice(); n[i] = { ...n[i], h: e.target.value }; setSubs(n) }} />
          <button type="button" className="text-red-500 font-bold px-1" onClick={() => setSubs(subs.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      <div className="flex gap-2 items-end">
        <button type="button" className={btnGhost + ' flex-1'} onClick={() => setSubs([...subs, { n: '', h: '2' }])}>+ বিষয় যোগ করুন</button>
        <div className="w-32"><label className={lbl}>পড়া শুরু</label><input className={inp} type="time" value={start} onChange={e => setStart(e.target.value)} /></div>
      </div>
      {plan && plan.map((items, di) => (
        <div key={di} className="border rounded-xl p-3">
          <p className="font-extrabold text-sm mb-1" style={{ color: VIOLET }}>{WEEKDAYS[di]}</p>
          {items.length ? slotTimes(items).map((it, i) => (
            <p key={i} className="text-sm text-gray-700 flex justify-between"><span>{it.n}</span><span className="text-gray-400 text-xs">{it.label} ({bn(it.mins / 60)} ঘণ্টা)</span></p>
          )) : <p className="text-sm text-gray-400">বিশ্রাম</p>}
        </div>
      ))}
    </div>
  )
}

/* 42 ── অভ্যাস ট্র্যাকার ── */
export function HabitTracker() {
  const [habits, setHabits] = useLS<{ name: string; days: Record<string, boolean> }[]>('tool-habits', [])
  const [name, setName] = useState('')
  const daysArr = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return d })
  const key = (d: Date) => d.toLocaleDateString('en-CA')
  function streak(h: { days: Record<string, boolean> }) {
    let s = 0; const d = new Date()
    if (!h.days[key(d)]) d.setDate(d.getDate() - 1)
    while (h.days[key(d)]) { s++; d.setDate(d.getDate() - 1) }
    return s
  }
  return (
    <div className={card}>
      <div className="flex gap-2">
        <input className={inp} placeholder="নতুন অভ্যাস — যেমন: ফজরে উঠা, ৩০ মিনিট পড়া" value={name} onChange={e => setName(e.target.value)} />
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={() => { if (name.trim()) { setHabits([...habits, { name: name.trim(), days: {} }]); setName('') } }}>যোগ</button>
      </div>
      {habits.map((h, hi) => (
        <div key={hi} className="border rounded-xl p-3">
          <div className="flex justify-between items-center mb-2">
            <p className="font-extrabold text-sm">{h.name}</p>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">🔥 ধারাবাহিক {bn(streak(h))} দিন</span>
              <button type="button" className="text-red-500 font-bold" onClick={() => setHabits(habits.filter((_, x) => x !== hi))}>×</button>
            </span>
          </div>
          <div className="flex gap-1">
            {daysArr.map(d => {
              const k = key(d); const on = !!h.days[k]
              return (
                <button key={k} type="button" title={k}
                  className={'flex-1 h-9 rounded-lg text-[10px] font-bold ' + (on ? 'text-white' : 'bg-slate-100 text-gray-400')}
                  style={on ? { background: '#059669' } : undefined}
                  onClick={() => { const n = habits.slice(); n[hi] = { ...h, days: { ...h.days, [k]: !on } }; setHabits(n) }}>
                  {bn(d.getDate())}
                </button>
              )
            })}
          </div>
          <div className="flex justify-between text-[10px] text-gray-400 mt-1"><span>{daysArr[0].toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}</span><span>আজ</span></div>
        </div>
      ))}
      {habits.length === 0 && <p className="text-sm text-gray-400 text-center">অভ্যাসের তথ্য শুধু আপনার ফোনে থাকে। দিনের ঘরে চাপ দিয়ে সম্পন্ন চিহ্ন দিন।</p>}
    </div>
  )
}

/* ════════ দৈনন্দিন (আরও) ════════ */

/* 15 ── বায়ুর মান (AQI) ── */
function aqiCat(v: number): [string, string] {
  if (v <= 50) return ['ভালো', '#059669']
  if (v <= 100) return ['মাঝারি', '#ca8a04']
  if (v <= 150) return ['সংবেদনশীলদের জন্য অস্বাস্থ্যকর', '#ea580c']
  if (v <= 200) return ['অস্বাস্থ্যকর', '#dc2626']
  if (v <= 300) return ['খুব অস্বাস্থ্যকর', '#7c3aed']
  return ['ঝুঁকিপূর্ণ', '#831843']
}
export function AqiTool() {
  const [dist, setDist] = useState(getLoc().name)
  const [data, setData] = useState<any>(null); const [fail, setFail] = useState(false); const [loading, setLoading] = useState(false)
  function load(name: string) {
    const loc = districtLoc(name)
    setLoading(true); setFail(false)
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lng}&current=us_aqi,pm2_5,pm10&timezone=Asia%2FDhaka`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('a'))))
      .then(j => { if (j?.current?.us_aqi != null) setData(j.current); else throw new Error('a') })
      .catch(() => setFail(true))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load(getLoc().name) }, [])
  const aqi = data ? Math.round(data.us_aqi) : 0
  const [catLabel, catColor] = data ? aqiCat(aqi) : ['', '']
  return (
    <div className={card}>
      <div className="flex gap-2">
        <select className={inp} value={dist} onChange={e => setDist(e.target.value)}>{DISTRICTS.map(x => <option key={x[1]} value={x[1]}>{x[1]}</option>)}</select>
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={() => load(dist)}>দেখুন</button>
      </div>
      {loading && <p className="text-sm text-gray-400 text-center">লাইভ তথ্য আনা হচ্ছে...</p>}
      {fail && <p className="text-sm text-red-600 text-center">তথ্য আনা যায়নি — ইন্টারনেট সংযোগ দেখুন।</p>}
      {data && (
        <Result>
          <Big><span style={{ color: catColor }}>AQI {bn(aqi)} — {catLabel}</span></Big>
          <p className="text-sm text-gray-600">PM2.5: {bn(Math.round(data.pm2_5))} µg/m³ · PM10: {bn(Math.round(data.pm10))} µg/m³</p>
          <p className="text-xs text-gray-500">{aqi > 150 ? 'বাইরে বের হলে মাস্ক পরুন, ভারী ব্যায়াম এড়িয়ে চলুন।' : aqi > 100 ? 'শ্বাসকষ্টের রোগীরা সতর্ক থাকুন।' : 'বাইরে বের হওয়ার জন্য ভালো সময়।'}</p>
        </Result>
      )}
      <p className="text-[11px] text-gray-400">লাইভ তথ্য: Open-Meteo / CAMS — ইন্টারনেট লাগবে।</p>
    </div>
  )
}

/* 16 ── আমার IP ও সংযোগ ── */
export function MyIp() {
  const [data, setData] = useState<any>(null); const [fail, setFail] = useState(false)
  useEffect(() => {
    fetch('https://ipapi.co/json/').then(r => (r.ok ? r.json() : Promise.reject(new Error('i'))))
      .then(j => { if (j?.ip) setData(j); else setFail(true) }).catch(() => setFail(true))
  }, [])
  const eff = (navigator as any)?.connection?.effectiveType || ''
  return (
    <div className={card}>
      {!data && !fail && <p className="text-sm text-gray-400 text-center">তথ্য আনা হচ্ছে...</p>}
      {fail && <p className="text-sm text-red-600 text-center">তথ্য আনা যায়নি — ইন্টারনেট সংযোগ দেখুন।</p>}
      {data && (
        <div className="space-y-1.5">
          <Result><Big className="font-mono">{data.ip}</Big><p className="text-xs text-gray-500">আপনার পাবলিক IP ঠিকানা</p></Result>
          {([['এলাকা', [data.city, data.region, data.country_name].filter(Boolean).join(', ')], ['ইন্টারনেট কোম্পানি', data.org || ''], ['টাইমজোন', data.timezone || ''], ['সংযোগের ধরন', eff ? eff.toUpperCase() : '']] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="flex justify-between text-sm border-b border-slate-50 py-1.5"><span className="text-gray-500">{k}</span><b className="text-right">{v}</b></div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-gray-400">তথ্য ipapi.co থেকে লাইভ আসে — অ্যাপে কিছু সংরক্ষণ হয় না।</p>
    </div>
  )
}

/* 45 ── স্ক্রিন টাইম খাতা ── */
export function ScreenTimeLog() {
  const [list, setList] = useLS<{ date: string; mins: number }[]>('tool-screentime', [])
  const [date, setDate] = useState(todayStr()); const [h, setH] = useState(''); const [m, setM] = useState('')
  const sorted = [...list].sort((a, b) => (a.date < b.date ? 1 : -1))
  const last7 = sorted.slice(0, 7)
  const weekTotal = last7.reduce((s, x) => s + x.mins, 0)
  const max = Math.max(1, ...last7.map(x => x.mins))
  const fmtM = (x: number) => bn(Math.floor(x / 60)) + ' ঘণ্টা ' + bn(x % 60) + ' মিনিট'
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">প্রতিদিন ফোনে কত সময় গেল নিজে লিখে রাখুন (ফোনের Settings → Digital Wellbeing-এ দেখা যায়) — সপ্তাহের হিসাব এখানে জমবে।</p>
      <div className="grid grid-cols-3 gap-2">
        <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        <Num label="ঘণ্টা" v={h} set={setH} /><Num label="মিনিট" v={m} set={setM} />
      </div>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
        onClick={() => { const mins = (Number(h) || 0) * 60 + (Number(m) || 0); if (date && mins > 0) { setList([...list.filter(x => x.date !== date), { date, mins }]); setH(''); setM('') } }}>যোগ করুন</button>
      {last7.length > 0 && (
        <>
          <div className="flex items-end gap-1.5 h-24">
            {[...last7].reverse().map(x => (
              <div key={x.date} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full rounded-t-lg" style={{ height: Math.max(6, (x.mins / max) * 70) + 'px', background: VIOLET }} />
                <span className="text-[9px] text-gray-400">{bn(new Date(x.date + 'T12:00:00').getDate())}</span>
              </div>
            ))}
          </div>
          <Result><Big>গত {bn(last7.length)} দিনে মোট {fmtM(weekTotal)}</Big><p className="text-sm text-gray-600">দৈনিক গড় {fmtM(Math.round(weekTotal / last7.length))}</p></Result>
          {sorted.slice(0, 5).map(x => (
            <div key={x.date} className="flex justify-between text-sm border-b border-slate-50 py-1">
              <span>{new Date(x.date + 'T12:00:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}</span>
              <span className="flex gap-2"><b>{fmtM(x.mins)}</b><button type="button" className="text-red-500 font-bold" onClick={() => setList(list.filter(y => y.date !== x.date))}>×</button></span>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

/* 47 ── ওষুধের তালিকা ── */
export function MedicineList() {
  const [meds, setMeds] = useLS<{ name: string; dose: string; times: string[] }[]>('tool-meds', [])
  const [name, setName] = useState(''); const [dose, setDose] = useState(''); const [times, setTimes] = useState('08:00')
  const nowHM = new Date().toTimeString().slice(0, 5)
  const schedule = meds.flatMap(m => m.times.map(t => ({ t, name: m.name, dose: m.dose }))).sort((a, b) => (a.t < b.t ? -1 : 1))
  const next = schedule.find(s => s.t >= nowHM) || schedule[0]
  return (
    <div className={card}>
      {schedule.length > 0 && (
        <div>
          <p className="text-xs font-bold text-gray-500 mb-1.5">আজকের সূচি</p>
          {schedule.map((s, i) => (
            <div key={i} className={'flex justify-between items-center rounded-xl px-3 py-2 mb-1.5 border ' + (next && s.t === next.t && s.name === next.name ? 'text-white border-transparent' : 'bg-slate-50 border-slate-100')}
              style={next && s.t === next.t && s.name === next.name ? { background: VIOLET } : undefined}>
              <span className="font-bold text-sm">{s.name}{s.dose ? ' · ' + s.dose : ''}</span>
              <span className="text-sm font-extrabold tabular-nums">{bn(s.t)}{next && s.t === next.t && s.name === next.name ? ' ← পরবর্তী' : ''}</span>
            </div>
          ))}
        </div>
      )}
      {meds.map((m, i) => (
        <div key={i} className="flex justify-between items-center border rounded-xl px-3 py-2">
          <span className="text-sm"><b>{m.name}</b>{m.dose ? ' · ' + m.dose : ''}<span className="block text-[11px] text-gray-400">{m.times.map(t => bn(t)).join(', ')}</span></span>
          <button type="button" className="text-red-500 font-bold" onClick={() => setMeds(meds.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      <div className="border-t pt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input className={inp} placeholder="ওষুধের নাম" value={name} onChange={e => setName(e.target.value)} />
          <input className={inp} placeholder="ডোজ — যেমন: ১ ট্যাবলেট" value={dose} onChange={e => setDose(e.target.value)} />
        </div>
        <div><label className={lbl}>সময়সমূহ (একাধিক হলে কমা দিয়ে)</label><input className={inp} value={times} onChange={e => setTimes(e.target.value)} placeholder="08:00, 14:00, 22:00" /></div>
        <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
          onClick={() => {
            const ts = times.split(/[,\s]+/).map(x => x.trim()).filter(x => /^\d{1,2}:\d{2}$/.test(x)).map(x => x.padStart(5, '0'))
            if (name.trim() && ts.length) { setMeds([...meds, { name: name.trim(), dose: dose.trim(), times: ts }]); setName(''); setDose(''); setTimes('') }
          }}>ওষুধ যোগ করুন</button>
      </div>
      <p className="text-[11px] text-gray-400">তালিকা শুধু আপনার ফোনে থাকে। নির্দিষ্ট সময়ে অ্যালার্ম পেতে অ্যাপের অ্যালার্ম অংশে সময় বসিয়ে নিন। ডাক্তারের প্রেসক্রিপশন ছাড়া ওষুধ খাবেন না।</p>
    </div>
  )
}

/* 48 ── জরুরি যোগাযোগ কার্ড ── */
export function EmergencyCard() {
  const [list, setList] = useLS<{ name: string; rel: string; phone: string }[]>('tool-emergency', [
    { name: 'জাতীয় জরুরি সেবা', rel: 'পুলিশ/ফায়ার/অ্যাম্বুলেন্স', phone: '999' },
  ])
  const [name, setName] = useState(''); const [rel, setRel] = useState(''); const [phone, setPhone] = useState('')
  return (
    <div className={card}>
      {list.map((c, i) => (
        <div key={i} className="flex items-center gap-3 border rounded-xl p-3">
          <div className="flex-1 min-w-0">
            <p className="font-extrabold truncate">{c.name}</p>
            <p className="text-xs text-gray-400">{c.rel} · {bn(c.phone)}</p>
          </div>
          <a href={'tel:' + c.phone.replace(/\s/g, '')} className="shrink-0 text-white rounded-xl px-4 py-2.5 font-bold text-sm" style={{ background: '#059669' }}>📞 কল</a>
          <button type="button" className="text-red-500 font-bold shrink-0" onClick={() => setList(list.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      <div className="border-t pt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input className={inp} placeholder="নাম" value={name} onChange={e => setName(e.target.value)} />
          <input className={inp} placeholder="সম্পর্ক — যেমন: বাবা" value={rel} onChange={e => setRel(e.target.value)} />
        </div>
        <input className={inp} type="tel" placeholder="মোবাইল নম্বর" value={phone} onChange={e => setPhone(e.target.value)} />
        <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }}
          onClick={() => { if (name.trim() && phone.trim()) { setList([...list, { name: name.trim(), rel: rel.trim(), phone: phone.trim() }]); setName(''); setRel(''); setPhone('') } }}>যোগাযোগ যোগ করুন</button>
      </div>
      <p className="text-[11px] text-gray-400">তথ্য শুধু আপনার ফোনে থাকে। কল বাটনে চাপ দিলে ফোনের ডায়ালার খুলবে।</p>
    </div>
  )
}

/* ════════ ইসলামিক টুলস (আরও) ════════ */

/* 49 ── এই মুহূর্তের আয়াত/হাদিস ── */
export function VerseMoment() {
  const [kind, setKind] = useState<'ayat' | 'hadith'>('ayat')
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * 14))
  const ayat = AYAT[idx % AYAT.length]; const had = HADITH[idx % HADITH.length]
  function another() { setIdx(Math.floor(Math.random() * 1000)); playSound('tap') }
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['ayat', 'কুরআনের আয়াত'], ['hadith', 'হাদিস']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (kind === k ? 'text-white' : 'border')} style={kind === k ? { background: VIOLET } : undefined}>{l}</button>
        ))}
      </div>
      {kind === 'ayat' ? (
        <div className="text-center space-y-2 py-2">
          <p className="text-2xl leading-loose" dir="rtl" lang="ar">{ayat.ar}</p>
          <p className="text-[15px] text-gray-700">{ayat.bn}</p>
          <p className="text-xs font-bold" style={{ color: VIOLET }}>{ayat.ref}</p>
        </div>
      ) : (
        <div className="text-center space-y-2 py-2">
          <p className="text-[15px] leading-relaxed text-gray-700">{had.bn}</p>
          <p className="text-xs font-bold" style={{ color: VIOLET }}>{had.ref}</p>
        </div>
      )}
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={another}>আরেকটি দেখুন 🎲</button>
    </div>
  )
}

/* 50 ── পুরো মাসের নামাজের ছক ── */
export function PrayerMonth() {
  const [dist, setDist] = useState(getLoc().name)
  const nowD = new Date()
  const [ym, setYm] = useState(nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0'))
  const loc = districtLoc(dist)
  const [Y, M] = ym.split('-').map(Number)
  const daysIn = new Date(Y, M, 0).getDate()
  const todayD = todayStr()
  const rows = Array.from({ length: daysIn }, (_, i) => {
    const d = new Date(Y, M - 1, i + 1)
    const t = prayerTimes(d, loc, getAsr())
    return { d, t, isToday: d.toLocaleDateString('en-CA') === todayD }
  })
  const keys: (keyof typeof PN)[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  return (
    <div className={card + ' !p-3'}>
      <div className="grid grid-cols-2 gap-2 px-1">
        <div><label className={lbl}>জেলা</label>
          <select className={inp} value={dist} onChange={e => setDist(e.target.value)}>{DISTRICTS.map(x => <option key={x[1]} value={x[1]}>{x[1]}</option>)}</select></div>
        <div><label className={lbl}>মাস</label><input className={inp} type="month" value={ym} onChange={e => setYm(e.target.value)} /></div>
      </div>
      <p className="text-xs text-gray-500 px-1">{dist} — {new Date(Y, M - 1, 1).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })} · হিজরি মাস প্রায় {HIJRI_BN[hijri(new Date(Y, M - 1, 15)).m - 1]}</p>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-[11px] tabular-nums">
          <thead>
            <tr className="text-gray-400">
              <th className="text-left py-1.5 pr-1">তারিখ</th>
              {keys.map(k => <th key={k} className="text-center py-1.5 px-0.5">{PN[k]}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ d, t, isToday }) => (
              <tr key={d.getDate()} className={'border-t border-slate-50 ' + (isToday ? 'font-extrabold' : '')} style={isToday ? { background: '#6349EB10', color: VIOLET } : undefined}>
                <td className="py-1.5 pr-1 whitespace-nowrap">{bn(d.getDate())} {d.toLocaleDateString('bn-BD', { month: 'short' })}</td>
                {keys.map(k => <td key={k} className="text-center py-1.5 px-0.5 whitespace-nowrap">{fmtClock((t as any)[k], 6)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-gray-400 px-1">সব সময় স্থানীয়ভাবে হিসাব করা — ইন্টারনেট লাগে না। আসর হানাফি মতে (সেটিংসে বদলানো যায়)।</p>
    </div>
  )
}

/* ── রেজিস্ট্রি (আরও ৫০টি) ── */
export const EXTRA_TOOLS: MiniTool[] = [
  { key: 'compound', label: 'চক্রবৃদ্ধি সুদ', section: 'অর্থ ও হিসাব', Comp: CompoundCalc },
  { key: 'savings', label: 'সঞ্চয়ের লক্ষ্য', section: 'অর্থ ও হিসাব', Comp: SavingsGoal },
  { key: 'vat', label: 'ভ্যাট হিসাব', section: 'অর্থ ও হিসাব', Comp: VatCalc },
  { key: 'taxbd', label: 'আয়কর (আনুমানিক)', section: 'অর্থ ও হিসাব', Comp: TaxCalc },
  { key: 'salary', label: 'বেতন রূপান্তর', section: 'অর্থ ও হিসাব', Comp: SalaryConv },
  { key: 'gold', label: 'সোনার হিসাব', section: 'অর্থ ও হিসাব', Comp: GoldCalc },
  { key: 'land', label: 'জমির হিসাব', section: 'অর্থ ও হিসাব', Comp: LandCalc },
  { key: 'split', label: 'খরচ ভাগাভাগি', section: 'অর্থ ও হিসাব', Comp: SplitCalc },
  { key: 'marks', label: 'নম্বর থেকে GPA', section: 'ক্যালকুলেটর', Comp: MarksGpa },
  { key: 'attendance', label: 'উপস্থিতির হিসাব', section: 'ক্যালকুলেটর', Comp: AttendanceCalc },
  { key: 'dataunit', label: 'ডেটা ও ডাউনলোড সময়', section: 'রূপান্তর', Comp: DataConv },
  { key: 'workdays', label: 'কর্মদিবস হিসাব', section: 'সময় ও তারিখ', Comp: WorkDays },
  { key: 'tzconv', label: 'টাইমজোন রূপান্তর', section: 'সময় ও তারিখ', Comp: TzConv },
  { key: 'worldclock', label: 'বিশ্ব ঘড়ি', section: 'সময় ও তারিখ', Comp: WorldClock },
  { key: 'moon', label: 'চাঁদের কলা', section: 'সময় ও তারিখ', Comp: MoonPhase },
  { key: 'suntimes', label: 'সূর্যোদয়-সূর্যাস্ত', section: 'সময় ও তারিখ', Comp: SunTimes },
  { key: 'examcd', label: 'পরীক্ষার কাউন্টডাউন', section: 'সময় ও তারিখ', Comp: ExamCountdown },
  { key: 'water', label: 'পানির হিসাব', section: 'স্বাস্থ্য', Comp: WaterCalc },
  { key: 'calgoal', label: 'লক্ষ্য অনুযায়ী ক্যালরি', section: 'স্বাস্থ্য', Comp: CalorieGoal },
  { key: 'hrzones', label: 'হৃদস্পন্দনের জোন', section: 'স্বাস্থ্য', Comp: HrZones },
  { key: 'steps', label: 'পদক্ষেপের হিসাব', section: 'স্বাস্থ্য', Comp: StepsCalc },
  { key: 'duedate', label: 'প্রসবের সম্ভাব্য তারিখ', section: 'স্বাস্থ্য', Comp: DueDate },
  { key: 'bplog', label: 'রক্তচাপের খাতা', section: 'স্বাস্থ্য', Comp: BpLog },
  { key: 'caseconv', label: 'লেখার কেস বদল', section: 'লেখা ও টেক্সট', Comp: CaseConv },
  { key: 'reverse', label: 'লেখা উল্টানো', section: 'লেখা ও টেক্সট', Comp: ReverseText },
  { key: 'dedupe', label: 'ডুপ্লিকেট লাইন বাদ', section: 'লেখা ও টেক্সট', Comp: DedupeLines },
  { key: 'slug', label: 'স্লাগ তৈরি', section: 'লেখা ও টেক্সট', Comp: SlugGen },
  { key: 'base64', label: 'Base64 এনকোড/ডিকোড', section: 'লেখা ও টেক্সট', Comp: Base64Tool },
  { key: 'urltool', label: 'URL এনকোড/ডিকোড', section: 'লেখা ও টেক্সট', Comp: UrlTool },
  { key: 'json', label: 'JSON সাজানো', section: 'লেখা ও টেক্সট', Comp: JsonTool },
  { key: 'color', label: 'রঙ রূপান্তর', section: 'লেখা ও টেক্সট', Comp: ColorConv },
  { key: 'palette', label: 'রঙের প্যালেট', section: 'লেখা ও টেক্সট', Comp: PaletteGen },
  { key: 'uuid', label: 'UUID তৈরি', section: 'লেখা ও টেক্সট', Comp: UuidGen },
  { key: 'pin', label: 'PIN তৈরি', section: 'লেখা ও টেক্সট', Comp: PinGen },
  { key: 'teams', label: 'দল তৈরি', section: 'খেলা ও মজা', Comp: TeamMaker },
  { key: 'picker', label: 'র‍্যান্ডম বাছাই', section: 'খেলা ও মজা', Comp: RandomPicker },
  { key: 'wheel', label: 'সিদ্ধান্তের চাকা', section: 'খেলা ও মজা', Comp: DecisionWheel },
  { key: 'typing', label: 'টাইপিং গতি পরীক্ষা', section: 'খেলা ও মজা', Comp: TypingTest },
  { key: 'reaction', label: 'প্রতিক্রিয়া সময়', section: 'খেলা ও মজা', Comp: ReactionTest },
  { key: 'memory', label: 'সংখ্যা মনে রাখা', section: 'খেলা ও মজা', Comp: MemoryGame },
  { key: 'flashcards', label: 'ফ্ল্যাশকার্ড', section: 'পড়াশোনা', Comp: Flashcards },
  { key: 'planner', label: 'পড়ার রুটিন তৈরি', section: 'পড়াশোনা', Comp: StudyPlanner },
  { key: 'habits', label: 'অভ্যাস ট্র্যাকার', section: 'পড়াশোনা', Comp: HabitTracker },
  { key: 'aqi', label: 'বায়ুর মান (AQI)', section: 'দৈনন্দিন', Comp: AqiTool },
  { key: 'myip', label: 'আমার IP ও সংযোগ', section: 'দৈনন্দিন', Comp: MyIp },
  { key: 'screentime', label: 'স্ক্রিন টাইম খাতা', section: 'দৈনন্দিন', Comp: ScreenTimeLog },
  { key: 'medicine', label: 'ওষুধের তালিকা', section: 'দৈনন্দিন', Comp: MedicineList },
  { key: 'emergency', label: 'জরুরি যোগাযোগ', section: 'দৈনন্দিন', Comp: EmergencyCard },
  { key: 'verse', label: 'এই মুহূর্তের আয়াত/হাদিস', section: 'ইসলামিক টুলস', Comp: VerseMoment },
  { key: 'prayermonth', label: 'মাসের নামাজের ছক', section: 'ইসলামিক টুলস', Comp: PrayerMonth },
]
