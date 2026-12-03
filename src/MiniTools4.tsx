import { useEffect, useRef, useState } from 'react'
import { bn, inp, lbl, card, VIOLET, money, Num, Result, Big } from './MiniTools'
import type { MiniTool } from './MiniTools'
import { DISTRICTS } from './districts'
import { SURAHS } from './hafeziIndex'
import { hijri, HIJRI_BN } from './prayer'

/* আরও ৫০টি টুল (চতুর্থ ধাপ) — সবই সত্যিকারের: স্থানীয় গণনা, যাচাই করা
   স্থির তথ্য, অথবা ডিভাইস API (ক্যামেরা/মাইক/ব্যাটারি)। আগের রেজিস্ট্রি
   ধরনেই — সার্চ/পিন/সাজানো/ড্রিল-ডাউন স্বয়ংক্রিয়। */

function useLS<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const x = localStorage.getItem(key); return x ? JSON.parse(x) : init } catch { return init } })
  const set = (n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)) } catch {} }
  return [v, set] as const
}
const ta = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500 text-sm'
const btn = 'text-white rounded-xl py-2.5 px-4 font-bold text-sm'
const btnGhost = 'border rounded-xl py-2.5 px-4 font-bold text-sm bg-white'
const copy = (s: string) => { try { navigator.clipboard?.writeText(s) } catch {} }
const num2 = (x: number) => bn(x.toLocaleString('en-US', { maximumFractionDigits: 2 }))
function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3 text-sm border-b border-slate-50 py-1.5"><span className="text-gray-500">{k}</span><span className={bold ? 'font-extrabold text-slate-800' : 'font-semibold text-right'}>{v}</span></div>
}
const todayStr = () => new Date().toLocaleDateString('en-CA')

/* ════════ অর্থ ও হিসাব ════════ */

/* 1 ── মূল্যস্ফীতি হিসাব ── */
export function InflationCalc() {
  const [p, setP] = useState('10000'); const [r, setR] = useState('6'); const [y, setY] = useState('5')
  const P = Number(p), R = Number(r) / 100, Y = Number(y)
  const ok = P > 0 && Y > 0 && R >= 0
  const futureCost = ok ? P * Math.pow(1 + R, Y) : 0
  const buyingPower = ok ? P / Math.pow(1 + R, Y) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="টাকার পরিমাণ (৳)" v={p} set={setP} /><Num label="মূল্যস্ফীতি (%/বছর)" v={r} set={setR} /><Num label="বছর" v={y} set={setY} />
      </div>
      {ok && <Result><Big>{bn(Y)} বছর পর {money(P)} দিয়ে কেনা জিনিসের দাম হবে {money(futureCost)}</Big>
        <Row k="আজকের টাকার তখনকার ক্রয়ক্ষমতা" v={money(buyingPower)} bold />
        <Row k="ক্রয়ক্ষমতা কমবে" v={money(P - buyingPower)} />
        <p className="text-xs text-gray-400 pt-1">বাংলাদেশে সাম্প্রতিক বছরগুলোতে মূল্যস্ফীতি সাধারণত ৫–১০% এর মধ্যে থাকে। হার বদলে নিজে মিলিয়ে দেখুন।</p></Result>}
    </div>
  )
}

/* 2 ── মজুরি ও ওভারটাইম ── */
export function WageOt() {
  const [sal, setSal] = useState('20000'); const [days, setDays] = useState('26'); const [hrs, setHrs] = useState('8')
  const [ot, setOt] = useState('10'); const [mult, setMult] = useState('2')
  const S = Number(sal), D = Number(days), H = Number(hrs), OT = Number(ot), M = Number(mult)
  const hourly = D > 0 && H > 0 ? S / (D * H) : 0
  const otPay = hourly * OT * M
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="মাসিক বেতন (৳)" v={sal} set={setSal} /><Num label="মাসে কর্মদিবস" v={days} set={setDays} /><Num label="দিনে কর্মঘণ্টা" v={hrs} set={setHrs} />
        <Num label="ওভারটাইম ঘণ্টা" v={ot} set={setOt} /><Num label="ওটি গুণক (×)" v={mult} set={setMult} />
      </div>
      {hourly > 0 && <Result><Big>ওভারটাইম পাবেন {money(otPay)}</Big>
        <Row k="প্রতি ঘণ্টার মজুরি" v={money(hourly)} /><Row k="ওটি হার (প্রতি ঘণ্টা)" v={money(hourly * M)} />
        <Row k="মোট আয় (বেতন + ওটি)" v={money(S + otPay)} bold />
        <p className="text-xs text-gray-400 pt-1">বাংলাদেশ শ্রম আইনে ওভারটাইম সাধারণত মূল মজুরির দ্বিগুণ হারে ধরা হয় — প্রতিষ্ঠানভেদে নীতি আলাদা হতে পারে।</p></Result>}
    </div>
  )
}

/* 3 ── লাভ-ক্ষতি, মার্জিন ও মার্কআপ ── */
export function ProfitMargin() {
  const [cost, setCost] = useState(''); const [sell, setSell] = useState(''); const [want, setWant] = useState('')
  const C = Number(cost), S = Number(sell), W = Number(want)
  const diff = S - C
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ক্রয়মূল্য (৳)" v={cost} set={setCost} /><Num label="বিক্রয়মূল্য (৳)" v={sell} set={setSell} />
      </div>
      {C > 0 && S > 0 && <Result>
        <Big>{diff >= 0 ? 'লাভ' : 'ক্ষতি'} {money(Math.abs(diff))}</Big>
        <Row k="মার্জিন (বিক্রয়মূল্যের %)" v={bn((diff / S * 100).toFixed(2)) + '%'} bold />
        <Row k="মার্কআপ (ক্রয়মূল্যের %)" v={bn((diff / C * 100).toFixed(2)) + '%'} />
      </Result>}
      <div>
        <label className={lbl}>কাঙ্ক্ষিত মার্জিন (%) — ক্রয়মূল্য থেকে বিক্রয়মূল্য বের করুন</label>
        <input className={inp} type="number" value={want} onChange={e => setWant(e.target.value)} placeholder="যেমন: 25" />
      </div>
      {C > 0 && W > 0 && W < 100 && <Result><p className="text-sm">{bn(W)}% মার্জিন পেতে বিক্রয়মূল্য হতে হবে</p><Big>{money(C / (1 - W / 100))}</Big></Result>}
    </div>
  )
}

/* 4 ── নোট গণনা (ক্যাশ কাউন্টার) ── */
const NOTES = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1]
export function CashCounter() {
  const [cnt, setCnt] = useState<Record<number, string>>({})
  const total = NOTES.reduce((t, n) => t + n * (Number(cnt[n]) || 0), 0)
  const pieces = NOTES.reduce((t, n) => t + (Number(cnt[n]) || 0), 0)
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">প্রতিটি নোট কয়টি আছে লিখুন — মোট টাকা নিজে নিজে হিসাব হবে।</p>
      <div className="space-y-1.5">
        {NOTES.map(n => (
          <div key={n} className="flex items-center gap-3">
            <span className="w-20 shrink-0 font-extrabold text-sm rounded-lg py-2 text-center text-white" style={{ background: n >= 500 ? '#7c3aed' : n >= 100 ? '#059669' : '#64748b' }}>৳{bn(n)}</span>
            <span className="text-gray-400 text-sm">×</span>
            <input className={inp} type="number" min="0" value={cnt[n] || ''} onChange={e => setCnt({ ...cnt, [n]: e.target.value })} placeholder="০" />
            <span className="w-24 shrink-0 text-right font-bold text-sm">{money(n * (Number(cnt[n]) || 0))}</span>
          </div>
        ))}
      </div>
      <Result><Big>মোট {money(total)}</Big><p className="text-sm text-gray-600">সর্বমোট {bn(pieces)}টি নোট/কয়েন</p></Result>
      <button className={btnGhost} onClick={() => setCnt({})}>সব মুছুন</button>
    </div>
  )
}

/* 5 ── অংশীদারি মুনাফা ভাগ ── */
export function Partnership() {
  const [rows, setRows] = useState([{ name: 'অংশীদার ১', cap: '', mon: '12' }, { name: 'অংশীদার ২', cap: '', mon: '12' }])
  const [profit, setProfit] = useState('')
  const P = Number(profit)
  const weights = rows.map(r => (Number(r.cap) || 0) * (Number(r.mon) || 0))
  const wSum = weights.reduce((a, b) => a + b, 0)
  const upd = (i: number, k: string, v: string) => setRows(rows.map((r, j) => j === i ? { ...r, [k]: v } : r))
  return (
    <div className={card}>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_0.7fr] gap-2">
          <div><label className={lbl}>নাম</label><input className={inp} value={r.name} onChange={e => upd(i, 'name', e.target.value)} /></div>
          <Num label="পুঁজি (৳)" v={r.cap} set={(v: string) => upd(i, 'cap', v)} />
          <Num label="সময় (মাস)" v={r.mon} set={(v: string) => upd(i, 'mon', v)} />
        </div>
      ))}
      <div className="flex gap-2">
        {rows.length < 5 && <button className={btnGhost} onClick={() => setRows([...rows, { name: 'অংশীদার ' + (rows.length + 1), cap: '', mon: '12' }])}>+ অংশীদার যোগ</button>}
        {rows.length > 2 && <button className={btnGhost} onClick={() => setRows(rows.slice(0, -1))}>− কমান</button>}
      </div>
      <Num label="মোট মুনাফা (৳)" v={profit} set={setProfit} />
      {P > 0 && wSum > 0 && <Result><Big>মুনাফার ভাগ</Big>
        {rows.map((r, i) => <Row key={i} k={r.name + ' (' + bn((weights[i] / wSum * 100).toFixed(1)) + '%)'} v={money(P * weights[i] / wSum)} bold />)}
        <p className="text-xs text-gray-400 pt-1">পুঁজি × সময়ের অনুপাতে ভাগ করা হয়েছে — অংশীদারি ব্যবসার প্রচলিত নিয়ম।</p></Result>}
    </div>
  )
}

/* 6 ── দুই ঋণের তুলনা ── */
function emiOf(P: number, annual: number, years: number) {
  const r = annual / 1200, n = Math.round(years * 12)
  if (P <= 0 || n <= 0) return { emi: 0, total: 0, interest: 0 }
  const emi = r > 0 ? P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : P / n
  return { emi, total: emi * n, interest: emi * n - P }
}
export function LoanCompare() {
  const [a, setA] = useState({ p: '500000', r: '9', y: '5' }); const [b, setB] = useState({ p: '500000', r: '12', y: '3' })
  const A = emiOf(Number(a.p), Number(a.r), Number(a.y)); const B = emiOf(Number(b.p), Number(b.r), Number(b.y))
  const col = (t: string, s: any, set: any, res: any, win: boolean) => (
    <div className="flex-1 min-w-[150px] space-y-2 rounded-2xl border p-3" style={win ? { borderColor: VIOLET, background: '#6349EB08' } : undefined}>
      <p className="font-extrabold text-sm">{t} {win && <span className="text-[10px] text-white px-2 py-0.5 rounded-full" style={{ background: VIOLET }}>সাশ্রয়ী</span>}</p>
      <Num label="ঋণের পরিমাণ (৳)" v={s.p} set={(v: string) => set({ ...s, p: v })} />
      <Num label="সুদ হার (%/বছর)" v={s.r} set={(v: string) => set({ ...s, r: v })} />
      <Num label="মেয়াদ (বছর)" v={s.y} set={(v: string) => set({ ...s, y: v })} />
      {res.emi > 0 && <div><Row k="মাসিক কিস্তি" v={money(res.emi)} bold /><Row k="মোট সুদ" v={money(res.interest)} /><Row k="মোট পরিশোধ" v={money(res.total)} /></div>}
    </div>
  )
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-3">{col('ঋণ ক', a, setA, A, A.total > 0 && A.total <= B.total)}{col('ঋণ খ', b, setB, B, B.total > 0 && B.total < A.total)}</div>
      {A.total > 0 && B.total > 0 && <Result><Big>পার্থক্য {money(Math.abs(A.total - B.total))}</Big><p className="text-sm text-gray-600">সাশ্রয়ী ঋণটি নিলে মোট এই পরিমাণ কম দিতে হবে।</p></Result>}
    </div>
  )
}

/* 49 ── সাধারণ রসিদ তৈরি ── */
export function ReceiptMaker() {
  const [shop, setShop] = useState('')
  const [items, setItems] = useState([{ name: '', qty: '1', price: '' }])
  const [disc, setDisc] = useState('')
  const sub = items.reduce((t, i) => t + (Number(i.qty) || 0) * (Number(i.price) || 0), 0)
  const dAmt = sub * (Number(disc) || 0) / 100
  const total = sub - dAmt
  const upd = (i: number, k: string, v: string) => setItems(items.map((r, j) => j === i ? { ...r, [k]: v } : r))
  const text = () => {
    const lines = [shop || 'রসিদ', 'তারিখ: ' + new Date().toLocaleDateString('bn-BD'), '—'.repeat(24)]
    items.filter(i => i.name).forEach(i => lines.push(`${i.name} × ${i.qty} = ${money((Number(i.qty) || 0) * (Number(i.price) || 0))}`))
    lines.push('—'.repeat(24), 'মোট: ' + money(sub))
    if (dAmt > 0) lines.push('ছাড়: −' + money(dAmt))
    lines.push('সর্বমোট: ' + money(total), 'ধন্যবাদ!')
    return lines.join('\n')
  }
  return (
    <div className={card}>
      <div><label className={lbl}>দোকান/প্রতিষ্ঠানের নাম</label><input className={inp} value={shop} onChange={e => setShop(e.target.value)} placeholder="যেমন: রহিম স্টোর" /></div>
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-[1.4fr_0.6fr_1fr] gap-2">
          <div><label className={lbl}>পণ্য</label><input className={inp} value={it.name} onChange={e => upd(i, 'name', e.target.value)} placeholder="পণ্যের নাম" /></div>
          <Num label="পরিমাণ" v={it.qty} set={(v: string) => upd(i, 'qty', v)} />
          <Num label="দাম (৳)" v={it.price} set={(v: string) => upd(i, 'price', v)} />
        </div>
      ))}
      <div className="flex gap-2 items-end">
        <button className={btnGhost} onClick={() => setItems([...items, { name: '', qty: '1', price: '' }])}>+ আইটেম</button>
        <div className="flex-1"><Num label="ছাড় (%)" v={disc} set={setDisc} /></div>
      </div>
      {sub > 0 && <>
        <div className="rounded-2xl border-2 border-dashed border-slate-300 p-4 font-mono text-sm whitespace-pre-wrap bg-amber-50/50">{text()}</div>
        <div className="flex gap-2">
          <button className={btn} style={{ background: VIOLET }} onClick={() => copy(text())}>লেখা কপি করুন</button>
          <button className={btnGhost} onClick={() => window.print()}>প্রিন্ট</button>
        </div>
      </>}
    </div>
  )
}

/* 50 ── ছাড়ের দাম থেকে আসল দাম ── */
export function ReverseDiscount() {
  const [price, setPrice] = useState(''); const [off, setOff] = useState('')
  const P = Number(price), O = Number(off)
  const ok = P > 0 && O > 0 && O < 100
  const orig = ok ? P / (1 - O / 100) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ছাড়ের পরের দাম (৳)" v={price} set={setPrice} /><Num label="ছাড়ের হার (%)" v={off} set={setOff} />
      </div>
      {ok && <Result><Big>আসল দাম ছিল {money(orig)}</Big><Row k="ছাড়ে বেঁচেছে" v={money(orig - P)} bold /><Row k="এখনকার দাম" v={money(P)} /></Result>}
    </div>
  )
}

/* ════════ গণিত (ক্যালকুলেটর) ════════ */

/* 7 ── লসাগু ও গসাগু ── */
const gcd2 = (a: number, b: number): number => b === 0 ? a : gcd2(b, a % b)
export function LcmHcf() {
  const [s, setS] = useState('12, 18, 24')
  const nums = s.split(/[,\s]+/).map(Number).filter(x => x > 0 && Number.isInteger(x)).slice(0, 6)
  const g = nums.length ? nums.reduce(gcd2) : 0
  const l = nums.length ? nums.reduce((a, b) => a / gcd2(a, b) * b, 1) : 0
  return (
    <div className={card}>
      <div><label className={lbl}>সংখ্যাগুলো (কমা দিয়ে, সর্বোচ্চ ৬টি)</label><input className={inp} value={s} onChange={e => setS(e.target.value)} /></div>
      {nums.length >= 2 && <Result><Big>গসাগু {bn(g)} · লসাগু {bn(l)}</Big>
        <p className="text-sm text-gray-600">সংখ্যাসমূহ: {nums.map(bn).join(', ')}</p></Result>}
    </div>
  )
}

/* 8 ── মৌলিক সংখ্যা ── */
function isPrime(n: number) { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }
export function PrimeTools() {
  const [n, setN] = useState(''); const [from, setFrom] = useState('1'); const [to, setTo] = useState('100')
  const N = Number(n)
  let factor = 0
  if (N >= 2 && !isPrime(N)) for (let i = 2; i * i <= N; i++) if (N % i === 0) { factor = i; break }
  const F = Number(from), T = Number(to)
  const list = (T - F <= 5000 && F >= 0) ? Array.from({ length: Math.max(0, T - F + 1) }, (_, i) => F + i).filter(isPrime) : []
  return (
    <div className={card}>
      <Num label="একটি সংখ্যা পরীক্ষা করুন" v={n} set={setN} />
      {N >= 2 && <Result><Big>{bn(N)} {isPrime(N) ? 'মৌলিক সংখ্যা ✓' : 'যৌগিক সংখ্যা'}</Big>
        {!isPrime(N) && factor > 0 && <p className="text-sm text-gray-600">{bn(N)} = {bn(factor)} × {bn(N / factor)}</p>}</Result>}
      <div className="grid grid-cols-2 gap-2"><Num label="থেকে" v={from} set={setFrom} /><Num label="পর্যন্ত" v={to} set={setTo} /></div>
      {list.length > 0 && <div><p className="text-sm font-bold mb-1">{bn(F)}–{bn(T)} এর মধ্যে {bn(list.length)}টি মৌলিক সংখ্যা:</p>
        <p className="text-sm text-gray-700 leading-relaxed">{list.map(bn).join(', ')}</p></div>}
    </div>
  )
}

/* 9 ── ফ্যাক্টোরিয়াল / nPr / nCr ── */
export function FactPerm() {
  const [n, setN] = useState('10'); const [r, setR] = useState('3')
  const N = Math.floor(Number(n)), R = Math.floor(Number(r))
  const fact = (x: number) => { let f = 1; for (let i = 2; i <= x; i++) f *= i; return f }
  const ok = N >= 0 && N <= 170 && R >= 0 && R <= N
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="n (মোট)" v={n} set={setN} /><Num label="r (বাছাই)" v={r} set={setR} /></div>
      {ok && <Result><Big>{bn(N)}! = {bn(fact(N).toLocaleString('en-US'))}</Big>
        <Row k={'বিন্যাস nPr (' + bn(N) + 'P' + bn(R) + ')'} v={bn((fact(N) / fact(N - R)).toLocaleString('en-US'))} bold />
        <Row k={'সমাবেশ nCr (' + bn(N) + 'C' + bn(R) + ')'} v={bn((fact(N) / (fact(R) * fact(N - R))).toLocaleString('en-US'))} bold /></Result>}
      {N > 170 && <p className="text-sm text-red-500">n সর্বোচ্চ ১৭০ পর্যন্ত দেওয়া যাবে।</p>}
    </div>
  )
}

/* 10 ── সংখ্যার ভিত্তি রূপান্তর ── */
export function BaseConv() {
  const [v, setV] = useState('255'); const [base, setBase] = useState(10)
  const parsed = parseInt(v.trim(), base)
  const valid = v.trim() !== '' && !isNaN(parsed) && parsed >= 0
  return (
    <div className={card}>
      <div><label className={lbl}>সংখ্যাটি কোন ভিত্তিতে লেখা?</label>
        <div className="flex gap-2">{([2, 8, 10, 16] as const).map(b => (
          <button key={b} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (base === b ? 'text-white' : 'border bg-white')} style={base === b ? { background: VIOLET } : undefined} onClick={() => setBase(b)}>{b === 2 ? 'বাইনারি (২)' : b === 8 ? 'অক্টাল (৮)' : b === 10 ? 'দশমিক (১০)' : 'হেক্স (১৬)'}</button>
        ))}</div></div>
      <div><label className={lbl}>সংখ্যা</label><input className={inp} value={v} onChange={e => setV(e.target.value)} /></div>
      {valid ? <Result><Row k="দশমিক (১০)" v={bn(parsed)} bold /><Row k="বাইনারি (২)" v={parsed.toString(2)} /><Row k="অক্টাল (৮)" v={parsed.toString(8)} /><Row k="হেক্সাডেসিমাল (১৬)" v={parsed.toString(16).toUpperCase()} /></Result>
        : <p className="text-sm text-red-500">এই ভিত্তির জন্য সঠিক সংখ্যা লিখুন।</p>}
    </div>
  )
}

/* 11 ── ত্রিভুজ হিসাব ── */
export function TriangleCalc() {
  const [a, setA] = useState('3'); const [b, setB] = useState('4'); const [c, setC] = useState('5')
  const A = Number(a), B = Number(b), C = Number(c)
  const valid = A > 0 && B > 0 && C > 0 && A + B > C && A + C > B && B + C > A
  const s = (A + B + C) / 2
  const area = valid ? Math.sqrt(s * (s - A) * (s - B) * (s - C)) : 0
  const ang = (x: number, y: number, z: number) => Math.acos(Math.min(1, Math.max(-1, (y * y + z * z - x * x) / (2 * y * z)))) * 180 / Math.PI
  const right = valid && [A, B, C].some((x, i, arr) => Math.abs(x * x - (arr[(i + 1) % 3] ** 2 + arr[(i + 2) % 3] ** 2)) < 0.01)
  const kind = !valid ? '' : A === B && B === C ? 'সমবাহু' : A === B || B === C || A === C ? 'সমদ্বিবাহু' : 'বিষমবাহু'
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="বাহু ক" v={a} set={setA} /><Num label="বাহু খ" v={b} set={setB} /><Num label="বাহু গ" v={c} set={setC} /></div>
      {valid ? <Result><Big>ক্ষেত্রফল {num2(area)} বর্গ একক</Big>
        <Row k="পরিসীমা" v={num2(A + B + C)} /><Row k="ধরন" v={kind + (right ? ' · সমকোণী' : '')} bold />
        <Row k="কোণসমূহ" v={num2(ang(A, B, C)) + '°, ' + num2(ang(B, A, C)) + '°, ' + num2(ang(C, A, B)) + '°'} /></Result>
        : <p className="text-sm text-red-500">এই তিন বাহু দিয়ে ত্রিভুজ হয় না (যেকোনো দুই বাহুর যোগফল তৃতীয়টির চেয়ে বড় হতে হয়)।</p>}
    </div>
  )
}

/* 12 ── জ্যামিতি হিসাব ── */
export function GeometryCalc() {
  const [shape, setShape] = useState('circle')
  const [x, setX] = useState('5'); const [y, setY] = useState('3')
  const X = Number(x), Y = Number(y)
  let rows: [string, string][] = []
  if (shape === 'circle' && X > 0) rows = [['ক্ষেত্রফল', num2(Math.PI * X * X)], ['পরিধি', num2(2 * Math.PI * X)]]
  if (shape === 'rect' && X > 0 && Y > 0) rows = [['ক্ষেত্রফল', num2(X * Y)], ['পরিসীমা', num2(2 * (X + Y))], ['কর্ণ', num2(Math.hypot(X, Y))]]
  if (shape === 'square' && X > 0) rows = [['ক্ষেত্রফল', num2(X * X)], ['পরিসীমা', num2(4 * X)], ['কর্ণ', num2(X * Math.SQRT2)]]
  if (shape === 'cube' && X > 0) rows = [['আয়তন', num2(X ** 3)], ['পৃষ্ঠের ক্ষেত্রফল', num2(6 * X * X)]]
  if (shape === 'sphere' && X > 0) rows = [['আয়তন', num2(4 / 3 * Math.PI * X ** 3)], ['পৃষ্ঠের ক্ষেত্রফল', num2(4 * Math.PI * X * X)]]
  const shapes: [string, string, string, string][] = [
    ['circle', 'বৃত্ত', 'ব্যাসার্ধ', ''], ['rect', 'আয়তক্ষেত্র', 'দৈর্ঘ্য', 'প্রস্থ'], ['square', 'বর্গ', 'বাহু', ''],
    ['cube', 'ঘনক', 'বাহু', ''], ['sphere', 'গোলক', 'ব্যাসার্ধ', ''],
  ]
  const cur = shapes.find(s => s[0] === shape)!
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-2">{shapes.map(([k, l]) => (
        <button key={k} className={'px-3 py-2 rounded-xl text-sm font-bold ' + (shape === k ? 'text-white' : 'border bg-white')} style={shape === k ? { background: VIOLET } : undefined} onClick={() => setShape(k)}>{l}</button>
      ))}</div>
      <div className="grid grid-cols-2 gap-2">
        <Num label={cur[2]} v={x} set={setX} />
        {cur[3] && <Num label={cur[3]} v={y} set={setY} />}
      </div>
      {rows.length > 0 && <Result>{rows.map(([k, v]) => <Row key={k} k={k} v={v} bold />)}</Result>}
    </div>
  )
}

/* 13 ── দ্বিঘাত সমীকরণ ── */
export function Quadratic() {
  const [a, setA] = useState('1'); const [b, setB] = useState('-5'); const [c, setC] = useState('6')
  const A = Number(a), B = Number(b), C = Number(c)
  const D = B * B - 4 * A * C
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">ax² + bx + c = 0 আকারের সমীকরণের সমাধান:</p>
      <div className="grid grid-cols-3 gap-2"><Num label="a" v={a} set={setA} /><Num label="b" v={b} set={setB} /><Num label="c" v={c} set={setC} /></div>
      {A !== 0 && <Result><Row k="নিরূপক (b²−4ac)" v={num2(D)} />
        {D > 0 && <><Big>x₁ = {num2((-B + Math.sqrt(D)) / (2 * A))}</Big><Big>x₂ = {num2((-B - Math.sqrt(D)) / (2 * A))}</Big></>}
        {D === 0 && <Big>x = {num2(-B / (2 * A))} (দ্বিমূল)</Big>}
        {D < 0 && <p className="text-sm font-semibold">বাস্তব মূল নেই — জটিল মূল: {num2(-B / (2 * A))} ± {num2(Math.sqrt(-D) / (2 * A))}i</p>}
        <Row k="শীর্ষবিন্দু (x)" v={num2(-B / (2 * A))} /></Result>}
      {A === 0 && <p className="text-sm text-red-500">a শূন্য হলে এটি দ্বিঘাত সমীকরণ নয়।</p>}
    </div>
  )
}

/* 14 ── সমান্তর ধারার যোগফল ── */
export function ApSeries() {
  const [a, setA] = useState('2'); const [d, setD] = useState('3'); const [n, setN] = useState('10')
  const A = Number(a), D = Number(d), N = Math.floor(Number(n))
  const ok = N > 0 && N <= 1000
  const nth = A + (N - 1) * D
  const sum = N / 2 * (2 * A + (N - 1) * D)
  const terms = ok ? Array.from({ length: Math.min(N, 12) }, (_, i) => A + i * D) : []
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="প্রথম পদ (a)" v={a} set={setA} /><Num label="সাধারণ অন্তর (d)" v={d} set={setD} /><Num label="পদ সংখ্যা (n)" v={n} set={setN} /></div>
      {ok && <Result><Big>যোগফল = {num2(sum)}</Big><Row k={bn(N) + 'তম পদ'} v={num2(nth)} bold />
        <p className="text-sm text-gray-600 pt-1">ধারা: {terms.map(t => num2(t)).join(', ')}{N > 12 ? ', …' : ''}</p></Result>}
    </div>
  )
}

/* ════════ স্বাস্থ্য ════════ */

/* 15 ── দৌড়ের পেস হিসাব ── */
export function PaceCalc() {
  const [km, setKm] = useState('5'); const [h, setH] = useState('0'); const [m, setM] = useState('30'); const [s, setS] = useState('0')
  const KM = Number(km), totalSec = Number(h) * 3600 + Number(m) * 60 + Number(s)
  const ok = KM > 0 && totalSec > 0
  const paceSec = ok ? totalSec / KM : 0
  const paceStr = (sec: number) => bn(Math.floor(sec / 60)) + ':' + bn(String(Math.floor(sec % 60)).padStart(2, '0'))
  const splits = ok ? Array.from({ length: Math.min(Math.floor(KM), 10) }, (_, i) => i + 1) : []
  return (
    <div className={card}>
      <div className="grid grid-cols-4 gap-2">
        <Num label="দূরত্ব (কিমি)" v={km} set={setKm} /><Num label="ঘণ্টা" v={h} set={setH} /><Num label="মিনিট" v={m} set={setM} /><Num label="সেকেন্ড" v={s} set={setS} />
      </div>
      {ok && <Result><Big>পেস: প্রতি কিমি {paceStr(paceSec)} মিনিট</Big>
        <Row k="গতি" v={num2(KM / (totalSec / 3600)) + ' কিমি/ঘণ্টা'} bold />
        <Row k="ম্যারাথন (৪২.২ কিমি) আনুমানিক" v={paceStr(paceSec * 42.195 / 60 * 60 / 60) === '' ? '' : bn(Math.floor(paceSec * 42.195 / 3600)) + ' ঘণ্টা ' + bn(Math.round(paceSec * 42.195 / 60 % 60)) + ' মিনিট'} />
      </Result>}
      {splits.length > 1 && <div><p className="text-sm font-bold mb-1">কিমি অনুযায়ী সময় (স্প্লিট)</p>
        {splits.map(k => <Row key={k} k={bn(k) + ' কিমি'} v={paceStr(paceSec * k) + ' মিনিট'} />)}</div>}
    </div>
  )
}

/* 16 ── ক্যালরি পোড়ার হিসাব ── */
const METS: [string, number][] = [
  ['হাঁটা (মাঝারি)', 3.5], ['দ্রুত হাঁটা', 4.3], ['দৌড়', 9.8], ['সাইকেল চালানো', 7.5], ['সাঁতার', 8.0],
  ['ফুটবল', 7.0], ['ক্রিকেট', 6.0], ['ব্যাডমিন্টন', 5.5], ['সিঁড়ি ওঠা', 8.8], ['ঘরের কাজ', 3.3], ['বাগান করা', 4.0], ['যোগব্যায়াম', 2.5],
]
export function CalorieBurn() {
  const [act, setAct] = useState(2); const [w, setW] = useState('65'); const [min, setMin] = useState('30')
  const W = Number(w), MIN = Number(min)
  const kcal = METS[act][1] * W * (MIN / 60)
  return (
    <div className={card}>
      <div><label className={lbl}>কাজ/খেলা</label>
        <select className={inp} value={act} onChange={e => setAct(Number(e.target.value))}>
          {METS.map(([l], i) => <option key={l} value={i}>{l}</option>)}
        </select></div>
      <div className="grid grid-cols-2 gap-2"><Num label="আপনার ওজন (কেজি)" v={w} set={setW} /><Num label="সময় (মিনিট)" v={min} set={setMin} /></div>
      {W > 0 && MIN > 0 && <Result><Big>পুড়বে প্রায় {bn(Math.round(kcal))} কিলোক্যালরি</Big>
        <p className="text-xs text-gray-400">MET-ভিত্তিক আন্তর্জাতিক আনুমানিক হিসাব — ব্যক্তিভেদে কম-বেশি হতে পারে।</p></Result>}
    </div>
  )
}

/* 17 ── ওজনের ডায়েরি ── */
export function WeightDiary() {
  const [log, setLog] = useLS<{ d: string; w: number }[]>('weight-diary-v1', [])
  const [w, setW] = useState('')
  const add = () => {
    const W = Number(w); if (!(W > 20 && W < 400)) return
    const t = todayStr()
    setLog([...log.filter(x => x.d !== t), { d: t, w: W }].sort((a, b) => a.d.localeCompare(b.d)))
    setW('')
  }
  const last = log.slice(-10)
  const max = Math.max(...last.map(x => x.w), 1), min = Math.min(...last.map(x => x.w), max)
  return (
    <div className={card}>
      <div className="flex gap-2 items-end">
        <div className="flex-1"><Num label="আজকের ওজন (কেজি)" v={w} set={setW} /></div>
        <button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ করুন</button>
      </div>
      {log.length > 0 && <>
        <Result><Row k="সর্বশেষ ওজন" v={bn(log[log.length - 1].w) + ' কেজি'} bold />
          <Row k="প্রথম রেকর্ড থেকে পরিবর্তন" v={(log[log.length - 1].w - log[0].w > 0 ? '+' : '') + bn((log[log.length - 1].w - log[0].w).toFixed(1)) + ' কেজি'} />
          <Row k="মোট রেকর্ড" v={bn(log.length) + ' দিন'} /></Result>
        <div className="flex items-end gap-1.5" style={{ height: 90 }}>
          {last.map(x => (
            <div key={x.d} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold">{bn(x.w)}</span>
              <div className="w-full rounded-t-lg" style={{ height: (28 + (x.w - min) / Math.max(1, max - min) * 52) + 'px', background: 'linear-gradient(to top,#6349EB,#AF50FF)' }} />
              <span className="text-[9px] text-gray-400">{x.d.slice(5)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1 max-h-36 overflow-auto">
          {[...log].reverse().slice(0, 8).map(x => (
            <div key={x.d} className="flex justify-between text-sm border-b border-slate-50 py-1">
              <span>{new Date(x.d + 'T00:00').toLocaleDateString('bn-BD')}</span><b>{bn(x.w)} কেজি</b>
              <button className="text-red-400 text-xs font-bold" onClick={() => setLog(log.filter(y => y.d !== x.d))}>মুছুন</button>
            </div>
          ))}
        </div>
      </>}
      {log.length === 0 && <p className="text-sm text-gray-400">এখনো কোনো রেকর্ড নেই — আজকের ওজন যোগ করে শুরু করুন। তথ্য শুধু এই ফোনেই থাকে।</p>}
    </div>
  )
}

/* 18 ── ধূমপান ছাড়ার হিসাব ── */
export function QuitSmoke() {
  const [quit, setQuit] = useLS('quit-smoke-v1', '')
  const [perDay, setPerDay] = useLS('quit-smoke-n', '10')
  const [price, setPrice] = useLS('quit-smoke-p', '15')
  const days = quit ? Math.max(0, Math.floor((Date.now() - new Date(quit + 'T00:00').getTime()) / 86400000)) : 0
  const avoided = days * (Number(perDay) || 0)
  const saved = avoided * (Number(price) || 0)
  return (
    <div className={card}>
      <div><label className={lbl}>যেদিন থেকে ছেড়েছেন</label>
        <input className={inp} type="date" value={quit} onChange={e => setQuit(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-2">
        <Num label="আগে দিনে কয়টি খেতেন" v={perDay} set={setPerDay} /><Num label="প্রতি শলাকার দাম (৳)" v={price} set={setPrice} />
      </div>
      {quit && days >= 0 && <Result><Big>{bn(days)} দিন ধরে ধূমপানমুক্ত! 🎉</Big>
        <Row k="খাওয়া হয়নি" v={bn(avoided) + 'টি সিগারেট'} bold />
        <Row k="বেঁচেছে" v={money(saved)} bold />
        <Row k="আনুমানিক আয়ু ফিরে পেয়েছেন" v={bn(Math.round(avoided * 11 / 60)) + ' ঘণ্টা'} />
        <p className="text-xs text-gray-400 pt-1">প্রতি সিগারেটে গড়ে ১১ মিনিট আয়ু কমে — আন্তর্জাতিক গবেষণার প্রচলিত হিসাব। চালিয়ে যান!</p></Result>}
    </div>
  )
}

/* 19 ── চোখের ব্যায়াম (20-20-20) ── */
export function EyeExercise() {
  const [mode, setMode] = useState<'idle' | 'work' | 'rest'>('idle')
  const [left, setLeft] = useState(20 * 60)
  const [cycles, setCycles] = useState(0)
  const ref = useRef<number | null>(null)
  useEffect(() => () => { if (ref.current) clearInterval(ref.current) }, [])
  const stop = () => { if (ref.current) clearInterval(ref.current); ref.current = null; setMode('idle') }
  const startPhase = (m: 'work' | 'rest') => {
    if (ref.current) clearInterval(ref.current)
    setMode(m); setLeft(m === 'work' ? 20 * 60 : 20)
    ref.current = window.setInterval(() => {
      setLeft(prev => {
        if (prev <= 1) {
          if (m === 'work') { startPhase('rest') } else { setCycles(c => c + 1); startPhase('work') }
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }
  const mm = bn(Math.floor(left / 60)), ss = bn(String(left % 60).padStart(2, '0'))
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="text-sm text-gray-500">নিয়ম: প্রতি ২০ মিনিট স্ক্রিনের পর ২০ সেকেন্ড অন্তত ২০ ফুট দূরে তাকান। কোনো শব্দ বাজবে না — শুধু পর্দায় দেখা যাবে।</p>
      <div className="rounded-3xl py-8" style={{ background: mode === 'rest' ? 'linear-gradient(150deg,#059669,#0d9488)' : 'linear-gradient(150deg,#6349EB,#AF50FF)' }}>
        <p className="text-white/85 text-sm font-bold">{mode === 'rest' ? '👀 দূরে তাকান — চোখকে বিশ্রাম দিন' : mode === 'work' ? '💻 কাজের সময়' : 'প্রস্তুত?'}</p>
        <p className="text-white text-5xl font-extrabold tabular-nums mt-1">{mm}:{ss}</p>
        {cycles > 0 && <p className="text-white/85 text-xs mt-1">সম্পূর্ণ চক্র: {bn(cycles)}টি</p>}
      </div>
      {mode === 'idle'
        ? <button className={btn} style={{ background: VIOLET }} onClick={() => startPhase('work')}>শুরু করুন (২০ মিনিট কাজ → ২০ সেকেন্ড বিরতি)</button>
        : <button className={btnGhost} onClick={stop}>থামান</button>}
    </div>
  )
}

/* ════════ লেখা ও অফিস ════════ */

/* 20 ── তালিকা রূপান্তর ── */
export function ListConvert() {
  const [s, setS] = useState(''); const [done, setDone] = useState('')
  const items = s.split(/[\n,]+/).map(x => x.trim()).filter(Boolean)
  return (
    <div className={card}>
      <div><label className={lbl}>তালিকা লিখুন (কমা বা নতুন লাইন দিয়ে)</label>
        <textarea className={ta} rows={5} value={s} onChange={e => setS(e.target.value)} placeholder={'আম, কলা, লিচু\nঅথবা প্রতি লাইনে একটি'} /></div>
      <p className="text-sm text-gray-500">মোট আইটেম: <b>{bn(items.length)}</b> · অনন্য: <b>{bn(new Set(items).size)}</b></p>
      <div className="flex flex-wrap gap-2">
        <button className={btn} style={{ background: VIOLET }} onClick={() => setDone(items.join('\n'))}>প্রতি লাইনে সাজান</button>
        <button className={btn} style={{ background: VIOLET }} onClick={() => setDone(items.join(', '))}>কমা দিয়ে সাজান</button>
        <button className={btnGhost} onClick={() => setDone([...new Set(items)].join('\n'))}>ডুপ্লিকেট বাদ দিয়ে</button>
        <button className={btnGhost} onClick={() => setDone([...items].sort((a, b) => a.localeCompare(b, 'bn')).join('\n'))}>বর্ণানুক্রমে</button>
      </div>
      {done && <><textarea className={ta} rows={5} readOnly value={done} /><button className={btnGhost} onClick={() => copy(done)}>কপি করুন</button></>}
    </div>
  )
}

/* 21 ── অনন্য শব্দের তালিকা ── */
export function UniqueWords() {
  const [s, setS] = useState('')
  const words = s.toLowerCase().split(/[\s,।;:"'()\-–—]+/).filter(Boolean)
  const freq = new Map<string, number>()
  words.forEach(w => freq.set(w, (freq.get(w) || 0) + 1))
  const uniq = [...freq.entries()].sort((a, b) => b[1] - a[1])
  return (
    <div className={card}>
      <div><label className={lbl}>লেখা বসান</label><textarea className={ta} rows={5} value={s} onChange={e => setS(e.target.value)} /></div>
      {words.length > 0 && <>
        <Result><Row k="মোট শব্দ" v={bn(words.length)} /><Row k="অনন্য শব্দ" v={bn(uniq.length)} bold /></Result>
        <div className="flex flex-wrap gap-1.5 max-h-52 overflow-auto">
          {uniq.slice(0, 120).map(([w, c]) => <span key={w} className="text-xs bg-violet-50 border border-violet-100 rounded-full px-2.5 py-1 font-semibold">{w} · {bn(c)}</span>)}
        </div>
      </>}
    </div>
  )
}

/* 22 ── ইমোজি লাইব্রেরি ── */
const EMOJIS = '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😴 😢 😭 😱 👍 👎 👏 🙏 🤲 ❤️ 💔 💯 🔥 ⭐ 🌙 ☀️ 🌧️ ⚡ 🌸 🌹 🍎 🍌 🍇 🍔 🍕 ⚽ 🏏 🚗 ✈️ 🏠 📚 ✏️ 💡 🎉 🎁 🏆 🥇 😷 🤒 💊 🕌 🕋 📖 🧕 👳'.split(' ')
export function EmojiLib() {
  const [msg, setMsg] = useState('')
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">যেকোনো ইমোজিতে চাপ দিলেই কপি হয়ে যাবে — তারপর যেখানে খুশি বসান।</p>
      <div className="grid grid-cols-7 gap-1.5">
        {EMOJIS.map(e => <button key={e} className="text-2xl py-2 rounded-xl hover:bg-violet-50 border border-transparent hover:border-violet-100" onClick={() => { copy(e); setMsg(e + ' কপি হয়েছে ✓') }}>{e}</button>)}
      </div>
      {msg && <p className="text-sm font-bold text-center" style={{ color: VIOLET }}>{msg}</p>}
    </div>
  )
}

/* 23 ── প্রতীক লাইব্রেরি ── */
const SYMBOLS = '★ ☆ ♥ ♡ © ® ™ → ← ↑ ↓ ↔ ⇒ • … — ✓ ✔ ✗ ✘ ⚠ ☪ ☮ ♻ ⚖ § ¶ † ‡ ° ℃ ℉ ৳ $ € £ ¥ ₹ ± × ÷ = ≠ ≈ < > ≤ ≥ ∞ √ π Σ Δ Ω α β θ λ μ'.split(' ')
export function SymbolLib() {
  const [msg, setMsg] = useState('')
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">প্রতীকে চাপ দিলে কপি হবে।</p>
      <div className="grid grid-cols-7 gap-1.5">
        {SYMBOLS.map(e => <button key={e} className="text-xl py-2 rounded-xl hover:bg-violet-50 border border-transparent hover:border-violet-100 font-bold" onClick={() => { copy(e); setMsg(e + ' কপি হয়েছে ✓') }}>{e}</button>)}
      </div>
      {msg && <p className="text-sm font-bold text-center" style={{ color: VIOLET }}>{msg}</p>}
    </div>
  )
}

/* 24 ── বায়োডাটা তৈরি ── */
export function BiodataMaker() {
  const F: [string, string][] = [['name', 'নাম'], ['father', 'পিতার নাম'], ['mother', 'মাতার নাম'], ['dob', 'জন্ম তারিখ'], ['addr', 'স্থায়ী ঠিকানা'], ['edu', 'শিক্ষাগত যোগ্যতা'], ['job', 'পেশা'], ['phone', 'মোবাইল'], ['email', 'ইমেইল'], ['blood', 'রক্তের গ্রুপ'], ['religion', 'ধর্ম'], ['nation', 'জাতীয়তা']]
  const [v, setV] = useState<Record<string, string>>({})
  const lines = F.filter(([k]) => v[k]).map(([k, l]) => l + ': ' + v[k])
  const text = 'বায়োডাটা\n' + '—'.repeat(22) + '\n' + lines.join('\n')
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        {F.map(([k, l]) => <div key={k}><label className={lbl}>{l}</label><input className={inp} value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })} /></div>)}
      </div>
      {lines.length > 0 && <>
        <div className="rounded-2xl border p-4 whitespace-pre-wrap text-sm bg-amber-50/50 font-semibold">{text}</div>
        <div className="flex gap-2">
          <button className={btn} style={{ background: VIOLET }} onClick={() => copy(text)}>কপি করুন</button>
          <button className={btnGhost} onClick={() => window.print()}>প্রিন্ট</button>
        </div>
      </>}
    </div>
  )
}

/* 25 ── দরখাস্তের টেমপ্লেট ── */
export function AppTemplate() {
  const [kind, setKind] = useState<'leave' | 'job'>('leave')
  const [v, setV] = useState<Record<string, string>>({})
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value })
  const today = new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })
  const leave = `তারিখ: ${v.date || today}\nবরাবর,\n${v.head || 'অধ্যক্ষ/প্রধান শিক্ষক'}\n${v.inst || '(প্রতিষ্ঠানের নাম)'}\n\nবিষয়: ছুটির আবেদন।\n\nজনাব,\nযথাযথ সম্মান প্রদর্শনপূর্বক বিনীত নিবেদন এই যে, আমি ${v.name || '(আপনার নাম)'}, ${v.cls || '(শ্রেণি/পদবী)'}। ${v.reason || '(কারণ)'} কারণে আগামী ${v.from || '(তারিখ)'} থেকে ${v.days || '(কয়েক)'} দিনের ছুটির প্রয়োজন।\n\nঅতএব, মহোদয়ের নিকট আবেদন, আমাকে উক্ত দিনগুলোর ছুটি মঞ্জুর করে বাধিত করবেন।\n\nবিনীত নিবেদক,\n${v.name || '(আপনার নাম)'}\n${v.cls || ''}${v.phone ? '\nমোবাইল: ' + v.phone : ''}`
  const job = `তারিখ: ${v.date || today}\nবরাবর,\n${v.head || 'ব্যবস্থাপক/নিয়োগকর্তা'}\n${v.inst || '(প্রতিষ্ঠানের নাম)'}\n\nবিষয়: ${v.post || '(পদের নাম)'} পদে নিয়োগের আবেদন।\n\nজনাব,\nযথাযথ সম্মান প্রদর্শনপূর্বক নিবেদন এই যে, আমি ${v.name || '(আপনার নাম)'}। আপনার প্রতিষ্ঠানে ${v.post || '(পদ)'} পদে নিয়োগের বিজ্ঞপ্তি দেখে আবেদন করছি। আমার শিক্ষাগত যোগ্যতা ${v.edu || '(যোগ্যতা)'}। আমি নিজেকে এই পদের যোগ্য মনে করি এবং আন্তরিকভাবে দায়িত্ব পালনে প্রতিশ্রুতিবদ্ধ।\n\nঅতএব, আমাকে সাক্ষাৎকারের সুযোগ দিয়ে বাধিত করবেন।\n\nবিনীত,\n${v.name || '(আপনার নাম)'}${v.phone ? '\nমোবাইল: ' + v.phone : ''}${v.email ? '\nইমেইল: ' + v.email : ''}`
  const text = kind === 'leave' ? leave : job
  const fields: [string, string][] = kind === 'leave'
    ? [['name', 'আপনার নাম'], ['cls', 'শ্রেণি/পদবী'], ['inst', 'প্রতিষ্ঠানের নাম'], ['head', 'কার বরাবর'], ['reason', 'ছুটির কারণ'], ['from', 'কবে থেকে'], ['days', 'কয় দিন'], ['phone', 'মোবাইল']]
    : [['name', 'আপনার নাম'], ['post', 'যে পদের জন্য'], ['inst', 'প্রতিষ্ঠানের নাম'], ['head', 'কার বরাবর'], ['edu', 'শিক্ষাগত যোগ্যতা'], ['phone', 'মোবাইল'], ['email', 'ইমেইল']]
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['leave', 'ছুটির আবেদন'], ['job', 'চাকরির আবেদন']] as const).map(([k, l]) => (
          <button key={k} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (kind === k ? 'text-white' : 'border bg-white')} style={kind === k ? { background: VIOLET } : undefined} onClick={() => setKind(k)}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {fields.map(([k, l]) => <div key={k}><label className={lbl}>{l}</label><input className={inp} value={v[k] || ''} onChange={set(k)} /></div>)}
      </div>
      <div className="rounded-2xl border p-4 whitespace-pre-wrap text-sm bg-amber-50/50 leading-relaxed">{text}</div>
      <button className={btn} style={{ background: VIOLET }} onClick={() => copy(text)}>সম্পূর্ণ আবেদন কপি করুন</button>
    </div>
  )
}

/* ════════ পড়াশোনা ════════ */

/* 26 ── পড়ার ঘণ্টার খাতা ── */
export function StudyLog() {
  const [log, setLog] = useLS<Record<string, number>>('study-log-v1', {})
  const [min, setMin] = useState('')
  const add = () => { const M = Number(min); if (!(M > 0)) return; const t = todayStr(); setLog({ ...log, [t]: (log[t] || 0) + M }); setMin('') }
  const last7 = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86400000); const k = d.toLocaleDateString('en-CA'); return { k, label: d.toLocaleDateString('bn-BD', { weekday: 'short' }), v: log[k] || 0 } })
  const weekTotal = last7.reduce((t, x) => t + x.v, 0)
  const max = Math.max(...last7.map(x => x.v), 1)
  let streak = 0; for (let i = 0; ; i++) { const k = new Date(Date.now() - i * 86400000).toLocaleDateString('en-CA'); if (log[k] > 0) streak++; else if (i > 0) break; else break }
  return (
    <div className={card}>
      <div className="flex gap-2 items-end">
        <div className="flex-1"><Num label="আজ কত মিনিট পড়লেন?" v={min} set={setMin} /></div>
        <button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ করুন</button>
      </div>
      <Result><Row k="এই সপ্তাহে মোট" v={bn(Math.floor(weekTotal / 60)) + ' ঘণ্টা ' + bn(weekTotal % 60) + ' মিনিট'} bold />
        <Row k="আজ" v={bn(log[todayStr()] || 0) + ' মিনিট'} /><Row k="টানা পড়ার ধারাবাহিকতা" v={bn(streak) + ' দিন'} /></Result>
      <div className="flex items-end gap-1.5" style={{ height: 96 }}>
        {last7.map(x => (
          <div key={x.k} className="flex-1 flex flex-col items-center gap-1">
            <span className="text-[10px] font-bold">{x.v ? bn(x.v) : ''}</span>
            <div className="w-full rounded-t-lg" style={{ height: (8 + x.v / max * 62) + 'px', background: 'linear-gradient(to top,#059669,#34d399)' }} />
            <span className="text-[10px] text-gray-400">{x.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* 27 ── নামতা প্রশিক্ষক ── */
export function NamtaTrainer() {
  const [tab, setTab] = useState(7)
  const [q, setQ] = useState(() => ({ a: 7, b: 6 }))
  const [ans, setAns] = useState(''); const [score, setScore] = useState(0); const [tried, setTried] = useState(0); const [msg, setMsg] = useState('')
  const next = () => { setQ({ a: 2 + Math.floor(Math.random() * 19), b: 2 + Math.floor(Math.random() * 9) }); setAns('') }
  const check = () => {
    if (ans === '') return
    setTried(t => t + 1)
    if (Number(ans) === q.a * q.b) { setScore(s => s + 1); setMsg('সঠিক! 🎉'); setTimeout(next, 700) }
    else setMsg('ভুল — সঠিক উত্তর ' + bn(q.a * q.b))
  }
  return (
    <div className={card}>
      <div>
        <label className={lbl}>নামতা দেখুন (২–২০)</label>
        <div className="flex gap-1.5 flex-wrap">{Array.from({ length: 19 }, (_, i) => i + 2).map(n => (
          <button key={n} className={'w-9 h-9 rounded-lg text-sm font-bold ' + (tab === n ? 'text-white' : 'border bg-white')} style={tab === n ? { background: VIOLET } : undefined} onClick={() => setTab(n)}>{bn(n)}</button>
        ))}</div>
        <div className="grid grid-cols-2 gap-x-6 mt-2 text-sm">
          {Array.from({ length: 10 }, (_, i) => <p key={i} className="py-0.5 border-b border-slate-50">{bn(tab)} × {bn(i + 1)} = <b>{bn(tab * (i + 1))}</b></p>)}
        </div>
      </div>
      <div className="rounded-2xl p-4 text-center" style={{ background: '#6349EB10' }}>
        <p className="text-sm font-bold text-gray-500">কুইজ: {bn(q.a)} × {bn(q.b)} = ?</p>
        <div className="flex gap-2 mt-2 max-w-xs mx-auto">
          <input className={inp} type="number" value={ans} onChange={e => setAns(e.target.value)} onKeyDown={e => e.key === 'Enter' && check()} />
          <button className={btn} style={{ background: VIOLET }} onClick={check}>যাচাই</button>
        </div>
        {msg && <p className="text-sm font-bold mt-2">{msg}</p>}
        <p className="text-xs text-gray-400 mt-1">স্কোর: {bn(score)}/{bn(tried)}</p>
      </div>
    </div>
  )
}

/* 28 ── মানসিক গণিত ড্রিল ── */
export function MentalMath() {
  const [run, setRun] = useState(false); const [left, setLeft] = useState(60)
  const [q, setQ] = useState({ text: '', ans: 0 }); const [inp2, setInp2] = useState('')
  const [score, setScore] = useState(0); const [best, setBest] = useLS('mentalmath-best', 0)
  const timer = useRef<number | null>(null)
  const gen = () => {
    const ops = ['+', '−', '×', '÷'] as const
    const op = ops[Math.floor(Math.random() * 4)]
    let a = 2 + Math.floor(Math.random() * 48), b = 2 + Math.floor(Math.random() * 12), ans = 0, text = ''
    if (op === '+') { ans = a + b; text = a + ' + ' + b }
    if (op === '−') { if (b > a) [a, b] = [b, a]; ans = a - b; text = a + ' − ' + b }
    if (op === '×') { ans = a * b; text = a + ' × ' + b }
    if (op === '÷') { ans = b; text = (a * b) + ' ÷ ' + a; return { text, ans } }
    return { text, ans }
  }
  const start = () => {
    setScore(0); setLeft(60); setRun(true); setQ(gen()); setInp2('')
    if (timer.current) clearInterval(timer.current)
    timer.current = window.setInterval(() => setLeft(p => {
      if (p <= 1) { if (timer.current) clearInterval(timer.current); setRun(false); return 0 }
      return p - 1
    }), 1000)
  }
  useEffect(() => { if (!run && left === 0) setBest(Math.max(best, score)) }, [run])
  useEffect(() => () => { if (timer.current) clearInterval(timer.current) }, [])
  const submit = () => {
    if (!run || inp2 === '') return
    if (Number(inp2) === q.ans) setScore(s => s + 1)
    setQ(gen()); setInp2('')
  }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      {!run && left !== 0 && <><p className="text-sm text-gray-500">৬০ সেকেন্ডে যত বেশি সঠিক উত্তর দিতে পারেন!</p>
        <button className={btn} style={{ background: VIOLET }} onClick={start}>ড্রিল শুরু করুন</button>
        {best > 0 && <p className="text-xs text-gray-400">সেরা স্কোর: {bn(best)}</p>}</>}
      {run && <>
        <p className="text-sm font-bold">⏱ বাকি {bn(left)} সেকেন্ড · স্কোর {bn(score)}</p>
        <p className="text-3xl font-extrabold py-2">{bn(q.text)} = ?</p>
        <div className="flex gap-2 max-w-xs mx-auto">
          <input className={inp} type="number" value={inp2} onChange={e => setInp2(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} autoFocus />
          <button className={btn} style={{ background: VIOLET }} onClick={submit}>ঠিক আছে</button>
        </div>
      </>}
      {!run && left === 0 && <><p className="text-2xl font-extrabold">সময় শেষ! স্কোর: {bn(score)}</p>
        <button className={btn} style={{ background: VIOLET }} onClick={start}>আবার খেলুন</button></>}
    </div>
  )
}

/* 29 ── আরবি হরফ প্রশিক্ষক ── */
const AR_LETTERS: [string, string, string, string][] = [
  ['ا', 'আলিফ', 'আ', 'أَسَد — সিংহ'], ['ب', 'বা', 'ব', 'بَاب — দরজা'], ['ت', 'তা', 'ত', 'تُفَّاح — আপেল'], ['ث', 'সা', 'স', 'ثَعْلَب — শিয়াল'],
  ['ج', 'জীম', 'জ', 'جَمَل — উট'], ['ح', 'হা', 'হ', 'حِصَان — ঘোড়া'], ['خ', 'খা', 'খ', 'خُبْز — রুটি'], ['د', 'দাল', 'দ', 'دَجَاجَة — মুরগি'],
  ['ذ', 'যাল', 'য', 'ذِئْب — নেকড়ে'], ['ر', 'রা', 'র', 'رَجُل — পুরুষ'], ['ز', 'যা', 'য', 'زَرَافَة — জিরাফ'], ['س', 'সীন', 'স', 'سَمَاء — আকাশ'],
  ['ش', 'শীন', 'শ', 'شَمْس — সূর্য'], ['ص', 'সাদ', 'স', 'صَقْر — বাজপাখি'], ['ض', 'দাদ', 'দ', 'ضِفْدَع — ব্যাঙ'], ['ط', 'ত্বা', 'ত', 'طَائِرَة — বিমান'],
  ['ظ', 'যা (জো)', 'য', 'ظَبْي — হরিণ'], ['ع', 'আইন', 'আ', 'عِنَب — আঙুর'], ['غ', 'গাইন', 'গ', 'غَيْم — মেঘ'], ['ف', 'ফা', 'ফ', 'فِيل — হাতি'],
  ['ق', 'কাফ', 'ক', 'قَمَر — চাঁদ'], ['ك', 'কাফ', 'ক', 'كِتَاب — বই'], ['ل', 'লাম', 'ল', 'لَيْل — রাত'], ['م', 'মীম', 'ম', 'مَاء — পানি'],
  ['ن', 'নূন', 'ন', 'نَجْم — তারা'], ['ه', 'হা', 'হ', 'هِلَال — অর্ধচন্দ্র'], ['و', 'ওয়াও', 'ও', 'وَرْدَة — গোলাপ'], ['ي', 'ইয়া', 'ই', 'يَد — হাত'],
]
export function ArabicLetters() {
  const [sel, setSel] = useState(0)
  const [L, name, sound, ex] = AR_LETTERS[sel]
  return (
    <div className={card}>
      <div className="rounded-3xl text-center py-5" style={{ background: 'linear-gradient(150deg,#059669,#0d9488)' }}>
        <p className="text-white text-7xl font-bold leading-none">{L}</p>
        <p className="text-white font-extrabold mt-2">{name} — উচ্চারণ: {sound}</p>
        <p className="text-white/85 text-sm">{ex}</p>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {AR_LETTERS.map(([l, n], i) => (
          <button key={i} className={'py-2 rounded-xl text-2xl border ' + (sel === i ? 'text-white border-transparent' : 'bg-white')} style={sel === i ? { background: VIOLET } : undefined} onClick={() => setSel(i)} title={n}>{l}</button>
        ))}
      </div>
      <p className="text-xs text-gray-400 text-center">মোট ২৮টি হরফ — যেকোনোটিতে চাপ দিলে নাম, উচ্চারণ ও উদাহরণ দেখা যাবে।</p>
    </div>
  )
}

/* 30 ── দৈনন্দিন ইংরেজি বাক্য ── */
const SENTENCES: [string, string][] = [
  ['Good morning.', 'শুভ সকাল।'], ['How are you?', 'আপনি কেমন আছেন?'], ['I am fine, thank you.', 'আমি ভালো আছি, ধন্যবাদ।'],
  ['What is your name?', 'আপনার নাম কী?'], ['My name is …', 'আমার নাম …'], ['Where are you from?', 'আপনি কোথা থেকে এসেছেন?'],
  ['I am from Bangladesh.', 'আমি বাংলাদেশ থেকে এসেছি।'], ['Please sit down.', 'অনুগ্রহ করে বসুন।'], ['Thank you very much.', 'আপনাকে অনেক ধন্যবাদ।'],
  ['You are welcome.', 'আপনাকেও স্বাগতম।'], ['Excuse me.', 'মাফ করবেন।'], ['I am sorry.', 'আমি দুঃখিত।'],
  ['Can you help me?', 'আপনি কি আমাকে সাহায্য করতে পারেন?'], ['I don’t understand.', 'আমি বুঝতে পারছি না।'], ['Please speak slowly.', 'অনুগ্রহ করে আস্তে বলুন।'],
  ['How much is this?', 'এটার দাম কত?'], ['It is too expensive.', 'এটা অনেক দামি।'], ['I want to buy this.', 'আমি এটা কিনতে চাই।'],
  ['Where is the mosque?', 'মসজিদ কোথায়?'], ['Turn left.', 'বামে ঘুরুন।'], ['Turn right.', 'ডানে ঘুরুন।'], ['Go straight.', 'সোজা যান।'],
  ['I am hungry.', 'আমার ক্ষুধা পেয়েছে।'], ['I am thirsty.', 'আমার পিপাসা পেয়েছে।'], ['The food is delicious.', 'খাবারটা সুস্বাদু।'],
  ['I am tired.', 'আমি ক্লান্ত।'], ['I need rest.', 'আমার বিশ্রাম দরকার।'], ['What time is it?', 'এখন কটা বাজে?'],
  ['Today is Friday.', 'আজ শুক্রবার।'], ['See you tomorrow.', 'আগামীকাল দেখা হবে।'], ['I have an exam today.', 'আজ আমার পরীক্ষা আছে।'],
  ['I study at the university.', 'আমি বিশ্ববিদ্যালয়ে পড়ি।'], ['Please give me the book.', 'অনুগ্রহ করে বইটি দিন।'], ['I don’t know.', 'আমি জানি না।'],
  ['Wait a moment.', 'এক মুহূর্ত অপেক্ষা করুন।'], ['Come here.', 'এখানে আসুন।'], ['Be careful.', 'সাবধানে থাকুন।'],
  ['Congratulations!', 'অভিনন্দন!'], ['Good luck!', 'শুভকামনা!'], ['May Allah bless you.', 'আল্লাহ আপনাকে বরকত দিন।'],
  ['I will call you later.', 'পরে ফোন করব।'], ['My phone is charging.', 'আমার ফোন চার্জ হচ্ছে।'], ['The weather is nice today.', 'আজ আবহাওয়া ভালো।'],
  ['It is raining.', 'বৃষ্টি হচ্ছে।'], ['I feel sick.', 'আমার শরীর খারাপ লাগছে।'], ['I need a doctor.', 'আমার ডাক্তার দরকার।'],
  ['Please open the door.', 'অনুগ্রহ করে দরজাটা খুলুন।'], ['Close the window.', 'জানালাটা বন্ধ করুন।'], ['Let’s go.', 'চলুন যাই।'], ['I agree with you.', 'আমি আপনার সঙ্গে একমত।'],
]
export function DailySentences() {
  const [q, setQ] = useState('')
  const list = SENTENCES.filter(([e, b]) => !q || e.toLowerCase().includes(q.toLowerCase()) || b.includes(q))
  return (
    <div className={card}>
      <input className={inp} placeholder="বাক্য খুঁজুন (ইংরেজি বা বাংলা)..." value={q} onChange={e => setQ(e.target.value)} />
      <p className="text-xs text-gray-400">মোট {bn(SENTENCES.length)}টি বাক্য · দেখা যাচ্ছে {bn(list.length)}টি</p>
      <div className="space-y-1.5 max-h-96 overflow-auto">
        {list.map(([e, b], i) => (
          <div key={i} className="flex items-center gap-3 border-b border-slate-50 py-2">
            <div className="flex-1 min-w-0"><p className="font-bold text-sm">{e}</p><p className="text-sm text-gray-500">{b}</p></div>
            <button className={btnGhost + ' !py-1.5 !px-3 text-xs'} onClick={() => copy(e)}>কপি</button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ════════ ইসলামিক টুলস ════════ */

/* 31 ── সূরার তথ্য কার্ড ── */
/* প্রচলিত ঐতিহাসিক ক্রম: কোন সূরা কত নম্বরে অবতীর্ণ হয়েছিল (সূরার নম্বর অনুযায়ী সাজানো অবস্থান) */
const REV_SEQ = [96, 68, 73, 74, 1, 111, 81, 87, 92, 89, 93, 94, 103, 100, 108, 102, 107, 109, 105, 113, 114, 112, 53, 80, 97, 91, 85, 95, 106, 101, 75, 104, 77, 50, 90, 86, 54, 38, 7, 72, 36, 25, 35, 19, 20, 56, 26, 27, 28, 17, 10, 11, 12, 15, 6, 37, 31, 34, 39, 40, 41, 42, 43, 44, 45, 46, 51, 88, 18, 16, 71, 14, 21, 23, 32, 52, 67, 69, 70, 78, 79, 82, 84, 30, 29, 83, 2, 8, 3, 33, 60, 4, 99, 57, 47, 13, 55, 76, 65, 98, 59, 24, 22, 63, 58, 49, 66, 64, 61, 62, 48, 5, 9, 110]
const REV_POS: Record<number, number> = {}
REV_SEQ.forEach((surah, i) => { REV_POS[surah] = i + 1 })
export function SurahInfo() {
  const [q, setQ] = useState('')
  const list = SURAHS.filter(s => !q || s.name.includes(q) || s.mean.includes(q) || String(s.n) === q.trim())
  return (
    <div className={card}>
      <input className={inp} placeholder="সূরা খুঁজুন — নাম বা নম্বর..." value={q} onChange={e => setQ(e.target.value)} />
      <p className="text-xs text-gray-400">মোট {bn(SURAHS.length)}টি সূরা · অবতরণের ক্রম প্রচলিত ঐতিহাসিক হিসাব অনুযায়ী।</p>
      <div className="space-y-1.5 max-h-[480px] overflow-auto">
        {list.map(s => (
          <div key={s.n} className="flex items-center gap-3 border border-slate-100 rounded-2xl px-3 py-2.5">
            <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-white" style={{ background: s.madani ? '#059669' : '#6349EB' }}>{bn(s.n)}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">সূরা {s.name} <span className="text-gray-400 font-semibold">({s.mean})</span></p>
              <p className="text-xs text-gray-500">আয়াত {bn(s.ayahs)}টি · {s.madani ? 'মাদানী' : 'মাক্কী'} · অবতরণের ক্রম {bn(REV_POS[s.n])}তম · মুসহাফে পৃষ্ঠা {bn(s.page)}</p>
            </div>
          </div>
        ))}
        {list.length === 0 && <p className="text-sm text-gray-400 text-center py-4">পাওয়া যায়নি</p>}
      </div>
    </div>
  )
}

/* 32 ── কুরআনে উল্লেখিত ২৫ নবী ── */
const PROPHETS: [string, string][] = [
  ['হযরত আদম (আ.)', 'প্রথম মানুষ ও প্রথম নবী; জান্নাত থেকে পৃথিবীতে অবতরণ।'],
  ['হযরত ইদরীস (আ.)', 'সেলাই ও লেখার প্রবর্তক হিসেবে পরিচিত ধৈর্যশীল নবী।'],
  ['হযরত নূহ (আ.)', '৯৫০ বছর দাওয়াত; মহাপ্লাবন ও নৌকার ঘটনা বিখ্যাত।'],
  ['হযরত হূদ (আ.)', 'আদ জাতির কাছে প্রেরিত নবী।'],
  ['হযরত সালেহ (আ.)', 'সামূদ জাতির নবী; উটনীর মুজিযা।'],
  ['হযরত ইবরাহীম (আ.)', 'খলিলুল্লাহ; কাবা ঘরের নির্মাতা, তাওহীদের পতাকাবাহী।'],
  ['হযরত লূত (আ.)', 'সাদূম জাতির কাছে প্রেরিত নবী।'],
  ['হযরত ইসমাঈল (আ.)', 'যাবীহুল্লাহ; পিতার সঙ্গে কাবা নির্মাণ ও কুরবানির ঘটনা।'],
  ['হযরত ইসহাক (আ.)', 'ইবরাহীম (আ.)-এর পুত্র; বনী ইসরাঈলের নবীগণের পূর্বপুরুষ।'],
  ['হযরত ইয়াকূব (আ.)', 'ইসরাঈল নামে পরিচিত; ইউসুফ (আ.)-এর পিতা।'],
  ['হযরত ইউসুফ (আ.)', 'স্বপ্নের তাবীর ও মিসরের মন্ত্রিত্ব; ধৈর্য ও ক্ষমার দৃষ্টান্ত।'],
  ['হযরত আইয়ূব (আ.)', 'কঠিন অসুস্থতায় অতুলনীয় ধৈর্যের প্রতীক।'],
  ['হযরত শুয়াইব (আ.)', 'মাদইয়ান জাতির নবী; ওজন ও মাপে সততার দাওয়াত।'],
  ['হযরত মূসা (আ.)', 'কালীমুল্লাহ; তাওরাতপ্রাপ্ত, ফেরাউনের সঙ্গে সংগ্রাম।'],
  ['হযরত হারূন (আ.)', 'মূসা (আ.)-এর ভাই ও সহকারী নবী।'],
  ['হযরত যুল-কিফল (আ.)', 'ধৈর্য ও আমানতদারির জন্য প্রশংসিত নবী।'],
  ['হযরত দাউদ (আ.)', 'যাবূরপ্রাপ্ত নবী ও ন্যায়পরায়ণ বাদশাহ।'],
  ['হযরত সুলাইমান (আ.)', 'দাউদ (আ.)-এর পুত্র; জিন ও পশুপাখির ওপর রাজত্বের মুজিযা।'],
  ['হযরত ইলিয়াস (আ.)', 'বনী ইসরাঈলের কাছে প্রেরিত নবী।'],
  ['হযরত আল-ইয়াসা (আ.)', 'ইলিয়াস (আ.)-এর পরবর্তী নবী।'],
  ['হযরত ইউনুস (আ.)', 'মাছের পেটে দোয়া কবুলের ঘটনাখ্যাত নবী।'],
  ['হযরত যাকারিয়া (আ.)', 'বার্ধক্যে সন্তান লাভের দোয়া কবুল হওয়া নবী।'],
  ['হযরত ইয়াহইয়া (আ.)', 'যাকারিয়া (আ.)-এর পুত্র; পবিত্র চরিত্রের নবী।'],
  ['হযরত ঈসা (আ.)', 'রূহুল্লাহ; ইঞ্জিলপ্রাপ্ত, মরিয়ম (আ.)-এর পুত্র।'],
  ['হযরত মুহাম্মদ (সা.)', 'সর্বশেষ নবী ও রাসূল; কুরআন তাঁর ওপর অবতীর্ণ।'],
]
export function Prophets25() {
  const [q, setQ] = useState('')
  const list = PROPHETS.filter(([n, d]) => !q || n.includes(q) || d.includes(q))
  return (
    <div className={card}>
      <input className={inp} placeholder="নবীর নাম খুঁজুন..." value={q} onChange={e => setQ(e.target.value)} />
      <div className="space-y-1.5 max-h-[480px] overflow-auto">
        {list.map(([n, d], i) => (
          <div key={n} className="border border-slate-100 rounded-2xl px-3 py-2.5">
            <p className="font-bold text-sm"><span style={{ color: VIOLET }}>{bn(i + 1)}.</span> {n}</p>
            <p className="text-sm text-gray-500">{d}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* 33 ── জান্নাতের সুসংবাদপ্রাপ্ত দশ সাহাবী ── */
const ASHARA: [string, string][] = [
  ['আবু বকর সিদ্দীক (রা.)', 'প্রথম খলিফা; রাসূল (সা.)-এর ঘনিষ্ঠতম বন্ধু ও হিজরতের সঙ্গী।'],
  ['উমর ইবনুল খাত্তাব (রা.)', 'দ্বিতীয় খলিফা; ন্যায়বিচার ও শাসনব্যবস্থার জন্য বিশ্বখ্যাত।'],
  ['উসমান ইবনে আফফান (রা.)', 'তৃতীয় খলিফা; যুন-নূরাইন, কুরআন সংকলনের উদ্যোক্তা।'],
  ['আলী ইবনে আবী তালিব (রা.)', 'চতুর্থ খলিফা; রাসূল (সা.)-এর চাচাতো ভাই ও জামাতা, জ্ঞান ও বীরত্বের প্রতীক।'],
  ['তালহা ইবনে উবাইদুল্লাহ (রা.)', 'উহুদের যুদ্ধে রাসূল (সা.)-কে দেহ দিয়ে রক্ষা করেছিলেন।'],
  ['যুবাইর ইবনুল আওয়াম (রা.)', 'রাসূল (সা.)-এর খালাতো ভাই ও হাওয়ারী (বিশেষ সহচর)।'],
  ['আবদুর রহমান ইবনে আউফ (রা.)', 'ধনী ব্যবসায়ী সাহাবী; দানশীলতার জন্য প্রসিদ্ধ।'],
  ['সা’দ ইবনে আবী ওয়াক্কাস (রা.)', 'ইসলামের প্রথম তীরন্দাজ; কাদিসিয়ার যুদ্ধের সেনাপতি।'],
  ['সাঈদ ইবনে যায়দ (রা.)', 'প্রথম যুগের মুসলিম; উমর (রা.)-এর ভগ্নিপতি।'],
  ['আবু উবাইদা ইবনুল জাররাহ (রা.)', 'উম্মতের আমীন (বিশ্বস্ত) উপাধিপ্রাপ্ত সাহাবী।'],
]
export function AsharaList() {
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">হাদীসে বর্ণিত "আশারায়ে মুবাশশারা" — দুনিয়াতেই জান্নাতের সুসংবাদপ্রাপ্ত দশজন সাহাবী (রা.)।</p>
      <div className="space-y-1.5">
        {ASHARA.map(([n, d], i) => (
          <div key={n} className="border border-slate-100 rounded-2xl px-3 py-2.5">
            <p className="font-bold text-sm"><span style={{ color: VIOLET }}>{bn(i + 1)}.</span> {n}</p>
            <p className="text-sm text-gray-500">{d}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* 34 ── আরবি সংখ্যা প্রশিক্ষক (০–১০০) ── */
const AR_UNITS = ['صِفْر', 'وَاحِد', 'اِثْنَان', 'ثَلَاثَة', 'أَرْبَعَة', 'خَمْسَة', 'سِتَّة', 'سَبْعَة', 'ثَمَانِيَة', 'تِسْعَة', 'عَشَرَة']
const AR_TEENS = ['أَحَدَ عَشَرَ', 'اِثْنَا عَشَرَ', 'ثَلَاثَةَ عَشَرَ', 'أَرْبَعَةَ عَشَرَ', 'خَمْسَةَ عَشَرَ', 'سِتَّةَ عَشَرَ', 'سَبْعَةَ عَشَرَ', 'ثَمَانِيَةَ عَشَرَ', 'تِسْعَةَ عَشَرَ']
const AR_TENS = ['', '', 'عِشْرُونَ', 'ثَلَاثُونَ', 'أَرْبَعُونَ', 'خَمْسُونَ', 'سِتُّونَ', 'سَبْعُونَ', 'ثَمَانُونَ', 'تِسْعُونَ']
function arNum(n: number): string {
  if (n === 100) return 'مِائَة'
  if (n <= 10) return AR_UNITS[n]
  if (n < 20) return AR_TEENS[n - 11]
  const t = Math.floor(n / 10), u = n % 10
  return u === 0 ? AR_TENS[t] : AR_UNITS[u] + ' وَ' + AR_TENS[t]
}
const toArDigits = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
export function ArabicNumbers() {
  const [n, setN] = useState('21')
  const N = Math.max(0, Math.min(100, Math.floor(Number(n) || 0)))
  return (
    <div className={card}>
      <Num label="সংখ্যা দিন (০–১০০)" v={n} set={setN} />
      <div className="rounded-3xl text-center py-5" style={{ background: 'linear-gradient(150deg,#059669,#0d9488)' }}>
        <p className="text-white text-4xl font-extrabold">{toArDigits(N)}</p>
        <p className="text-white text-2xl font-bold mt-1">{arNum(N)}</p>
        <p className="text-white/80 text-sm">বাংলা: {bn(N)}</p>
      </div>
      <div className="grid grid-cols-5 gap-1.5 max-h-64 overflow-auto">
        {Array.from({ length: 101 }, (_, i) => (
          <button key={i} className={'rounded-lg py-1.5 text-center border ' + (N === i ? 'text-white border-transparent' : 'bg-white')} style={N === i ? { background: VIOLET } : undefined} onClick={() => setN(String(i))}>
            <span className="block text-sm font-extrabold">{toArDigits(i)}</span>
            <span className="block text-[10px] opacity-80">{bn(i)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ════════ দৈনন্দিন ════════ */

/* 35 ── জাতীয় হেল্পলাইন ── */
const HELPLINES: [string, string, string][] = [
  ['৯৯৯', 'জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)', '999'],
  ['৩৩৩', 'সরকারি তথ্য ও সেবা', '333'],
  ['১০৯', 'নারী ও শিশু নির্যাতন প্রতিরোধ', '109'],
  ['১০৯৮', 'শিশু সহায়তা হেল্পলাইন', '1098'],
  ['১০৯০', 'দুর্যোগের আগাম বার্তা (টোল-ফ্রি)', '1090'],
  ['১৬১৬৩', 'স্বাস্থ্য বাতায়ন (ডাক্তারের পরামর্শ)', '16163'],
  ['১০৬', 'দুর্নীতি দমন কমিশন (দুদক)', '106'],
  ['১৬৪৩০', 'সরকারি আইনগত সহায়তা', '16430'],
]
export function Helplines() {
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">নম্বরে চাপ দিলেই কল যাবে। সবগুলো সরকারি হেল্পলাইন।</p>
      {HELPLINES.map(([num, label, tel]) => (
        <a key={tel} href={'tel:' + tel} className="flex items-center gap-3 border border-slate-100 rounded-2xl px-3 py-3">
          <span className="w-14 shrink-0 text-center font-extrabold text-lg rounded-xl py-1.5 text-white" style={{ background: '#dc2626' }}>{num}</span>
          <span className="flex-1 text-sm font-semibold">{label}</span>
          <span className="text-xl">📞</span>
        </a>
      ))}
    </div>
  )
}

/* 36 ── জেলার তথ্য ── */
export function DistrictInfo() {
  const [q, setQ] = useState('')
  const list = DISTRICTS.filter(([div, name]) => !q || name.includes(q) || div.includes(q))
  return (
    <div className={card}>
      <input className={inp} placeholder="জেলা বা বিভাগ খুঁজুন..." value={q} onChange={e => setQ(e.target.value)} />
      <p className="text-xs text-gray-400">বাংলাদেশের {bn(DISTRICTS.length)}টি জেলা · দেখা যাচ্ছে {bn(list.length)}টি</p>
      <div className="grid grid-cols-2 gap-1.5 max-h-96 overflow-auto">
        {list.map(([div, name]) => (
          <div key={name} className="border border-slate-100 rounded-xl px-3 py-2">
            <p className="font-bold text-sm">{name}</p>
            <p className="text-xs text-gray-500">{div}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* 37 ── পাসপোর্ট ছবি তৈরি ── */
export function PassportPhoto() {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1); const [off, setOff] = useState({ x: 0, y: 0 })
  const [square, setSquare] = useState(true)
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const FW = 300, FH = square ? 300 : 375
  const pick = (e: any) => {
    const f = e.target.files?.[0]; if (!f) return
    const i = new Image(); i.onload = () => { setImg(i); setOff({ x: 0, y: 0 }); setZoom(1) }
    i.src = URL.createObjectURL(f)
  }
  const baseScale = img ? Math.max(FW / img.width, FH / img.height) : 1
  const download = () => {
    if (!img) return
    const W = square ? 600 : 600, H = square ? 600 : 750
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H
    const cx = cv.getContext('2d'); if (!cx) return
    const k = W / FW
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H)
    cx.save()
    cx.translate(W / 2 + off.x * k, H / 2 + off.y * k)
    cx.scale(baseScale * zoom * k, baseScale * zoom * k)
    cx.drawImage(img, -img.width / 2, -img.height / 2)
    cx.restore()
    const a = document.createElement('a'); a.href = cv.toDataURL('image/jpeg', 0.92); a.download = 'passport-photo.jpg'; a.click()
  }
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">ছবি বেছে ফ্রেমে বসান — টেনে সরান, জুম করুন, তারপর নির্দিষ্ট সাইজে ডাউনলোড করুন।</p>
      <label className={btn + ' inline-block cursor-pointer'} style={{ background: VIOLET }}>ছবি বাছুন<input type="file" accept="image/*" className="hidden" onChange={pick} /></label>
      <div className="flex gap-2">
        {([[true, '২×২ ইঞ্চি (বর্গ)'], [false, '40×50 মিমি (4:5)']] as [boolean, string][]).map(([v, l]) => (
          <button key={l} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (square === v ? 'text-white' : 'border bg-white')} style={square === v ? { background: VIOLET } : undefined} onClick={() => setSquare(v)}>{l}</button>
        ))}
      </div>
      {img && <>
        <div className="mx-auto relative overflow-hidden rounded-xl border-2 border-dashed" style={{ width: FW, height: FH, borderColor: VIOLET, touchAction: 'none', background: '#f8fafc' }}
          onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y } }}
          onPointerMove={e => { if (drag.current) setOff({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) }) }}
          onPointerUp={() => { drag.current = null }} onPointerLeave={() => { drag.current = null }}>
          <img src={img.src} alt="" draggable={false} style={{
            position: 'absolute', left: '50%', top: '50%', maxWidth: 'none',
            width: img.width * baseScale * zoom, height: img.height * baseScale * zoom,
            transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))`,
          }} />
          <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.6)' }}>
            <div className="absolute left-1/2 top-[16%] w-[46%] h-[52%] -translate-x-1/2 rounded-[50%] border-2 border-white/70" />
          </div>
        </div>
        <div><label className={lbl}>জুম</label><input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} className="w-full" /></div>
        <button className={btn} style={{ background: VIOLET }} onClick={download}>ছবি ডাউনলোড করুন ({square ? '৬০০×৬০০' : '৬০০×৭৫০'} px)</button>
        <p className="text-xs text-gray-400">মুখ ডিম্বাকৃতি গাইডের ভিতরে রাখুন; পেছনের ব্যাকগ্রাউন্ড সাদা হলে সবচেয়ে ভালো হয়।</p>
      </>}
    </div>
  )
}

/* 38 ── যাত্রার খরচ ── */
export function TripCost() {
  const [km, setKm] = useState(''); const [mil, setMil] = useState('12'); const [price, setPrice] = useState('135')
  const [toll, setToll] = useState(''); const [people, setPeople] = useState('1')
  const KM = Number(km), MIL = Number(mil), PR = Number(price), TOLL = Number(toll) || 0, PPL = Math.max(1, Number(people) || 1)
  const fuel = MIL > 0 ? KM / MIL : 0
  const fuelCost = fuel * PR
  const total = fuelCost + TOLL
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="দূরত্ব (কিমি)" v={km} set={setKm} /><Num label="মাইলেজ (কিমি/লিটার)" v={mil} set={setMil} />
        <Num label="জ্বালানির দাম (৳/লিটার)" v={price} set={setPrice} /><Num label="টোল ও অন্যান্য (৳)" v={toll} set={setToll} />
        <Num label="যাত্রী সংখ্যা (ভাগের জন্য)" v={people} set={setPeople} />
      </div>
      {KM > 0 && <Result><Big>মোট খরচ {money(total)}</Big>
        <Row k="জ্বালানি লাগবে" v={num2(fuel) + ' লিটার'} /><Row k="জ্বালানির খরচ" v={money(fuelCost)} />
        {PPL > 1 && <Row k="জনপ্রতি ভাগ" v={money(total / PPL)} bold />}</Result>}
    </div>
  )
}

/* ════════ ফোন ও সেন্সর ════════ */

/* 39 ── QR স্ক্যানার ── */
export function QrScanner() {
  const [state, setState] = useState<'idle' | 'scan' | 'done' | 'nosupport' | 'denied'>('idle')
  const [result, setResult] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const raf = useRef(0)
  const stop = () => { cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  useEffect(() => stop, [])
  const start = async () => {
    const BD = (window as any).BarcodeDetector
    if (!BD) { setState('nosupport'); return }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (video.current) {
        video.current.srcObject = stream.current
        await video.current.play()
        const det = new BD({ formats: ['qr_code'] })
        setState('scan')
        const loop = async () => {
          if (!stream.current) return
          try {
            const codes = await det.detect(video.current)
            if (codes && codes.length) { setResult(codes[0].rawValue || ''); setState('done'); stop(); return }
          } catch {}
          raf.current = requestAnimationFrame(loop)
        }
        loop()
      }
    } catch { setState('denied') }
  }
  const isLink = /^https?:\/\//i.test(result)
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">ক্যামেরা দিয়ে যেকোনো QR কোড স্ক্যান করুন — ফলাফল এখানেই দেখা যাবে।</p>
      {state === 'scan' && <video ref={video} className="w-full rounded-2xl" playsInline muted />}
      {state !== 'scan' && <video ref={video} className="hidden" playsInline muted />}
      {state === 'idle' && <button className={btn} style={{ background: VIOLET }} onClick={start}>স্ক্যান শুরু করুন</button>}
      {state === 'scan' && <button className={btnGhost} onClick={() => { stop(); setState('idle') }}>বন্ধ করুন</button>}
      {state === 'nosupport' && <p className="text-sm font-semibold text-amber-600">এই ব্রাউজারে QR স্ক্যান সুবিধা (BarcodeDetector) নেই। Android Chrome-এ সাধারণত এটি কাজ করে।</p>}
      {state === 'denied' && <p className="text-sm font-semibold text-red-500">ক্যামেরার অনুমতি পাওয়া যায়নি — ব্রাউজারের সেটিংসে ক্যামেরা চালু করে আবার চেষ্টা করুন।</p>}
      {state === 'done' && <Result><p className="text-sm font-bold">স্ক্যানের ফলাফল:</p>
        {isLink ? <a href={result} target="_blank" rel="noreferrer" className="font-bold underline break-all" style={{ color: VIOLET }}>{result}</a>
          : <p className="font-semibold break-all">{result}</p>}
        <button className={btnGhost + ' mt-2'} onClick={() => copy(result)}>ফলাফল কপি করুন</button></Result>}
    </div>
  )
}

/* 40 ── শব্দ মাপক (আনুমানিক) ── */
export function SoundMeter() {
  const [on, setOn] = useState(false); const [db, setDb] = useState(0); const [peak, setPeak] = useState(0)
  const ctxRef = useRef<{ ctx: AudioContext; stream: MediaStream; raf: number } | null>(null)
  const stop = () => { const c = ctxRef.current; if (c) { cancelAnimationFrame(c.raf); c.stream.getTracks().forEach(t => t.stop()); c.ctx.close().catch(() => {}); ctxRef.current = null } setOn(false) }
  useEffect(() => stop, [])
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      const src = ctx.createMediaStreamSource(stream)
      const an = ctx.createAnalyser(); an.fftSize = 2048
      src.connect(an)
      const buf = new Float32Array(an.fftSize)
      const loop = () => {
        an.getFloatTimeDomainData(buf)
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
        const rms = Math.sqrt(sum / buf.length)
        const est = Math.max(0, Math.round(20 * Math.log10(rms + 0.00001) + 95))
        setDb(est); setPeak(p => Math.max(p, est))
        if (ctxRef.current) ctxRef.current.raf = requestAnimationFrame(loop)
      }
      ctxRef.current = { ctx, stream, raf: requestAnimationFrame(loop) }
      setPeak(0); setOn(true)
    } catch { setOn(false) }
  }
  const label = db < 30 ? 'প্রায় নীরব' : db < 50 ? 'শান্ত পরিবেশ' : db < 70 ? 'সাধারণ কথাবার্তা' : db < 85 ? 'কোলাহলপূর্ণ' : 'খুব জোরে — কানের জন্য ক্ষতিকর হতে পারে'
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="text-sm text-gray-500">মাইক্রোফোনে আশেপাশের শব্দের মাত্রা মাপুন। এটি <b>আনুমানিক</b> হিসাব — পেশাদার মিটারের মতো নির্ভুল নয়।</p>
      <p className="text-6xl font-extrabold tabular-nums" style={{ color: VIOLET }}>{bn(on ? db : 0)}<span className="text-2xl"> dB</span></p>
      <p className="font-bold">{on ? label : 'বন্ধ আছে'}</p>
      <div className="h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: Math.min(100, db) + '%', background: db > 85 ? '#dc2626' : db > 70 ? '#f59e0b' : '#059669' }} /></div>
      {peak > 0 && <p className="text-xs text-gray-400">সর্বোচ্চ: {bn(peak)} dB</p>}
      {!on ? <button className={btn} style={{ background: VIOLET }} onClick={start}>মাপ শুরু করুন</button>
        : <button className={btnGhost} onClick={stop}>বন্ধ করুন</button>}
    </div>
  )
}

/* 41 ── ডিভাইস তথ্য ── */
export function DeviceInfo() {
  const [bat, setBat] = useState('জানা যায়নি')
  useEffect(() => {
    const nav: any = navigator
    if (nav.getBattery) nav.getBattery().then((b: any) => {
      const upd = () => setBat(bn(Math.round(b.level * 100)) + '%' + (b.charging ? ' (চার্জ হচ্ছে)' : ''))
      upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd)
    }).catch(() => {})
  }, [])
  const nav: any = navigator
  const conn = nav.connection || {}
  const rows: [string, string][] = [
    ['স্ক্রিন', bn(window.screen.width) + ' × ' + bn(window.screen.height) + ' px'],
    ['পিক্সেল ঘনত্ব (DPR)', String(window.devicePixelRatio || 1)],
    ['ব্যাটারি', bat],
    ['নেটওয়ার্ক', (conn.effectiveType ? conn.effectiveType.toUpperCase() : 'অজানা') + (nav.onLine ? ' · অনলাইন' : ' · অফলাইন')],
    ['ডাউনলিংক গতি (আনুমানিক)', conn.downlink ? bn(conn.downlink) + ' Mbps' : 'অজানা'],
    ['ভাষা', nav.language || 'অজানা'],
    ['CPU কোর', nav.hardwareConcurrency ? bn(nav.hardwareConcurrency) + 'টি' : 'অজানা'],
    ['RAM (আনুমানিক)', nav.deviceMemory ? bn(nav.deviceMemory) + ' GB' : 'অজানা'],
    ['টাচ পয়েন্ট', bn(nav.maxTouchPoints || 0) + 'টি'],
    ['প্ল্যাটফর্ম', nav.platform || 'অজানা'],
  ]
  return (
    <div className={card}>
      {rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}
      <p className="text-xs text-gray-400 pt-1">তথ্য শুধু আপনার ডিভাইস থেকেই পড়া হয় — কোথাও পাঠানো হয় না।</p>
    </div>
  )
}

/* ════════ খেলা ও মজা ════════ */

/* 42 ── সংখ্যা অনুমান খেলা ── */
export function GuessGame() {
  const [target, setTarget] = useState(() => 1 + Math.floor(Math.random() * 100))
  const [g, setG] = useState(''); const [tries, setTries] = useState(0); const [hint, setHint] = useState('১ থেকে ১০০ এর মধ্যে একটি সংখ্যা ধরেছি!')
  const [best, setBest] = useLS('guess-best', 0)
  const guess = () => {
    const n = Number(g); if (!(n >= 1 && n <= 100)) return
    const t = tries + 1; setTries(t)
    if (n === target) { setHint('🎉 ঠিক ধরেছেন! ' + bn(t) + ' বারেই পেরেছেন!'); if (!best || t < best) setBest(t) }
    else setHint(n < target ? '⬆️ আরও বড় সংখ্যা ভাবুন' : '⬇️ আরও ছোট সংখ্যা ভাবুন')
    setG('')
  }
  const reset = () => { setTarget(1 + Math.floor(Math.random() * 100)); setTries(0); setHint('নতুন সংখ্যা ধরেছি — শুরু করুন!'); setG('') }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="font-bold">{hint}</p>
      <div className="flex gap-2 max-w-xs mx-auto">
        <input className={inp} type="number" value={g} onChange={e => setG(e.target.value)} onKeyDown={e => e.key === 'Enter' && guess()} placeholder="আপনার অনুমান" />
        <button className={btn} style={{ background: VIOLET }} onClick={guess}>বলুন</button>
      </div>
      <p className="text-sm text-gray-500">চেষ্টা: {bn(tries)} বার{best ? ' · সেরা: ' + bn(best) + ' বার' : ''}</p>
      <button className={btnGhost} onClick={reset}>নতুন খেলা</button>
    </div>
  )
}

/* 43 ── শব্দ গোঁজামিল ── */
const SCRAMBLE_WORDS: [string, string][] = [
  ['APPLE', 'একটি ফল'], ['BANANA', 'একটি ফল'], ['SCHOOL', 'পড়ার জায়গা'], ['WATER', 'পানীয়'], ['BOOK', 'পড়ার জিনিস'],
  ['আম', 'ফল'], ['কলা', 'ফল'], ['বই', 'পড়ার জিনিস'], ['কলম', 'লেখার জিনিস'], ['নদী', 'পানির ধারা'], ['মাছ', 'জলের প্রাণী'], ['ডিম', 'খাবার'], ['খাতা', 'লেখার বই'], ['লেবু', 'টক ফল'],
]
function graphemes(s: string): string[] {
  try { const seg = new (Intl as any).Segmenter('bn', { granularity: 'grapheme' }); return [...seg.segment(s)].map((x: any) => x.segment) } catch { return Array.from(s) }
}
export function WordScramble() {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * SCRAMBLE_WORDS.length))
  const [scr, setScr] = useState('')
  const [g, setG] = useState(''); const [msg, setMsg] = useState(''); const [score, setScore] = useState(0)
  const word = SCRAMBLE_WORDS[idx][0]
  const make = (i: number) => {
    const parts = graphemes(SCRAMBLE_WORDS[i][0])
    let out = [...parts]
    for (let k = 0; k < 8; k++) { const a = Math.floor(Math.random() * out.length), b = Math.floor(Math.random() * out.length);[out[a], out[b]] = [out[b], out[a]] }
    if (out.join('') === SCRAMBLE_WORDS[i][0] && parts.length > 1) out.reverse()
    setScr(out.join(' '))
  }
  useEffect(() => { make(idx) }, [idx])
  const check = () => {
    if (g.trim().toUpperCase() === word.toUpperCase() || g.trim() === word) { setScore(s => s + 1); setMsg('সঠিক! 🎉'); setTimeout(() => { setIdx(Math.floor(Math.random() * SCRAMBLE_WORDS.length)); setG(''); setMsg('') }, 800) }
    else setMsg('হয়নি — আবার চেষ্টা করুন')
  }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="text-sm text-gray-500">এলোমেলো অক্ষর সাজিয়ে আসল শব্দটি বানান। ইঙ্গিত: {SCRAMBLE_WORDS[idx][1]}</p>
      <p className="text-3xl font-extrabold tracking-widest py-2" style={{ color: VIOLET }}>{scr}</p>
      <div className="flex gap-2 max-w-xs mx-auto">
        <input className={inp} value={g} onChange={e => setG(e.target.value)} onKeyDown={e => e.key === 'Enter' && check()} placeholder="শব্দটি লিখুন" />
        <button className={btn} style={{ background: VIOLET }} onClick={check}>যাচাই</button>
      </div>
      {msg && <p className="font-bold">{msg}</p>}
      <p className="text-sm text-gray-500">স্কোর: {bn(score)}</p>
      <button className={btnGhost} onClick={() => setIdx(Math.floor(Math.random() * SCRAMBLE_WORDS.length))}>অন্য শব্দ</button>
    </div>
  )
}

/* 44 ── কাটাকুটি (টিক-ট্যাক-টো) ── */
export function TicTacToe() {
  const [b, setB] = useState<(string | null)[]>(Array(9).fill(null))
  const [score, setScore] = useState({ you: 0, cpu: 0, draw: 0 })
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
  const winner = (bd: (string | null)[]) => { for (const [x, y, z] of LINES) if (bd[x] && bd[x] === bd[y] && bd[x] === bd[z]) return bd[x]; return bd.every(Boolean) ? 'draw' : null }
  const w = winner(b)
  const cpuMove = (bd: (string | null)[]) => {
    const empty = bd.map((v, i) => v ? -1 : i).filter(i => i >= 0)
    if (!empty.length) return bd
    const tryLine = (mark: string) => { for (const L of LINES) { const vals = L.map(i => bd[i]); if (vals.filter(v => v === mark).length === 2 && vals.includes(null)) return L[vals.indexOf(null)] } return -1 }
    let pick = tryLine('O'); if (pick < 0) pick = tryLine('X'); if (pick < 0) pick = bd[4] === null ? 4 : empty[Math.floor(Math.random() * empty.length)]
    const nb = [...bd]; nb[pick] = 'O'; return nb
  }
  const play = (i: number) => {
    if (b[i] || w) return
    let nb = [...b]; nb[i] = 'X'
    if (!winner(nb)) nb = cpuMove(nb)
    const nw = winner(nb)
    setB(nb)
    if (nw === 'X') setScore(s => ({ ...s, you: s.you + 1 }))
    if (nw === 'O') setScore(s => ({ ...s, cpu: s.cpu + 1 }))
    if (nw === 'draw') setScore(s => ({ ...s, draw: s.draw + 1 }))
  }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="font-bold">{w === 'X' ? '🎉 আপনি জিতেছেন!' : w === 'O' ? 'কম্পিউটার জিতেছে — আবার চেষ্টা করুন!' : w === 'draw' ? 'ড্র হয়েছে!' : 'আপনি X — আপনার পালা'}</p>
      <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
        {b.map((v, i) => (
          <button key={i} className="h-16 rounded-2xl border-2 text-3xl font-extrabold bg-white" style={{ borderColor: v ? VIOLET + '55' : '#e2e8f0', color: v === 'X' ? VIOLET : '#dc2626' }} onClick={() => play(i)}>{v || ''}</button>
        ))}
      </div>
      <p className="text-sm text-gray-500">আপনি {bn(score.you)} · কম্পিউটার {bn(score.cpu)} · ড্র {bn(score.draw)}</p>
      <button className={btnGhost} onClick={() => setB(Array(9).fill(null))}>নতুন খেলা</button>
    </div>
  )
}

/* 45 ── কাগজ-কাঁচি-পাথর ── */
const RPS: [string, string][] = [['rock', '🪨 পাথর'], ['paper', '📄 কাগজ'], ['scissors', '✂️ কাঁচি']]
export function RpsGame() {
  const [score, setScore] = useState({ you: 0, cpu: 0 })
  const [last, setLast] = useState('')
  const play = (you: string) => {
    const cpu = RPS[Math.floor(Math.random() * 3)][0]
    const beats: Record<string, string> = { rock: 'scissors', scissors: 'paper', paper: 'rock' }
    const yn = RPS.find(r => r[0] === you)![1], cn = RPS.find(r => r[0] === cpu)![1]
    if (you === cpu) setLast(`দুজনেই ${yn} — ড্র!`)
    else if (beats[you] === cpu) { setScore(s => ({ ...s, you: s.you + 1 })); setLast(`${yn} বনাম ${cn} — আপনি জিতেছেন! 🎉`) }
    else { setScore(s => ({ ...s, cpu: s.cpu + 1 })); setLast(`${yn} বনাম ${cn} — কম্পিউটার জিতেছে`) }
  }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <div className="flex gap-2 justify-center">
        {RPS.map(([k, l]) => <button key={k} className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => play(k)}>{l}</button>)}
      </div>
      {last && <p className="font-bold">{last}</p>}
      <p className="text-sm text-gray-500">আপনি {bn(score.you)} · কম্পিউটার {bn(score.cpu)}</p>
    </div>
  )
}

/* 46 ── স্মৃতি মিল খেলা ── */
const MEMO = ['🍎', '🍌', '🍇', '🍓', '⚽', '🚗']
export function MemoryMatch() {
  const [deck, setDeck] = useState(() => [...MEMO, ...MEMO].map((e, i) => ({ e, id: i })).sort(() => Math.random() - 0.5))
  const [open, setOpen] = useState<number[]>([]); const [done, setDone] = useState<string[]>([])
  const [moves, setMoves] = useState(0); const lock = useRef(false)
  const tap = (i: number) => {
    if (lock.current || open.includes(i) || done.includes(deck[i].e)) return
    const no = [...open, i]; setOpen(no)
    if (no.length === 2) {
      setMoves(m => m + 1)
      if (deck[no[0]].e === deck[no[1]].e) { setDone(d => [...d, deck[i].e]); setOpen([]) }
      else { lock.current = true; setTimeout(() => { setOpen([]); lock.current = false }, 750) }
    }
  }
  const restart = () => { setDeck([...MEMO, ...MEMO].map((e, i) => ({ e, id: i })).sort(() => Math.random() - 0.5)); setOpen([]); setDone([]); setMoves(0) }
  return (
    <div className={card} style={{ textAlign: 'center' }}>
      <p className="text-sm text-gray-500">কার্ড উল্টে জোড়া মেলান — {bn(done.length)}/{bn(MEMO.length)} জোড়া · চাল {bn(moves)}টি</p>
      {done.length === MEMO.length && <p className="font-extrabold text-lg" style={{ color: VIOLET }}>🎉 সব মিলে গেছে! মাত্র {bn(moves)} চালে!</p>}
      <div className="grid grid-cols-4 gap-2 max-w-[300px] mx-auto">
        {deck.map((c, i) => {
          const show = open.includes(i) || done.includes(c.e)
          return <button key={c.id} className="h-16 rounded-2xl text-3xl border-2" style={{ background: show ? '#fff' : 'linear-gradient(150deg,#6349EB,#AF50FF)', borderColor: done.includes(c.e) ? '#059669' : '#e2e8f0' }} onClick={() => tap(i)}>{show ? c.e : ''}</button>
        })}
      </div>
      <button className={btnGhost} onClick={restart}>নতুন খেলা</button>
    </div>
  )
}

/* ════════ সময় ও তারিখ ════════ */

/* 47 ── মজার বয়স ── */
export function FunAge() {
  const [dob, setDob] = useState('')
  const [nowMs, setNowMs] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNowMs(Date.now()), 1000); return () => clearInterval(id) }, [])
  const birth = dob ? new Date(dob + 'T00:00').getTime() : 0
  const diff = birth ? nowMs - birth : 0
  const days = Math.floor(diff / 86400000)
  return (
    <div className={card}>
      <div><label className={lbl}>জন্ম তারিখ</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {birth > 0 && diff > 0 && <Result>
        <Big>আপনি বেঁচে আছেন {bn(days.toLocaleString('en-US'))} দিন!</Big>
        <Row k="মোট ঘণ্টা" v={bn(Math.floor(diff / 3600000).toLocaleString('en-US'))} />
        <Row k="মোট মিনিট" v={bn(Math.floor(diff / 60000).toLocaleString('en-US'))} />
        <Row k="মোট সেকেন্ড (লাইভ বাড়ছে)" v={bn(Math.floor(diff / 1000).toLocaleString('en-US'))} bold />
        <Row k="মোট সপ্তাহ" v={bn(Math.floor(days / 7).toLocaleString('en-US'))} />
        <Row k="আনুমানিক হৃদস্পন্দন (৭২/মিনিট)" v={bn(Math.round(diff / 60000 * 72).toLocaleString('en-US')) + ' বার'} />
      </Result>}
    </div>
  )
}

/* 48 ── তারিখের দিনের নাম ── */
export function WeekdayFinder() {
  const [date, setDate] = useState(todayStr())
  const d = date ? new Date(date + 'T00:00') : null
  const daysDiff = d ? Math.round((d.getTime() - new Date(todayStr() + 'T00:00').getTime()) / 86400000) : 0
  const hj = d ? hijri(d) : null
  return (
    <div className={card}>
      <div><label className={lbl}>যেকোনো তারিখ বাছুন</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      {d && hj && <Result><Big>{d.toLocaleDateString('bn-BD', { weekday: 'long' })}</Big>
        <Row k="তারিখ" v={d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })} bold />
        <Row k="হিজরি তারিখ" v={bn(hj.d) + ' ' + HIJRI_BN[hj.m - 1] + ' ' + bn(hj.y)} />
        <Row k="আজ থেকে" v={daysDiff === 0 ? 'আজই' : daysDiff > 0 ? bn(daysDiff) + ' দিন পরে' : bn(-daysDiff) + ' দিন আগে'} />
        <Row k="বছরের কততম দিন" v={bn(Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000)) + 'তম'} />
      </Result>}
    </div>
  )
}

/* ════════ রেজিস্ট্রি (চতুর্থ ধাপ) ════════ */
export const MORE_TOOLS_4: MiniTool[] = [
  { key: 'inflation', label: 'মূল্যস্ফীতি হিসাব', section: 'অর্থ ও হিসাব', Comp: InflationCalc },
  { key: 'wageot', label: 'মজুরি ও ওভারটাইম', section: 'অর্থ ও হিসাব', Comp: WageOt },
  { key: 'profitmargin', label: 'লাভ-ক্ষতি ও মার্জিন', section: 'অর্থ ও হিসাব', Comp: ProfitMargin },
  { key: 'cashcount', label: 'নোট গণনা (ক্যাশ)', section: 'অর্থ ও হিসাব', Comp: CashCounter },
  { key: 'partnership', label: 'অংশীদারি মুনাফা ভাগ', section: 'অর্থ ও হিসাব', Comp: Partnership },
  { key: 'loancompare', label: 'দুই ঋণের তুলনা', section: 'অর্থ ও হিসাব', Comp: LoanCompare },
  { key: 'receipt', label: 'সাধারণ রসিদ তৈরি', section: 'অর্থ ও হিসাব', Comp: ReceiptMaker },
  { key: 'revdiscount', label: 'ছাড় থেকে আসল দাম', section: 'অর্থ ও হিসাব', Comp: ReverseDiscount },
  { key: 'lcmhcf', label: 'লসাগু ও গসাগু', section: 'ক্যালকুলেটর', Comp: LcmHcf },
  { key: 'primetools', label: 'মৌলিক সংখ্যা', section: 'ক্যালকুলেটর', Comp: PrimeTools },
  { key: 'factperm', label: 'ফ্যাক্টোরিয়াল nPr nCr', section: 'ক্যালকুলেটর', Comp: FactPerm },
  { key: 'baseconv', label: 'সংখ্যার ভিত্তি রূপান্তর', section: 'ক্যালকুলেটর', Comp: BaseConv },
  { key: 'trianglecalc', label: 'ত্রিভুজ হিসাব', section: 'ক্যালকুলেটর', Comp: TriangleCalc },
  { key: 'geocalc', label: 'জ্যামিতি হিসাব', section: 'ক্যালকুলেটর', Comp: GeometryCalc },
  { key: 'quadratic', label: 'দ্বিঘাত সমীকরণ', section: 'ক্যালকুলেটর', Comp: Quadratic },
  { key: 'apseries', label: 'সমান্তর ধারার যোগফল', section: 'ক্যালকুলেটর', Comp: ApSeries },
  { key: 'pacecalc', label: 'দৌড়ের পেস হিসাব', section: 'স্বাস্থ্য', Comp: PaceCalc },
  { key: 'calburn', label: 'ক্যালরি পোড়ার হিসাব', section: 'স্বাস্থ্য', Comp: CalorieBurn },
  { key: 'weightdiary', label: 'ওজনের ডায়েরি', section: 'স্বাস্থ্য', Comp: WeightDiary },
  { key: 'quitsmoke', label: 'ধূমপান ছাড়ার হিসাব', section: 'স্বাস্থ্য', Comp: QuitSmoke },
  { key: 'eye2020', label: 'চোখের ব্যায়াম 20-20-20', section: 'স্বাস্থ্য', Comp: EyeExercise },
  { key: 'listconv', label: 'তালিকা রূপান্তর', section: 'লেখা ও টেক্সট', Comp: ListConvert },
  { key: 'uniquewords', label: 'অনন্য শব্দের তালিকা', section: 'লেখা ও টেক্সট', Comp: UniqueWords },
  { key: 'emojilib', label: 'ইমোজি লাইব্রেরি', section: 'লেখা ও টেক্সট', Comp: EmojiLib },
  { key: 'symbollib', label: 'প্রতীক লাইব্রেরি', section: 'লেখা ও টেক্সট', Comp: SymbolLib },
  { key: 'biodata', label: 'বায়োডাটা তৈরি', section: 'লেখা ও টেক্সট', Comp: BiodataMaker },
  { key: 'apptemplate', label: 'দরখাস্তের টেমপ্লেট', section: 'লেখা ও টেক্সট', Comp: AppTemplate },
  { key: 'studylog', label: 'পড়ার ঘণ্টার খাতা', section: 'পড়াশোনা', Comp: StudyLog },
  { key: 'namta', label: 'নামতা প্রশিক্ষক', section: 'পড়াশোনা', Comp: NamtaTrainer },
  { key: 'mentalmath', label: 'মানসিক গণিত ড্রিল', section: 'পড়াশোনা', Comp: MentalMath },
  { key: 'arabicletter', label: 'আরবি হরফ প্রশিক্ষক', section: 'পড়াশোনা', Comp: ArabicLetters },
  { key: 'engsent', label: 'দৈনন্দিন ইংরেজি বাক্য', section: 'পড়াশোনা', Comp: DailySentences },
  { key: 'surahinfo', label: 'সূরার তথ্য কার্ড', section: 'ইসলামিক টুলস', Comp: SurahInfo },
  { key: 'prophets', label: 'কুরআনের ২৫ নবী', section: 'ইসলামিক টুলস', Comp: Prophets25 },
  { key: 'ashara', label: 'আশারায়ে মুবাশশারা', section: 'ইসলামিক টুলস', Comp: AsharaList },
  { key: 'arabicnum', label: 'আরবি সংখ্যা প্রশিক্ষক', section: 'ইসলামিক টুলস', Comp: ArabicNumbers },
  { key: 'helpline', label: 'জাতীয় হেল্পলাইন', section: 'দৈনন্দিন', Comp: Helplines },
  { key: 'districtinfo', label: 'জেলার তথ্য (৬৪)', section: 'দৈনন্দিন', Comp: DistrictInfo },
  { key: 'passportpic', label: 'পাসপোর্ট ছবি তৈরি', section: 'দৈনন্দিন', Comp: PassportPhoto },
  { key: 'tripcost', label: 'যাত্রার খরচ হিসাব', section: 'দৈনন্দিন', Comp: TripCost },
  { key: 'qrscan', label: 'QR স্ক্যানার', section: 'ফোন ও সেন্সর', Comp: QrScanner },
  { key: 'soundmeter', label: 'শব্দ মাপক (আনুমানিক)', section: 'ফোন ও সেন্সর', Comp: SoundMeter },
  { key: 'deviceinfo', label: 'ডিভাইস তথ্য', section: 'ফোন ও সেন্সর', Comp: DeviceInfo },
  { key: 'guessgame', label: 'সংখ্যা অনুমান খেলা', section: 'খেলা ও মজা', Comp: GuessGame },
  { key: 'scramble', label: 'শব্দ গোঁজামিল খেলা', section: 'খেলা ও মজা', Comp: WordScramble },
  { key: 'tictactoe', label: 'কাটাকুটি খেলা', section: 'খেলা ও মজা', Comp: TicTacToe },
  { key: 'rpsgame', label: 'কাগজ-কাঁচি-পাথর', section: 'খেলা ও মজা', Comp: RpsGame },
  { key: 'memorygame', label: 'স্মৃতি মিল খেলা', section: 'খেলা ও মজা', Comp: MemoryMatch },
  { key: 'funage', label: 'মজার বয়স হিসাব', section: 'সময় ও তারিখ', Comp: FunAge },
  { key: 'weekdayof', label: 'তারিখের দিনের নাম', section: 'সময় ও তারিখ', Comp: WeekdayFinder },
]
