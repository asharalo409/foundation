import { useEffect, useMemo, useRef, useState } from 'react'
import { bn, inp, lbl, card, VIOLET, money, Num, Result, Big } from './MiniTools'
import type { MiniTool } from './MiniTools'
import { hijri, HIJRI_BN, districtLoc, getLoc } from './prayer'
import { DISTRICTS } from './districts'

/* আরও ৫০টি টুল (তৃতীয় ধাপ) — সব হিসাব সত্যিকারের: স্থানীয় গণনা,
   অথবা কি-ছাড়া ফ্রি API (CoinGecko / Open-Meteo / open.er-api)।
   আগের রেজিস্ট্রি ধরনেই, তাই সার্চ/পিন/সাজানো/ড্রিল-ডাউন স্বয়ংক্রিয়। */

function useLS<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const x = localStorage.getItem(key); return x ? JSON.parse(x) : init } catch { return init } })
  const set = (n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)) } catch {} }
  return [v, set] as const
}
const ta = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500 text-sm'
const btn = 'text-white rounded-xl py-2.5 px-4 font-bold text-sm'
const btnGhost = 'border rounded-xl py-2.5 px-4 font-bold text-sm'
const copy = (s: string) => { try { navigator.clipboard?.writeText(s) } catch {} }
const pct = (x: number, d = 1) => bn(x.toFixed(d)) + '%'
const num2 = (x: number) => bn(x.toLocaleString('en-US', { maximumFractionDigits: 2 }))

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3 text-sm border-b border-slate-50 py-1.5"><span className="text-gray-500">{k}</span><span className={bold ? 'font-extrabold text-slate-800' : 'font-semibold text-right'}>{v}</span></div>
}
function dl(href: string, name: string) {
  const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove()
}
function pickFile(set: (f: File) => void) {
  return (e: any) => { const f = e.target.files?.[0]; if (f) set(f) }
}
function loadImg(f: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(f) })
}

/* ════════ অর্থ ও হিসাব ════════ */

/* 1 ── DPS হিসাব ── */
export function DpsCalc() {
  const [m, setM] = useState(''); const [r, setR] = useState(''); const [y, setY] = useState('')
  const M = Number(m), R = Number(r), Y = Number(y), n = Math.round(Y * 12), mr = R / 1200
  const fv = M > 0 && n > 0 ? (mr > 0 ? M * ((Math.pow(1 + mr, n) - 1) / mr) * (1 + mr) : M * n) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="মাসিক কিস্তি (৳)" v={m} set={setM} /><Num label="সুদ হার (%/বছর)" v={r} set={setR} /><Num label="মেয়াদ (বছর)" v={y} set={setY} />
      </div>
      {fv > 0 && <Result><Big>মেয়াদ শেষে পাবেন {money(fv)}</Big>
        <p className="text-sm text-gray-600">নিজের জমা {money(M * n)} · লাভ {money(fv - M * n)}</p>
        <p className="text-xs text-gray-400">প্রতি মাসের শুরুতে কিস্তি ধরে হিসাব। ব্যাংকভেদে সামান্য কম-বেশি হতে পারে।</p></Result>}
    </div>
  )
}

/* 2 ── সঞ্চয়পত্রের লাভ (আনুমানিক) ── */
const SANCHAYA: Record<string, { rate: number; years: number; note: string }> = {
  '৫ বছর মেয়াদি বাংলাদেশ সঞ্চয়পত্র': { rate: 11.28, years: 5, note: 'মেয়াদ শেষে হার; মাঝে ভাঙালে কম পাওয়া যায়' },
  'পরিবার সঞ্চয়পত্র (৫ বছর)': { rate: 11.52, years: 5, note: 'মাসিক মুনাফাভিত্তিক আনুমানিক হার' },
  'পেনশন সঞ্চয়পত্র (৫ বছর)': { rate: 11.76, years: 5, note: 'পেনশনভোগীদের জন্য' },
  '৩ মাস অন্তর মুনাফা (৩ বছর)': { rate: 10.40, years: 3, note: 'তিন মাস পরপর মুনাফা' },
}
export function SanchayaCalc() {
  const [p, setP] = useState(''); const [kind, setKind] = useState(Object.keys(SANCHAYA)[0])
  const P = Number(p), s = SANCHAYA[kind]
  const monthly = P > 0 ? P * s.rate / 1200 : 0
  return (
    <div className={card}>
      <Num label="বিনিয়োগের পরিমাণ (৳)" v={p} set={setP} />
      <div><label className={lbl}>সঞ্চয়পত্রের ধরন</label>
        <select className={inp} value={kind} onChange={e => setKind(e.target.value)}>{Object.keys(SANCHAYA).map(k => <option key={k}>{k}</option>)}</select></div>
      {P > 0 && <Result><Big>আনুমানিক মুনাফা মাসে {money(monthly)}</Big>
        <p className="text-sm text-gray-600">{bn(s.years)} বছরে মোট মুনাফা প্রায় {money(monthly * 12 * s.years)} (হার {bn(s.rate)}%)</p>
        <p className="text-xs text-gray-400">{s.note}। এটি আনুমানিক হিসাব — উৎসে কর (সাধারণত ৫–১০%) কাটার আগের অঙ্ক। কেনার আগে জাতীয় সঞ্চয় অধিদপ্তরের সর্বশেষ হার যাচাই করুন।</p></Result>}
    </div>
  )
}

/* 3 ── রেমিট্যান্স হিসাব ── */
const REMIT_CUR = ['USD', 'SAR', 'AED', 'KWD', 'MYR', 'GBP', 'EUR', 'SGD', 'OMR', 'QAR']
export function RemitCalc() {
  const [amt, setAmt] = useState(''); const [cur, setCur] = useState('SAR'); const [rates, setRates] = useState<any>(null)
  const [manual, setManual] = useState(''); const [fail, setFail] = useState(false)
  useEffect(() => { fetch('https://open.er-api.com/v6/latest/USD').then(r => r.ok ? r.json() : Promise.reject(0)).then(j => j?.rates?.BDT ? setRates(j.rates) : setFail(true)).catch(() => setFail(true)) }, [])
  const live = rates ? rates.BDT / (rates[cur] || 1) : 0
  const rate = Number(manual) > 0 ? Number(manual) : live
  const A = Number(amt), base = A * rate, bonus = base * 0.025
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="পাঠানোর পরিমাণ" v={amt} set={setAmt} />
        <div><label className={lbl}>মুদ্রা</label><select className={inp} value={cur} onChange={e => setCur(e.target.value)}>{REMIT_CUR.map(c => <option key={c}>{c}</option>)}</select></div>
      </div>
      <Num label="ব্যাংকের রেট (৳) — ফাঁকা রাখলে লাইভ রেট" v={manual} set={setManual} />
      {!rates && !fail && <p className="text-sm text-gray-400">লাইভ রেট আনা হচ্ছে...</p>}
      {fail && <p className="text-sm text-amber-600">লাইভ রেট আনা যায়নি — ব্যাংকের রেট নিজে বসান।</p>}
      {A > 0 && rate > 0 && <Result><Big>মোট পাবেন {money(base + bonus)}</Big>
        <p className="text-sm text-gray-600">মূল অঙ্ক {money(base)} + সরকারি প্রণোদনা (২.৫%) {money(bonus)}</p>
        <p className="text-xs text-gray-400">রেট: ১ {cur} = ৳{bn(rate.toFixed(2))} · প্রণোদনা শুধু বৈধ (ব্যাংকিং) চ্যানেলে প্রযোজ্য।</p></Result>}
    </div>
  )
}

/* 4 ── ক্রিপ্টো দাম (লাইভ) ── */
const COINS = [['bitcoin', 'Bitcoin (BTC)'], ['ethereum', 'Ethereum (ETH)'], ['tether', 'Tether (USDT)']] as const
export function CryptoPrice() {
  const [data, setData] = useState<any>(null); const [bdt, setBdt] = useState(0); const [fail, setFail] = useState(false); const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState('bitcoin'); const [coinAmt, setCoinAmt] = useState('')
  function load() {
    setLoading(true); setFail(false)
    Promise.all([
      fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=usd&include_24hr_change=true').then(r => r.ok ? r.json() : Promise.reject(0)),
      fetch('https://open.er-api.com/v6/latest/USD').then(r => r.ok ? r.json() : Promise.reject(0)),
    ]).then(([c, f]) => { setData(c); setBdt(f?.rates?.BDT || 0) }).catch(() => setFail(true)).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])
  const priceBdt = data && bdt ? data[sel].usd * bdt : 0
  return (
    <div className={card}>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={load}>{loading ? 'আনা হচ্ছে...' : '↻ লাইভ দাম আনুন'}</button>
      {fail && <p className="text-sm text-red-600">দাম আনা যায়নি — ইন্টারনেট সংযোগ দেখুন।</p>}
      {data && bdt > 0 && <>
        <div className="space-y-1">
          {COINS.map(([id, label]) => { const ch = data[id].usd_24h_change || 0; return (
            <div key={id} className="flex justify-between items-center border-b border-slate-50 py-2">
              <span className="text-sm font-bold">{label}</span>
              <span className="text-right"><b>{money(data[id].usd * bdt)}</b><br /><span className="text-xs" style={{ color: ch >= 0 ? '#059669' : '#dc2626' }}>{ch >= 0 ? '▲' : '▼'} {pct(Math.abs(ch))} (২৪ ঘণ্টা)</span></span>
            </div>) })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className={lbl}>কয়েন বাছুন</label><select className={inp} value={sel} onChange={e => setSel(e.target.value)}>{COINS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></div>
          <Num label="কয়েনের পরিমাণ" v={coinAmt} set={setCoinAmt} step="any" />
        </div>
        {Number(coinAmt) > 0 && priceBdt > 0 && <Result><Big>{bn(coinAmt)} {sel === 'bitcoin' ? 'BTC' : sel === 'ethereum' ? 'ETH' : 'USDT'} ≈ {money(Number(coinAmt) * priceBdt)}</Big></Result>}
      </>}
      <p className="text-[11px] text-gray-400">লাইভ দাম: CoinGecko · ডলার রেট: open.er-api.com — ক্রিপ্টো দাম খুব ওঠানামা করে, বিনিয়োগে সতর্ক থাকুন।</p>
    </div>
  )
}

/* 5 ── যাকাতুল ফিতর হিসাব ── */
const FITR: Record<string, { kg: number; price: number }> = {
  'গম / আটা': { kg: 1.65, price: 50 }, 'যব': { kg: 3.3, price: 90 }, 'খেজুর': { kg: 3.3, price: 450 },
  'কিশমিশ': { kg: 3.3, price: 550 }, 'পনির': { kg: 3.3, price: 800 },
}
export function FitrCalc() {
  const [kind, setKind] = useState('গম / আটা'); const [price, setPrice] = useState('50'); const [kg, setKg] = useState('1.65'); const [mem, setMem] = useState('1')
  function choose(k: string) { setKind(k); setPrice(String(FITR[k].price)); setKg(String(FITR[k].kg)) }
  const per = Number(price) * Number(kg), total = per * Number(mem)
  return (
    <div className={card}>
      <div><label className={lbl}>প্রধান খাদ্য</label><select className={inp} value={kind} onChange={e => choose(e.target.value)}>{Object.keys(FITR).map(k => <option key={k}>{k}</option>)}</select></div>
      <div className="grid grid-cols-3 gap-2">
        <Num label="দাম (৳/কেজি)" v={price} set={setPrice} /><Num label="পরিমাণ (কেজি)" v={kg} set={setKg} /><Num label="সদস্য সংখ্যা" v={mem} set={setMem} />
      </div>
      {total > 0 && <Result><Big>মোট ফিতরা {money(total)}</Big><p className="text-sm text-gray-600">জনপ্রতি {money(per)} × {bn(mem)} জন</p></Result>}
      <p className="text-[11px] text-gray-400">দাম ও পরিমাণ বাজারের সঙ্গে মিলিয়ে বদলে নিন — প্রতি বছর ইসলামিক ফাউন্ডেশনের ঘোষিত অঙ্কই প্রধান ভিত্তি।</p>
    </div>
  )
}

/* 6 ── বাজেট প্ল্যানার (50/30/20) ── */
export function BudgetPlan() {
  const [inc, setInc] = useState(''); const [p1, setP1] = useState('50'); const [p2, setP2] = useState('30'); const [p3, setP3] = useState('20')
  const I = Number(inc), sum = Number(p1) + Number(p2) + Number(p3)
  return (
    <div className={card}>
      <Num label="মাসিক আয় (৳)" v={inc} set={setInc} />
      <div className="grid grid-cols-3 gap-2">
        <Num label="প্রয়োজন %" v={p1} set={setP1} /><Num label="ইচ্ছা %" v={p2} set={setP2} /><Num label="সঞ্চয় %" v={p3} set={setP3} />
      </div>
      {sum !== 100 && <p className="text-sm text-amber-600">তিনটি শতাংশের যোগফল ১০০ হতে হবে — এখন {bn(sum)}।</p>}
      {I > 0 && sum === 100 && <Result>
        <div className="space-y-1 text-left">
          <Row k="🏠 প্রয়োজন (বাসা, খাবার, বিল)" v={money(I * Number(p1) / 100)} bold />
          <Row k="🎈 ইচ্ছা (ঘোরাঘুরি, শখ)" v={money(I * Number(p2) / 100)} bold />
          <Row k="💰 সঞ্চয় ও বিনিয়োগ" v={money(I * Number(p3) / 100)} bold />
        </div>
        <p className="text-xs text-gray-500 pt-1">সঞ্চয়ের লক্ষ্য প্রতিদিন প্রায় {money(I * Number(p3) / 100 / 30)} করে।</p></Result>}
    </div>
  )
}

/* 7 ── কোনটা সাশ্রয়ী ── */
export function UnitPrice() {
  const [a, setA] = useState({ p: '', q: '' }); const [b, setB] = useState({ p: '', q: '' })
  const ua = Number(a.p) > 0 && Number(a.q) > 0 ? Number(a.p) / Number(a.q) : 0
  const ub = Number(b.p) > 0 && Number(b.q) > 0 ? Number(b.p) / Number(b.q) : 0
  const cheaper = ua && ub ? (ua < ub ? 'ক' : ub < ua ? 'খ' : '') : ''
  const save = ua && ub && ua !== ub ? Math.abs(ua - ub) / Math.max(ua, ub) * 100 : 0
  const side = (t: string, v: any, set: any, win: boolean) => (
    <div className="rounded-xl border p-3 space-y-2" style={win ? { borderColor: '#059669', background: '#05966908' } : {}}>
      <p className="font-extrabold text-sm">পণ্য {t} {win && <span className="text-emerald-600">✓ সাশ্রয়ী</span>}</p>
      <Num label="দাম (৳)" v={v.p} set={(x: string) => set({ ...v, p: x })} />
      <Num label="পরিমাণ (গ্রাম/মিলি/টি)" v={v.q} set={(x: string) => set({ ...v, q: x })} />
    </div>)
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">{side('ক', a, setA, cheaper === 'ক')}{side('খ', b, setB, cheaper === 'খ')}</div>
      {ua > 0 && <Row k="ক — প্রতি এককে" v={'৳' + bn(ua.toFixed(2))} />}
      {ub > 0 && <Row k="খ — প্রতি এককে" v={'৳' + bn(ub.toFixed(2))} />}
      {cheaper && <Result><Big>পণ্য {cheaper} কিনলে প্রতি এককে {pct(save)} সাশ্রয়</Big></Result>}
      <p className="text-[11px] text-gray-400">দুটি পণ্যের পরিমাণ একই এককে বসান (যেমন দুটোই গ্রামে)।</p>
    </div>
  )
}

/* ════════ ক্যালকুলেটর (গণিত) ════════ */

/* 8 ── বৈজ্ঞানিক ক্যালকুলেটর (নিজস্ব পার্সার, eval নয়) ── */
function sciEval(src: string): number {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/\s+/g, '')
  let i = 0
  const peek = () => s[i]
  function parseExpr(): number { let v = parseTerm(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = parseTerm(); v = op === '+' ? v + r : v - r } return v }
  function parseTerm(): number { let v = parsePow(); while (peek() === '*' || peek() === '/' || peek() === '%') { const op = s[i++]; const r = parsePow(); v = op === '*' ? v * r : op === '/' ? v / r : v % r } return v }
  function parsePow(): number { const b = parseUnary(); if (peek() === '^') { i++; return Math.pow(b, parsePow()) } return b }
  function parseUnary(): number { if (peek() === '-') { i++; return -parseUnary() } if (peek() === '+') { i++; return parseUnary() } return parseAtom() }
  function parseAtom(): number {
    if (peek() === '(') { i++; const v = parseExpr(); if (peek() === ')') i++; return v }
    const num = /^[0-9]*\.?[0-9]+/.exec(s.slice(i))
    if (num) { i += num[0].length; return Number(num[0]) }
    const fn = /^(sin|cos|tan|log|ln|sqrt|pi|e)/.exec(s.slice(i))
    if (fn) {
      i += fn[0].length
      if (fn[0] === 'pi') return Math.PI
      if (fn[0] === 'e') return Math.E
      const arg = parseAtom()
      const deg = (x: number) => x * Math.PI / 180
      if (fn[0] === 'sin') return Math.sin(deg(arg))
      if (fn[0] === 'cos') return Math.cos(deg(arg))
      if (fn[0] === 'tan') return Math.tan(deg(arg))
      if (fn[0] === 'log') return Math.log10(arg)
      if (fn[0] === 'ln') return Math.log(arg)
      return Math.sqrt(arg)
    }
    throw new Error('bad')
  }
  const v = parseExpr()
  if (i < s.length) throw new Error('bad')
  return v
}
export function SciCalc() {
  const [expr, setExpr] = useState(''); const [out, setOut] = useState('')
  const keys = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '^', '+', 'sin', 'cos', 'tan', '√', 'log', 'ln', 'π', 'x²']
  function press(k: string) {
    if (k === 'C') { setExpr(''); setOut(''); return }
    if (k === '⌫') { setExpr(expr.slice(0, -1)); return }
    if (k === '√') { setExpr(expr + 'sqrt('); return }
    if (k === 'x²') { setExpr(expr + '^2'); return }
    if (['sin', 'cos', 'tan', 'log', 'ln'].includes(k)) { setExpr(expr + k + '('); return }
    setExpr(expr + k)
  }
  function equals() {
    try { const v = sciEval(expr); setOut(bn(String(Math.round(v * 1e10) / 1e10))) }
    catch { setOut('ভুল লেখা — আবার দেখুন') }
  }
  return (
    <div className={card}>
      <input className={ta + ' text-right font-mono text-lg'} dir="ltr" value={expr} onChange={e => setExpr(e.target.value)} placeholder="যেমন: sin(30) + sqrt(16)" />
      {out && <Result><Big dir="ltr">{out}</Big></Result>}
      <div className="grid grid-cols-4 gap-1.5">
        {keys.map(k => <button key={k} type="button" onClick={() => press(k)} className="rounded-lg bg-slate-100 hover:bg-slate-200 py-2.5 font-bold text-sm">{k}</button>)}
      </div>
      <button type="button" className={btn + ' w-full'} style={{ background: VIOLET }} onClick={equals}>= হিসাব করুন</button>
      <p className="text-[11px] text-gray-400">sin/cos/tan ডিগ্রিতে হিসাব হয়। log = ১০-ভিত্তিক, ln = স্বাভাবিক।</p>
    </div>
  )
}

/* 9 ── ভগ্নাংশ হিসাব ── */
const gcd = (a: number, b: number): number => b === 0 ? Math.abs(a) : gcd(b, a % b)
export function FractionCalc() {
  const [a, setA] = useState({ n: '', d: '' }); const [b, setB] = useState({ n: '', d: '' }); const [op, setOp] = useState('+')
  const an = Number(a.n), ad = Number(a.d) || 1, bn2 = Number(b.n), bd = Number(b.d) || 1
  let rn = 0, rd = 1, ok = a.n !== '' && b.n !== ''
  if (ok) {
    if (op === '+') { rn = an * bd + bn2 * ad; rd = ad * bd }
    else if (op === '-') { rn = an * bd - bn2 * ad; rd = ad * bd }
    else if (op === '×') { rn = an * bn2; rd = ad * bd }
    else { rn = an * bd; rd = ad * bn2 }
    if (rd < 0) { rn = -rn; rd = -rd }
    const g = gcd(rn, rd) || 1; rn /= g; rd /= g
  }
  const whole = rd !== 0 && Math.abs(rn) >= rd && rn % rd !== 0 ? Math.trunc(rn / rd) : 0
  const side = (t: string, v: any, set: any) => (
    <div className="rounded-xl bg-slate-50 p-3 space-y-2 text-center">
      <p className="text-xs font-bold text-gray-500">ভগ্নাংশ {t}</p>
      <input className={inp + ' text-center'} type="number" value={v.n} onChange={e => set({ ...v, n: e.target.value })} placeholder="লব" />
      <div className="border-t-2 border-slate-400 mx-3" />
      <input className={inp + ' text-center'} type="number" value={v.d} onChange={e => set({ ...v, d: e.target.value })} placeholder="হর" />
    </div>)
  return (
    <div className={card}>
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
        {side('ক', a, setA)}
        <select className={inp + ' w-14 text-center font-extrabold'} value={op} onChange={e => setOp(e.target.value)}><option>+</option><option>-</option><option>×</option><option>÷</option></select>
        {side('খ', b, setB)}
      </div>
      {ok && rd !== 0 && <Result><Big>{bn(rn)}/{bn(rd)}</Big>
        <p className="text-sm text-gray-600">দশমিকে {bn((rn / rd).toFixed(4))}{whole !== 0 ? ` · মিশ্র: ${bn(whole)} পূর্ণ ${bn(Math.abs(rn) % rd)}/${bn(rd)}` : ''}</p></Result>}
      {ok && rd === 0 && <p className="text-sm text-red-600">শূন্য দিয়ে ভাগ করা যায় না।</p>}
    </div>
  )
}

/* 10 ── অনুপাত হিসাব ── */
export function RatioCalc() {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [total, setTotal] = useState('')
  const A = Number(a), B = Number(b), g = gcd(Math.round(A), Math.round(B)) || 1
  const T = Number(total)
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="প্রথম রাশি (ক)" v={a} set={setA} /><Num label="দ্বিতীয় রাশি (খ)" v={b} set={setB} /></div>
      {A > 0 && B > 0 && <Result><Big>সরল অনুপাত {bn(Math.round(A) / g)} : {bn(Math.round(B) / g)}</Big>
        <p className="text-sm text-gray-600">ক অংশ {bn((A / (A + B) * 100).toFixed(1))}% · খ অংশ {bn((B / (A + B) * 100).toFixed(1))}%</p></Result>}
      <Num label="মোট পরিমাণ ভাগ করতে (৳/সংখ্যা)" v={total} set={setTotal} />
      {T > 0 && A > 0 && B > 0 && <Result><p className="text-sm">ক পাবে <b>{num2(T * A / (A + B))}</b> · খ পাবে <b>{num2(T * B / (A + B))}</b></p></Result>}
    </div>
  )
}

/* 11 ── গড় / মধ্যক হিসাব ── */
export function StatsCalc() {
  const [txt, setTxt] = useState('')
  const clean = useMemo(() => txt.split(/[\s,،\n]+/).filter(x => x.trim() !== '').map(x => Number(x.replace(/[০-৯]/g, c => String('০১২৩৪৫৬৭৮৯'.indexOf(c))))).filter(x => !Number.isNaN(x)), [txt])
  const r = useMemo(() => {
    if (!clean.length) return null
    const sorted = [...clean].sort((x, y) => x - y)
    const sum = clean.reduce((s, x) => s + x, 0), mean = sum / clean.length
    const med = clean.length % 2 ? sorted[(clean.length - 1) / 2] : (sorted[clean.length / 2 - 1] + sorted[clean.length / 2]) / 2
    const freq = new Map<number, number>(); clean.forEach(x => freq.set(x, (freq.get(x) || 0) + 1))
    const maxF = Math.max(...freq.values()); const mode = [...freq.entries()].filter(([, f]) => f === maxF).map(([v]) => v)
    const sd = Math.sqrt(clean.reduce((s, x) => s + (x - mean) ** 2, 0) / clean.length)
    return { n: clean.length, sum, mean, med, mode, min: sorted[0], max: sorted[sorted.length - 1], sd }
  }, [clean])
  return (
    <div className={card}>
      <div><label className={lbl}>সংখ্যাগুলো লিখুন (কমা বা ফাঁক দিয়ে)</label>
        <textarea className={ta} rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="যেমন: ১০, ২০, ৩০, ৪০" /></div>
      {r && <Result><div className="text-left space-y-1">
        <Row k="গড় (Mean)" v={num2(r.mean)} bold /><Row k="মধ্যক (Median)" v={num2(r.med)} />
        <Row k="প্রচুরক (Mode)" v={r.mode.map(num2).join(', ')} /><Row k="যোগফল" v={num2(r.sum)} />
        <Row k="সংখ্যা মোট" v={bn(r.n)} /><Row k="সবচেয়ে ছোট / বড়" v={num2(r.min) + ' / ' + num2(r.max)} />
        <Row k="বিস্তার (Range)" v={num2(r.max - r.min)} /><Row k="আদর্শ বিচ্যুতি (SD)" v={num2(r.sd)} />
      </div></Result>}
    </div>
  )
}

/* 12 ── সংখ্যা থেকে কথা ── */
const EN1 = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const ENT = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
function enWords(n: number): string {
  if (n === 0) return 'zero'
  const two = (x: number) => x < 20 ? EN1[x] : ENT[Math.floor(x / 10)] + (x % 10 ? '-' + EN1[x % 10] : '')
  const three = (x: number) => (Math.floor(x / 100) ? EN1[Math.floor(x / 100)] + ' hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '')
  const parts: [number, string][] = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]
  let out = ''
  for (const [v, label] of parts) { const q = Math.floor(n / v); if (q) { out += three(q) + ' ' + label + ' '; n %= v } }
  return (out + three(n)).trim()
}
const BN99 = ['শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ', 'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই']
function bnWords(n: number): string {
  if (n === 0) return 'শূন্য'
  let out = ''
  const crore = Math.floor(n / 1e7); if (crore) { out += bnWords(crore) + ' কোটি '; n %= 1e7 }
  const lakh = Math.floor(n / 1e5); if (lakh) { out += BN99[lakh] + ' লক্ষ '; n %= 1e5 }
  const hajar = Math.floor(n / 1e3); if (hajar) { out += BN99[hajar] + ' হাজার '; n %= 1e3 }
  const shoto = Math.floor(n / 100); if (shoto) { out += (shoto === 1 ? 'একশো' : BN99[shoto] + 'শো') + ' '; n %= 100 }
  if (n) out += BN99[n]
  return out.trim()
}
export function NumWords() {
  const [v, setV] = useState('')
  const n = Math.floor(Math.abs(Number(v)))
  const ok = v !== '' && !Number.isNaN(n) && n <= 999999999999
  return (
    <div className={card}>
      <Num label="সংখ্যা (সর্বোচ্চ ৯৯৯ বিলিয়ন)" v={v} set={setV} />
      {ok && <Result><div className="text-left space-y-2">
        <div><p className="text-xs font-bold text-gray-400">বাংলা কথায়</p><p className="font-bold text-slate-800">{bnWords(n)}</p></div>
        <div><p className="text-xs font-bold text-gray-400">In English words</p><p className="font-bold text-slate-800 capitalize">{enWords(n)}</p></div>
      </div></Result>}
    </div>
  )
}

/* 13 ── বাংলা ↔ ইংরেজি সংখ্যা ── */
export function NumConv() {
  const [txt, setTxt] = useState('')
  const toBn = txt.replace(/[0-9]/g, c => '০১২৩৪৫৬৭৮৯'[Number(c)])
  const toEn = txt.replace(/[০-৯]/g, c => String('০১২৩৪৫৬৭৮৯'.indexOf(c)))
  return (
    <div className={card}>
      <div><label className={lbl}>লেখা বসান (ভিতরে সংখ্যা থাকলেও বদলে যাবে)</label>
        <textarea className={ta} rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="যেমন: আমার ২৫ বছর, ফোন 017..." /></div>
      {txt && <>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-gray-400 mb-1">বাংলা সংখ্যায়</p><p className="text-sm whitespace-pre-wrap">{toBn}</p>
          <button type="button" className={btnGhost + ' mt-2 text-xs'} onClick={() => copy(toBn)}>কপি করুন</button></div>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-gray-400 mb-1">English digits</p><p className="text-sm whitespace-pre-wrap" dir="ltr">{toEn}</p>
          <button type="button" className={btnGhost + ' mt-2 text-xs'} onClick={() => copy(toEn)}>কপি করুন</button></div>
      </>}
    </div>
  )
}

/* 14 ── রোমান সংখ্যা ── */
const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
function toRoman(n: number): string { let out = ''; for (const [v, s] of ROMAN) { while (n >= v) { out += s; n -= v } } return out }
function fromRoman(s: string): number | null {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
  let total = 0, prev = 0
  for (let i = s.length - 1; i >= 0; i--) { const v = map[s[i]]; if (!v) return null; total += v < prev ? -v : v; prev = v }
  return toRoman(total) === s ? total : null
}
export function RomanConv() {
  const [n, setN] = useState(''); const [r, setR] = useState('')
  const num = Number(n), rVal = r.trim() ? fromRoman(r.trim().toUpperCase()) : null
  return (
    <div className={card}>
      <Num label="সংখ্যা (১–৩৯৯৯)" v={n} set={setN} />
      {num >= 1 && num <= 3999 && <Result><Big dir="ltr">{toRoman(Math.floor(num))}</Big></Result>}
      <div className="border-t border-slate-100 pt-2">
        <label className={lbl}>রোমান থেকে সংখ্যা</label>
        <input className={inp + ' font-mono'} dir="ltr" value={r} onChange={e => setR(e.target.value)} placeholder="যেমন: MCMXCIV" />
        {r.trim() && (rVal ? <p className="text-sm mt-2">= <b>{bn(rVal)}</b></p> : <p className="text-sm text-red-600 mt-2">সঠিক রোমান সংখ্যা নয়।</p>)}
      </div>
    </div>
  )
}

/* ════════ স্বাস্থ্য ════════ */

/* 15 ── শরীরের চর্বির % (US Navy) ── */
export function BodyFat() {
  const [sex, setSex] = useState('m'); const [h, setH] = useState(''); const [neck, setNeck] = useState(''); const [waist, setWaist] = useState(''); const [hip, setHip] = useState('')
  const H = Number(h), N = Number(neck), W = Number(waist), HP = Number(hip)
  let bf = 0
  if (H > 0 && N > 0 && W > N) {
    if (sex === 'm') { const d = 1.0324 - 0.19077 * Math.log10(W - N) + 0.15456 * Math.log10(H); bf = 495 / d - 450 }
    else if (HP > 0 && W + HP > N) { const d = 1.29579 - 0.35004 * Math.log10(W + HP - N) + 0.22100 * Math.log10(H); bf = 495 / d - 450 }
  }
  const cat = bf <= 0 ? '' : sex === 'm' ? (bf < 6 ? 'খুব কম' : bf < 14 ? 'ক্রীড়াবিদ পর্যায়' : bf < 18 ? 'ফিট' : bf < 25 ? 'মাঝারি' : 'বেশি') : (bf < 14 ? 'খুব কম' : bf < 21 ? 'ক্রীড়াবিদ পর্যায়' : bf < 25 ? 'ফিট' : bf < 32 ? 'মাঝারি' : 'বেশি')
  return (
    <div className={card}>
      <div><label className={lbl}>লিঙ্গ</label><select className={inp} value={sex} onChange={e => setSex(e.target.value)}><option value="m">পুরুষ</option><option value="f">নারী</option></select></div>
      <div className="grid grid-cols-2 gap-2">
        <Num label="উচ্চতা (সেমি)" v={h} set={setH} /><Num label="ঘাড়ের মাপ (সেমি)" v={neck} set={setNeck} />
        <Num label="কোমরের মাপ (সেমি)" v={waist} set={setWaist} />
        {sex === 'f' && <Num label="নিতম্বের মাপ (সেমি)" v={hip} set={setHip} />}
      </div>
      {bf > 0 && bf < 70 && <Result><Big>শরীরের চর্বি প্রায় {pct(bf)}</Big><p className="text-sm text-gray-600">অবস্থা: {cat}</p></Result>}
      <p className="text-[11px] text-gray-400">US Navy পদ্ধতির আনুমানিক হিসাব — সঠিক মানের জন্য চিকিৎসকের পরীক্ষা লাগে।</p>
    </div>
  )
}

/* 16 ── আদর্শ ওজন (Devine) ── */
export function IdealWeight() {
  const [sex, setSex] = useState('m'); const [h, setH] = useState('')
  const H = Number(h), inches = H / 2.54, over = inches - 60
  const devine = H > 0 ? (sex === 'm' ? 50 : 45.5) + 2.3 * over : 0
  const lo = 18.5 * (H / 100) ** 2, hi = 24.9 * (H / 100) ** 2
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>লিঙ্গ</label><select className={inp} value={sex} onChange={e => setSex(e.target.value)}><option value="m">পুরুষ</option><option value="f">নারী</option></select></div>
        <Num label="উচ্চতা (সেমি)" v={h} set={setH} />
      </div>
      {H > 0 && <Result><Big>আদর্শ ওজন প্রায় {bn(devine.toFixed(1))} কেজি</Big>
        <p className="text-sm text-gray-600">স্বাস্থ্যকর BMI সীমা অনুযায়ী: {bn(lo.toFixed(1))} – {bn(hi.toFixed(1))} কেজি</p></Result>}
      <p className="text-[11px] text-gray-400">Devine সূত্র ও BMI সীমার সাধারণ হিসাব — ব্যক্তিভেদে ভিন্ন হতে পারে।</p>
    </div>
  )
}

/* 17 ── রক্তের চিনি রূপান্তর ── */
export function SugarConv() {
  const [v, setV] = useState(''); const [unit, setUnit] = useState('mg'); const [when, setWhen] = useState('fast')
  const V = Number(v), mg = unit === 'mg' ? V : V * 18, mmol = unit === 'mg' ? V / 18 : V
  let hint = ''
  if (V > 0) {
    if (when === 'fast') hint = mg < 70 ? 'কম — চিকিৎসকের পরামর্শ নিন' : mg < 100 ? 'স্বাভাবিক (খালি পেটে)' : mg < 126 ? 'প্রি-ডায়াবেটিস সীমায়' : 'ডায়াবেটিসের সীমায় — পরীক্ষা করান'
    else hint = mg < 140 ? 'স্বাভাবিক (খাওয়ার পরে)' : mg < 200 ? 'প্রি-ডায়াবেটিস সীমায়' : 'ডায়াবেটিসের সীমায় — পরীক্ষা করান'
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="মান" v={v} set={setV} step="any" />
        <div><label className={lbl}>একক</label><select className={inp} value={unit} onChange={e => setUnit(e.target.value)}><option value="mg">mg/dL (বাংলাদেশে প্রচলিত)</option><option value="mmol">mmol/L</option></select></div>
      </div>
      <div><label className={lbl}>কখনকার মাপ</label><select className={inp} value={when} onChange={e => setWhen(e.target.value)}><option value="fast">খালি পেটে (Fasting)</option><option value="after">খাওয়ার ২ ঘণ্টা পরে</option></select></div>
      {V > 0 && <Result><Big>{bn(mg.toFixed(0))} mg/dL = {bn(mmol.toFixed(1))} mmol/L</Big><p className="text-sm text-gray-600">{hint}</p></Result>}
      <p className="text-[11px] text-gray-400">এটি সাধারণ ধারণা মাত্র — রোগ নির্ণয়ের জন্য ল্যাব পরীক্ষা ও চিকিৎসকই ভরসা।</p>
    </div>
  )
}

/* 18 ── শিশুর টিকার তালিকা (বাংলাদেশ EPI) ── */
const EPI: { name: string; wk: number; note: string }[] = [
  { name: 'BCG (যক্ষ্মা)', wk: 0, note: 'জন্মের পরপরই' },
  { name: 'OPV-০ (পোলিও)', wk: 0, note: 'জন্মের পরপরই' },
  { name: 'পেন্টাভ্যালেন্ট-১ + OPV-১ + PCV-১', wk: 6, note: 'ডিপথেরিয়া, হুপিং কাশি, টিটেনাস, হেপাটাইটিস-বি, হিব' },
  { name: 'পেন্টাভ্যালেন্ট-২ + OPV-২ + PCV-২', wk: 10, note: '' },
  { name: 'পেন্টাভ্যালেন্ট-৩ + OPV-৩ + PCV-৩ + IPV', wk: 14, note: '' },
  { name: 'MR-১ (হাম-রুবেলা)', wk: 39, note: '৯ মাস পূর্ণ হলে' },
  { name: 'MR-২ (হাম-রুবেলা)', wk: 65, note: '১৫ মাস পূর্ণ হলে' },
]
export function EpiSchedule() {
  const [dob, setDob] = useState('')
  const b = dob ? new Date(dob + 'T00:00:00') : null
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const fmt = (d: Date) => d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className={card}>
      <div><label className={lbl}>শিশুর জন্ম তারিখ</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {b && !isNaN(b.getTime()) && <div className="space-y-1">
        {EPI.map(v => {
          const due = new Date(b.getTime() + v.wk * 7 * 86400000)
          const done = due < now
          return <div key={v.name} className="flex justify-between gap-2 border-b border-slate-50 py-2">
            <span><b className="text-sm block">{v.name}</b>{v.note && <span className="text-xs text-gray-400">{v.note}</span>}</span>
            <span className="text-right shrink-0"><span className="text-sm font-semibold block">{fmt(due)}</span>
              <span className="text-xs font-bold" style={{ color: done ? '#059669' : '#d97706' }}>{done ? 'সময় হয়ে গেছে' : 'আসন্ন'}</span></span>
          </div>
        })}
      </div>}
      <p className="text-[11px] text-gray-400">বাংলাদেশের সম্প্রসারিত টিকাদান কর্মসূচি (EPI) অনুযায়ী সাধারণ সূচি — কেন্দ্রে গিয়ে টিকার কার্ডে মিলিয়ে নিন; সূচি বদলাতে পারে।</p>
    </div>
  )
}

/* 19 ── শ্বাসের ব্যায়াম (4-4-6, শব্দ ছাড়া) ── */
export function BreathingGuide() {
  const [run, setRun] = useState(false); const [phase, setPhase] = useState<'in' | 'hold' | 'out'>('in'); const [left, setLeft] = useState(4); const [cycles, setCycles] = useState(0)
  const ref = useRef({ phase: 'in' as 'in' | 'hold' | 'out', left: 4 })
  useEffect(() => {
    if (!run) return
    const id = setInterval(() => {
      const r = ref.current
      r.left -= 1
      if (r.left <= 0) {
        if (r.phase === 'in') { r.phase = 'hold'; r.left = 4 }
        else if (r.phase === 'hold') { r.phase = 'out'; r.left = 6 }
        else { r.phase = 'in'; r.left = 4; setCycles(c => c + 1) }
      }
      setPhase(r.phase); setLeft(r.left)
    }, 1000)
    return () => clearInterval(id)
  }, [run])
  function toggle() {
    if (!run) { ref.current = { phase: 'in', left: 4 }; setPhase('in'); setLeft(4) }
    setRun(!run)
  }
  const scale = phase === 'in' ? 1.35 : phase === 'hold' ? 1.35 : 0.85
  const label = phase === 'in' ? 'শ্বাস নিন' : phase === 'hold' ? 'ধরে রাখুন' : 'শ্বাস ছাড়ুন'
  return (
    <div className={card + ' text-center'}>
      <div className="flex items-center justify-center py-6">
        <div className="rounded-full flex items-center justify-center text-white font-extrabold shadow-lg"
          style={{ width: 150, height: 150, background: 'linear-gradient(150deg,#8B66FF,#6349EB)', transform: `scale(${run ? scale : 1})`, transition: `transform ${phase === 'in' ? 3.8 : phase === 'out' ? 5.8 : 0.4}s ease-in-out` }}>
          {run ? label : 'শান্ত হোন'}
        </div>
      </div>
      {run && <p className="text-2xl font-extrabold" style={{ color: VIOLET }}>{bn(left)}</p>}
      <p className="text-sm text-gray-500">সম্পূর্ণ চক্র: {bn(cycles)} টি · ধাপ: ৪ সেকেন্ড নিন → ৪ সেকেন্ড রাখুন → ৬ সেকেন্ড ছাড়ুন</p>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={toggle}>{run ? 'থামান' : 'শুরু করুন'}</button>
      <p className="text-[11px] text-gray-400">মাথা ঘোরালে থামিয়ে স্বাভাবিক শ্বাস নিন।</p>
    </div>
  )
}

/* ════════ লেখা ও টেক্সট ════════ */

/* 20 ── লাইন সাজানো ── */
export function SortLines() {
  const [txt, setTxt] = useState(''); const [mode, setMode] = useState('az')
  const lines = txt.split('\n').filter(l => l.trim() !== '')
  let out = [...lines]
  if (mode === 'az') out.sort((a, b) => a.localeCompare(b, 'bn'))
  else if (mode === 'za') out.sort((a, b) => b.localeCompare(a, 'bn'))
  else if (mode === 'short') out.sort((a, b) => a.length - b.length)
  else if (mode === 'long') out.sort((a, b) => b.length - a.length)
  const joined = out.join('\n')
  return (
    <div className={card}>
      <textarea className={ta} rows={4} value={txt} onChange={e => setTxt(e.target.value)} placeholder="প্রতি লাইনে একটি করে নাম/আইটেম লিখুন" />
      <div className="flex gap-2 flex-wrap">
        {[['az', 'ক → শেষ (A–Z)'], ['za', 'শেষ → ক (Z–A)'], ['short', 'ছোট থেকে বড়'], ['long', 'বড় থেকে ছোট']].map(([m, l]) => (
          <button key={m} type="button" onClick={() => setMode(m)} className="px-3 py-2 rounded-full text-xs font-bold border"
            style={mode === m ? { background: VIOLET, color: '#fff', borderColor: VIOLET } : { color: VIOLET }}>{l}</button>))}
      </div>
      {lines.length > 0 && <div className="rounded-xl bg-slate-50 p-3">
        <p className="text-xs font-bold text-gray-400 mb-1">সাজানো ({bn(lines.length)} লাইন)</p>
        <pre className="text-sm whitespace-pre-wrap font-sans">{joined}</pre>
        <button type="button" className={btnGhost + ' mt-2 text-xs'} onClick={() => copy(joined)}>কপি করুন</button></div>}
    </div>
  )
}

/* 21 ── লেখা পরিষ্কার ── */
export function CleanText() {
  const [txt, setTxt] = useState(''); const [spaces, setSpaces] = useState(true); const [blank, setBlank] = useState(true); const [trim, setTrim] = useState(true)
  let out = txt
  if (trim) out = out.split('\n').map(l => l.replace(/[\s\u00A0]+$/g, '')).join('\n')
  if (spaces) out = out.replace(/[ \t\u00A0]+/g, ' ')
  if (blank) out = out.replace(/\n{3,}/g, '\n\n')
  out = out.trim()
  return (
    <div className={card}>
      <textarea className={ta} rows={4} value={txt} onChange={e => setTxt(e.target.value)} placeholder="অগোছালো লেখা এখানে বসান" />
      <div className="flex gap-3 flex-wrap text-sm">
        {([[spaces, setSpaces, 'বাড়তি ফাঁক একটা করা'], [blank, setBlank, 'বাড়তি খালি লাইন বাদ'], [trim, setTrim, 'লাইনের শেষের ফাঁক বাদ']] as const).map(([v, set, l], i) => (
          <label key={i} className="flex items-center gap-1.5"><input type="checkbox" checked={v} onChange={e => set(e.target.checked)} className="accent-violet-600 w-4 h-4" />{l}</label>))}
      </div>
      {txt && <div className="rounded-xl bg-slate-50 p-3">
        <p className="text-xs font-bold text-gray-400 mb-1">পরিষ্কার লেখা · {bn(txt.length)} → {bn(out.length)} অক্ষর</p>
        <pre className="text-sm whitespace-pre-wrap font-sans">{out}</pre>
        <button type="button" className={btnGhost + ' mt-2 text-xs'} onClick={() => copy(out)}>কপি করুন</button></div>}
    </div>
  )
}

/* 22 ── খুঁজে বদলান ── */
export function FindReplace() {
  const [txt, setTxt] = useState(''); const [find, setFind] = useState(''); const [rep, setRep] = useState(''); const [cs, setCs] = useState(false)
  const count = find ? (cs ? txt.split(find).length - 1 : txt.toLowerCase().split(find.toLowerCase()).length - 1) : 0
  function doReplace() {
    if (!find) return
    if (cs) setTxt(txt.split(find).join(rep))
    else setTxt(txt.replace(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), rep))
  }
  return (
    <div className={card}>
      <textarea className={ta} rows={4} value={txt} onChange={e => setTxt(e.target.value)} placeholder="মূল লেখা" />
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>যা খুঁজবেন</label><input className={inp} value={find} onChange={e => setFind(e.target.value)} /></div>
        <div><label className={lbl}>যা বসাবেন</label><input className={inp} value={rep} onChange={e => setRep(e.target.value)} /></div>
      </div>
      <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={cs} onChange={e => setCs(e.target.checked)} className="accent-violet-600 w-4 h-4" />বড়/ছোট হাতের অক্ষর মেলাতে হবে (case-sensitive)</label>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={doReplace}>সব বদলান</button>
        {find && <span className="text-sm text-gray-500">মিলেছে {bn(Math.max(count, 0))} জায়গায়</span>}
      </div>
    </div>
  )
}

/* 23 ── অক্ষরের ফ্রিকোয়েন্সি ── */
export function CharFreq() {
  const [txt, setTxt] = useState('')
  const rows = useMemo(() => {
    const freq = new Map<string, number>()
    for (const ch of txt.replace(/\s/g, '')) freq.set(ch, (freq.get(ch) || 0) + 1)
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)
  }, [txt])
  const max = rows[0]?.[1] || 1
  return (
    <div className={card}>
      <textarea className={ta} rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="লেখা বসান — কোন অক্ষর কতবার এসেছে দেখুন" />
      {rows.length > 0 && <div className="space-y-1.5">
        {rows.map(([ch, c]) => (
          <div key={ch} className="flex items-center gap-2">
            <span className="w-8 text-center font-extrabold rounded bg-slate-100 py-1">{ch}</span>
            <div className="flex-1 h-4 rounded bg-slate-100 overflow-hidden"><div className="h-full" style={{ width: (c / max * 100) + '%', background: VIOLET }} /></div>
            <span className="w-10 text-right text-sm font-bold">{bn(c)}</span>
          </div>))}
      </div>}
    </div>
  )
}

/* 24 ── পাসওয়ার্ডের শক্তি পরীক্ষা ── */
export function PassStrength() {
  const [pw, setPw] = useState('')
  let score = 0; const tips: string[] = []
  if (pw.length >= 8) score++; else if (pw) tips.push('কমপক্ষে ৮ অক্ষর করুন')
  if (pw.length >= 12) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++; else if (pw) tips.push('ছোট ও বড় হাতের অক্ষর মেশান')
  if (/[0-9]/.test(pw)) score++; else if (pw) tips.push('সংখ্যা যোগ করুন')
  if (/[^A-Za-z0-9]/.test(pw)) score++; else if (pw) tips.push('@ # $ এর মতো চিহ্ন যোগ করুন')
  if (/(.)\1\1/.test(pw) || /1234|abcd|password|qwerty/i.test(pw)) { score = Math.max(0, score - 1); tips.push('সহজে অনুমানযোগ্য ধরন (1234, একই অক্ষর বারবার) এড়ান') }
  const labels = ['খুব দুর্বল', 'দুর্বল', 'মাঝারি', 'ভালো', 'শক্তিশালী', 'খুব শক্তিশালী']
  const colors = ['#dc2626', '#ea580c', '#d97706', '#65a30d', '#059669', '#047857']
  return (
    <div className={card}>
      <div><label className={lbl}>পরীক্ষা করতে পাসওয়ার্ড লিখুন (কোথাও পাঠানো হয় না)</label>
        <input className={inp + ' font-mono'} dir="ltr" type="text" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••" /></div>
      {pw && <>
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full transition-all" style={{ width: (score / 5 * 100) + '%', background: colors[score] }} /></div>
        <p className="font-extrabold" style={{ color: colors[score] }}>{labels[score]} · {bn(pw.length)} অক্ষর</p>
        {tips.map(t => <p key={t} className="text-sm text-gray-500">• {t}</p>)}
      </>}
      <p className="text-[11px] text-gray-400">হিসাব শুধু আপনার ফোনেই হয় — পাসওয়ার্ড কোথাও সংরক্ষণ বা পাঠানো হয় না।</p>
    </div>
  )
}

/* 25 ── হ্যাশ তৈরি (SHA) ── */
export function HashTool() {
  const [txt, setTxt] = useState(''); const [out, setOut] = useState<{ a: string; b: string } | null>(null); const [busy, setBusy] = useState(false)
  async function gen() {
    if (!window.crypto?.subtle) { setOut({ a: 'এই পরিবেশে পাওয়া যাচ্ছে না (HTTPS লাগে)', b: '' }); return }
    setBusy(true)
    const enc = new TextEncoder().encode(txt)
    const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('')
    const [a, b] = await Promise.all([crypto.subtle.digest('SHA-1', enc), crypto.subtle.digest('SHA-256', enc)])
    setOut({ a: hex(a), b: hex(b) }); setBusy(false)
  }
  return (
    <div className={card}>
      <textarea className={ta} rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="যেকোনো লেখা" />
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={gen}>{busy ? 'হচ্ছে...' : 'হ্যাশ তৈরি করুন'}</button>
      {out && <div className="space-y-2">
        {([['SHA-1', out.a], ['SHA-256', out.b]] as const).map(([l, v]) => v && (
          <div key={l} className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-bold text-gray-400">{l}</p>
            <p className="text-xs font-mono break-all" dir="ltr">{v}</p>
            <button type="button" className={btnGhost + ' mt-1.5 text-xs'} onClick={() => copy(v)}>কপি করুন</button>
          </div>))}
      </div>}
    </div>
  )
}

/* 26 ── ন্যাটো বর্ণমালা ── */
const NATO: Record<string, string> = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu', '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine' }
export function NatoTool() {
  const [txt, setTxt] = useState('')
  const out = txt.toUpperCase().split('').map(c => NATO[c] || (c === ' ' ? '·' : c)).join(' ')
  return (
    <div className={card}>
      <div><label className={lbl}>ইংরেজি লেখা / কোড</label><input className={inp + ' font-mono'} dir="ltr" value={txt} onChange={e => setTxt(e.target.value)} placeholder="যেমন: TASEEN 01" /></div>
      {txt && <Result><p className="font-bold text-slate-800" dir="ltr">{out}</p>
        <button type="button" className={btnGhost + ' mt-2 text-xs'} onClick={() => copy(out)}>কপি করুন</button></Result>}
      <p className="text-[11px] text-gray-400">ফোনে নাম/কোড ভুল শোনা এড়াতে আন্তর্জাতিক ন্যাটো ধ্বনিমালা ব্যবহার হয়।</p>
    </div>
  )
}

/* ════════ ছবি ও মিডিয়া ════════ */
const fileInp = 'w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-violet-100 file:text-violet-700 file:font-bold'

/* 27 ── ছবি ছোট করা ── */
export function ImgResize() {
  const [f, setF] = useState<File | null>(null); const [maxW, setMaxW] = useState('800'); const [q, setQ] = useState('0.8'); const [out, setOut] = useState<{ url: string; kb: number } | null>(null)
  async function go() {
    if (!f) return
    const img = await loadImg(f)
    const scale = Math.min(1, Number(maxW) / img.naturalWidth)
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    c.toBlob(b => { if (b) setOut({ url: URL.createObjectURL(b), kb: Math.round(b.size / 1024) }) }, 'image/jpeg', Number(q))
  }
  return (
    <div className={card}>
      <input type="file" accept="image/*" className={fileInp} onChange={pickFile(setF)} />
      {f && <p className="text-sm text-gray-500">আসল সাইজ: {bn((f.size / 1024).toFixed(0))} KB</p>}
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>সর্বোচ্চ প্রস্থ</label><select className={inp} value={maxW} onChange={e => setMaxW(e.target.value)}><option value="480">৪৮০ px</option><option value="800">৮০০ px</option><option value="1024">১০২৪ px</option><option value="99999">আসল</option></select></div>
        <div><label className={lbl}>মান (কোয়ালিটি): {bn(Math.round(Number(q) * 100))}%</label><input type="range" min="0.3" max="1" step="0.05" value={q} onChange={e => setQ(e.target.value)} className="w-full accent-violet-600" /></div>
      </div>
      <button type="button" className={btn} style={{ background: VIOLET }} disabled={!f} onClick={go}>ছোট করুন</button>
      {out && <div className="space-y-2">
        <img src={out.url} alt="" className="rounded-xl w-full" />
        <p className="text-sm font-bold">নতুন সাইজ: {bn(out.kb)} KB</p>
        <button type="button" className={btnGhost} onClick={() => dl(out.url, 'chhoto-chhobi.jpg')}>⬇ ডাউনলোড</button>
      </div>}
      <p className="text-[11px] text-gray-400">ছবি কোথাও আপলোড হয় না — সব কাজ আপনার ফোনেই।</p>
    </div>
  )
}

/* 28 ── ছবির ফিল্টার ── */
export function ImgFilter() {
  const [f, setF] = useState<File | null>(null); const [filter, setFilter] = useState('none'); const [out, setOut] = useState('')
  async function apply(name: string) {
    setFilter(name)
    if (!f) return
    const img = await loadImg(f)
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const ctx = c.getContext('2d')!
    ctx.filter = name === 'bw' ? 'grayscale(1)' : name === 'sepia' ? 'sepia(0.8)' : name === 'bright' ? 'brightness(1.25) contrast(1.05)' : name === 'invert' ? 'invert(1)' : name === 'vivid' ? 'saturate(1.6)' : 'none'
    ctx.drawImage(img, 0, 0)
    setOut(c.toDataURL('image/jpeg', 0.9))
  }
  return (
    <div className={card}>
      <input type="file" accept="image/*" className={fileInp} onChange={e => { const file = e.target.files?.[0]; if (file) { setF(file); setOut('') } }} />
      <div className="flex gap-2 flex-wrap">
        {[['none', 'আসল'], ['bw', 'সাদা-কালো'], ['sepia', 'সেপিয়া'], ['bright', 'উজ্জ্বল'], ['vivid', 'ঝলমলে রঙ'], ['invert', 'উল্টো রঙ']].map(([k, l]) => (
          <button key={k} type="button" disabled={!f} onClick={() => apply(k)} className="px-3 py-2 rounded-full text-xs font-bold border disabled:opacity-40"
            style={filter === k ? { background: VIOLET, color: '#fff', borderColor: VIOLET } : { color: VIOLET }}>{l}</button>))}
      </div>
      {out && <div className="space-y-2"><img src={out} alt="" className="rounded-xl w-full" />
        <button type="button" className={btnGhost} onClick={() => dl(out, 'filter-chhobi.jpg')}>⬇ ডাউনলোড</button></div>}
    </div>
  )
}

/* 29 ── ছবির কোলাজ ── */
export function Collage() {
  const [files, setFiles] = useState<File[]>([]); const [out, setOut] = useState('')
  async function make() {
    if (files.length < 2) return
    const imgs = await Promise.all(files.slice(0, 4).map(loadImg))
    const S = 600, c = document.createElement('canvas'); const ctx = c.getContext('2d')!
    const draw = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
      const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight)
      const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); ctx.restore()
    }
    ctx.fillStyle = '#fff'; 
    if (imgs.length === 2) { c.width = S * 2; c.height = S; ctx.fillRect(0, 0, S * 2, S); draw(imgs[0], 0, 0, S, S); draw(imgs[1], S, 0, S, S) }
    else { c.width = S * 2; c.height = S * 2; ctx.fillRect(0, 0, S * 2, S * 2); imgs.forEach((im, i) => draw(im, (i % 2) * S, Math.floor(i / 2) * S, S, S)); if (imgs.length === 3) { ctx.fillStyle = '#6349EB'; ctx.fillRect(S, S, S, S); ctx.fillStyle = '#fff'; ctx.font = 'bold 60px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('❤', S + S / 2, S + S / 2 + 20) } }
    setOut(c.toDataURL('image/jpeg', 0.9))
  }
  return (
    <div className={card}>
      <input type="file" accept="image/*" multiple className={fileInp} onChange={e => setFiles([...(e.target.files || [])])} />
      <p className="text-sm text-gray-500">{files.length ? bn(files.length) + 'টি ছবি বাছাই হয়েছে (২–৪টি)' : '২ থেকে ৪টি ছবি একসাথে বাছুন'}</p>
      <button type="button" className={btn} style={{ background: VIOLET }} disabled={files.length < 2} onClick={make}>কোলাজ বানান</button>
      {out && <div className="space-y-2"><img src={out} alt="" className="rounded-xl w-full" />
        <button type="button" className={btnGhost} onClick={() => dl(out, 'collage.jpg')}>⬇ ডাউনলোড</button></div>}
    </div>
  )
}

/* 30 ── ছবিতে লেখা বসানো ── */
export function ImgText() {
  const [f, setF] = useState<File | null>(null); const [text, setText] = useState(''); const [pos, setPos] = useState('bottom')
  const [color, setColor] = useState('#ffffff'); const [size, setSize] = useState('48'); const [out, setOut] = useState('')
  async function make() {
    if (!f) return
    const img = await loadImg(f)
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0)
    const fs = Number(size) * (img.naturalWidth / 800)
    ctx.font = `bold ${fs}px sans-serif`; ctx.textAlign = 'center'
    const y = pos === 'top' ? fs + 24 : pos === 'mid' ? img.naturalHeight / 2 : img.naturalHeight - 30
    ctx.lineWidth = fs / 8; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(text, img.naturalWidth / 2, y)
    ctx.fillStyle = color; ctx.fillText(text, img.naturalWidth / 2, y)
    setOut(c.toDataURL('image/jpeg', 0.92))
  }
  return (
    <div className={card}>
      <input type="file" accept="image/*" className={fileInp} onChange={pickFile(setF)} />
      <input className={inp} value={text} onChange={e => setText(e.target.value)} placeholder="ছবিতে বসানোর লেখা (বাংলা হয়)" />
      <div className="grid grid-cols-3 gap-2">
        <div><label className={lbl}>জায়গা</label><select className={inp} value={pos} onChange={e => setPos(e.target.value)}><option value="top">উপরে</option><option value="mid">মাঝে</option><option value="bottom">নিচে</option></select></div>
        <div><label className={lbl}>রঙ</label><input type="color" className={inp + ' p-1 h-[46px]'} value={color} onChange={e => setColor(e.target.value)} /></div>
        <div><label className={lbl}>আকার: {bn(size)}</label><input type="range" min="24" max="96" value={size} onChange={e => setSize(e.target.value)} className="w-full accent-violet-600 mt-3" /></div>
      </div>
      <button type="button" className={btn} style={{ background: VIOLET }} disabled={!f || !text} onClick={make}>লেখা বসান</button>
      {out && <div className="space-y-2"><img src={out} alt="" className="rounded-xl w-full" />
        <button type="button" className={btnGhost} onClick={() => dl(out, 'lekha-chhobi.jpg')}>⬇ ডাউনলোড</button></div>}
    </div>
  )
}

/* 31 ── ছবি থেকে রঙ বাছাই ── */
export function ColorPick() {
  const cvRef = useRef<HTMLCanvasElement>(null); const [picked, setPicked] = useState('')
  async function onFile(file: File) {
    const img = await loadImg(file)
    const cv = cvRef.current!; const max = 900
    const sc = Math.min(1, max / img.naturalWidth)
    cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc)
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
  }
  function tap(e: any) {
    const cv = cvRef.current!; const rect = cv.getBoundingClientRect()
    const t = e.touches?.[0] || e
    const x = Math.floor((t.clientX - rect.left) * cv.width / rect.width), y = Math.floor((t.clientY - rect.top) * cv.height / rect.height)
    const d = cv.getContext('2d')!.getImageData(x, y, 1, 1).data
    setPicked('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase())
  }
  return (
    <div className={card}>
      <input type="file" accept="image/*" className={fileInp} onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f) }} />
      <canvas ref={cvRef} className="w-full rounded-xl bg-slate-100 touch-none" onClick={tap} onTouchStart={tap} />
      <p className="text-sm text-gray-500">ছবির যেকোনো জায়গায় ট্যাপ করুন — সেই রঙের কোড পাবেন।</p>
      {picked && <Result><div className="flex items-center justify-center gap-3">
        <span className="w-10 h-10 rounded-lg border" style={{ background: picked }} />
        <Big dir="ltr">{picked}</Big>
        <button type="button" className={btnGhost + ' text-xs'} onClick={() => copy(picked)}>কপি</button></div></Result>}
    </div>
  )
}

/* 32 ── সই তৈরি ── */
export function SignPad() {
  const cvRef = useRef<HTMLCanvasElement>(null); const drawing = useRef(false); const last = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => { const cv = cvRef.current!; cv.width = 700; cv.height = 300; const ctx = cv.getContext('2d')!; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 700, 300) }, [])
  function pos(e: any) { const cv = cvRef.current!; const r = cv.getBoundingClientRect(); const t = e.touches?.[0] || e; return { x: (t.clientX - r.left) * cv.width / r.width, y: (t.clientY - r.top) * cv.height / r.height } }
  function start(e: any) { drawing.current = true; last.current = pos(e) }
  function move(e: any) {
    if (!drawing.current) return
    const p = pos(e); const ctx = cvRef.current!.getContext('2d')!
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(last.current!.x, last.current!.y); ctx.lineTo(p.x, p.y); ctx.stroke()
    last.current = p
  }
  function clear() { const cv = cvRef.current!; const ctx = cv.getContext('2d')!; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height) }
  return (
    <div className={card}>
      <p className="text-sm text-gray-500">সাদা জায়গায় আঙুল দিয়ে সই আঁকুন।</p>
      <canvas ref={cvRef} className="w-full rounded-xl border-2 border-dashed border-slate-300 touch-none bg-white"
        onMouseDown={start} onMouseMove={move} onMouseUp={() => drawing.current = false}
        onTouchStart={start} onTouchMove={move} onTouchEnd={() => drawing.current = false} />
      <div className="flex gap-2">
        <button type="button" className={btnGhost} onClick={clear}>মুছুন</button>
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={() => dl(cvRef.current!.toDataURL('image/png'), 'sign.png')}>⬇ PNG ডাউনলোড</button>
      </div>
    </div>
  )
}

/* 33 ── বারকোড তৈরি (CODE39) ── */
const C39: Record<string, string> = { '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000', '4': '000110001', '5': '100110000', '6': '001110000', '7': '000100101', '8': '100100100', '9': '001100100', A: '100001001', B: '001001001', C: '101001000', D: '000011001', E: '100011000', F: '001011000', G: '000001101', H: '100001100', I: '001001100', J: '000011100', K: '100000011', L: '001000011', M: '101000010', N: '000010011', O: '100010010', P: '001010010', Q: '000000111', R: '100000110', S: '001000110', T: '000010110', U: '110000001', V: '011000001', W: '111000000', X: '010010001', Y: '110010000', Z: '011110000', '-': '010000101', '.': '110000100', ' ': '011000100', '$': '010101000', '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100' }
const C39CHARS = Object.keys(C39).filter(c => c !== '*')
export function BarcodeGen() {
  const [txt, setTxt] = useState('FOUNDATION-01'); const cvRef = useRef<HTMLCanvasElement>(null); const [err, setErr] = useState('')
  function draw() {
    const t = txt.toUpperCase()
    if (!t || ![...t].every(c => C39CHARS.includes(c))) { setErr('শুধু ইংরেজি বড় অক্ষর, সংখ্যা আর - . $ / + % চলে।'); return }
    setErr('')
    const sum = [...t].reduce((s, c) => s + C39CHARS.indexOf(c), 0)
    const full = '*' + t + C39CHARS[sum % 43] + '*'
    const cv = cvRef.current!; const unit = 3, H = 130
    let width = 20
    for (const c of full) for (const bit of C39[c]) width += (bit === '1' ? 3 : 1) * unit + 0
    width += (full.length - 1) * unit + 20
    cv.width = width; cv.height = H
    const ctx = cv.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, H); ctx.fillStyle = '#000'
    let x = 10
    for (let ci = 0; ci < full.length; ci++) {
      const pat = C39[full[ci]]
      for (let e = 0; e < 9; e++) { const w = (pat[e] === '1' ? 3 : 1) * unit; if (e % 2 === 0) ctx.fillRect(x, 10, w, H - 45); x += w }
      x += unit
    }
    ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.fillText(t, width / 2, H - 12)
  }
  useEffect(() => { draw() }, [])
  return (
    <div className={card}>
      <div><label className={lbl}>লেখা (ইংরেজি/সংখ্যা)</label>
        <input className={inp + ' font-mono'} dir="ltr" value={txt} onChange={e => setTxt(e.target.value)} /></div>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={draw}>বারকোড বানান</button>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="overflow-x-auto bg-white rounded-xl border"><canvas ref={cvRef} className="max-w-none" /></div>
      <button type="button" className={btnGhost} onClick={() => dl(cvRef.current!.toDataURL('image/png'), 'barcode.png')}>⬇ PNG ডাউনলোড</button>
      <p className="text-[11px] text-gray-400">CODE39 মানের বারকোড (চেক-ডিজিটসহ) — সাধারণ স্ক্যানারে পড়া যায়।</p>
    </div>
  )
}

/* 34 ── ভয়েস রেকর্ডার ── */
export function VoiceRec() {
  const [rec, setRec] = useState(false); const [secs, setSecs] = useState(0); const [url, setUrl] = useState(''); const [err, setErr] = useState('')
  const mr = useRef<MediaRecorder | null>(null); const chunks = useRef<Blob[]>([]); const timer = useRef<any>(null)
  async function start() {
    setErr('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setErr('এই ব্রাউজারে রেকর্ডিং সাপোর্ট নেই — Chrome ব্যবহার করুন ও HTTPS ঠিকানায় খুলুন।'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunks.current = []
      const r = new MediaRecorder(stream)
      r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data) }
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setUrl(URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }))) }
      mr.current = r; r.start(); setRec(true); setSecs(0)
      timer.current = setInterval(() => setSecs(s => s + 1), 1000)
    } catch { setErr('মাইক্রোফোনের অনুমতি পাওয়া যায়নি — ব্রাউজারের সেটিংসে মাইক্রোফোন Allow করুন।') }
  }
  function stop() { mr.current?.stop(); setRec(false); clearInterval(timer.current) }
  return (
    <div className={card + ' text-center'}>
      <p className="text-4xl font-extrabold font-mono" dir="ltr">{String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}</p>
      {rec && <p className="text-red-600 font-bold animate-pulse">● রেকর্ড হচ্ছে...</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {!rec ? <button type="button" className={btn} style={{ background: '#dc2626' }} onClick={start}>🎙 রেকর্ড শুরু</button>
        : <button type="button" className={btn} style={{ background: VIOLET }} onClick={stop}>⏹ থামান</button>}
      {url && !rec && <div className="space-y-2 pt-2">
        <audio controls src={url} className="w-full" />
        <button type="button" className={btnGhost} onClick={() => dl(url, 'voice-record.webm')}>⬇ ডাউনলোড</button>
      </div>}
      <p className="text-[11px] text-gray-400">রেকর্ডিং আপনার ফোনেই থাকে — কোথাও পাঠানো হয় না।</p>
    </div>
  )
}

/* ════════ ফোন ও সেন্সর ════════ */

/* 35 ── স্ক্রিনের রঙ পরীক্ষা ── */
const TEST_COLORS: [string, string][] = [['#ffffff', 'সাদা'], ['#000000', 'কালো'], ['#ff0000', 'লাল'], ['#00c853', 'সবুজ'], ['#2962ff', 'নীল'], ['#808080', 'ধূসর']]
export function ScreenTest() {
  const [idx, setIdx] = useState(-1)
  function open(i: number) {
    setIdx(i)
    try { document.documentElement.requestFullscreen?.() } catch {}
  }
  function close() { setIdx(-1); try { if (document.fullscreenElement) document.exitFullscreen() } catch {} }
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">পূর্ণ পর্দায় একরঙা স্ক্রিন দেখে মরা (ডেড) পিক্সেল বা দাগ খুঁজুন — প্রতিটি রঙে ভালো করে তাকান।</p>
      <div className="grid grid-cols-3 gap-2">
        {TEST_COLORS.map(([c, l], i) => (
          <button key={c} type="button" onClick={() => open(i)} className="rounded-xl border py-4 font-bold text-sm" style={{ background: c, color: c === '#ffffff' || c === '#808080' ? '#111' : '#fff' }}>{l}</button>))}
      </div>
      {idx >= 0 && <div className="fixed inset-0 z-[999] flex items-end justify-center pb-8" style={{ background: TEST_COLORS[idx][0] }}
        onClick={() => idx < TEST_COLORS.length - 1 ? setIdx(idx + 1) : close()}>
        <span className="text-xs px-4 py-2 rounded-full bg-black/50 text-white font-bold">ট্যাপ: পরের রঙ · শেষ রঙে ট্যাপ: বন্ধ ({bn(idx + 1)}/{bn(TEST_COLORS.length)})</span>
      </div>}
    </div>
  )
}

/* 36 ── বাবল লেভেল ── */
export function LevelTool() {
  const [ang, setAng] = useState<{ b: number; g: number } | null>(null); const [msg, setMsg] = useState('')
  const [listening, setListening] = useState(false)
  function handler(e: DeviceOrientationEvent) { if (e.beta != null && e.gamma != null) setAng({ b: e.beta, g: e.gamma }) }
  async function start() {
    const DOE: any = (window as any).DeviceOrientationEvent
    try {
      if (DOE?.requestPermission) { const p = await DOE.requestPermission(); if (p !== 'granted') { setMsg('অনুমতি মেলেনি — সেটিংসে Motion সেন্সর Allow করুন।'); return } }
      window.addEventListener('deviceorientation', handler); setListening(true); setMsg('')
    } catch { setMsg('এই ফোনে/ব্রাউজারে সেন্সর পাওয়া যাচ্ছে না।') }
  }
  useEffect(() => () => window.removeEventListener('deviceorientation', handler), [])
  const flat = ang && Math.abs(ang.b) < 1.5 && Math.abs(ang.g) < 1.5
  const bx = ang ? Math.max(-64, Math.min(64, ang.g * 2.2)) : 0
  const by = ang ? Math.max(-64, Math.min(64, (ang.b - 0) * 2.2)) : 0
  return (
    <div className={card + ' text-center'}>
      <div className="relative mx-auto w-44 h-44 rounded-full border-4" style={{ borderColor: flat ? '#059669' : '#cbd5e1', background: '#f8fafc' }}>
        <div className="absolute left-1/2 top-1/2 w-10 h-10 -ml-5 -mt-5 rounded-full border-2 border-slate-300" />
        <div className="absolute w-8 h-8 rounded-full shadow" style={{ background: flat ? '#059669' : VIOLET, left: `calc(50% + ${bx}px - 16px)`, top: `calc(50% + ${by}px - 16px)`, transition: 'all .12s' }} />
      </div>
      {ang ? <p className="font-extrabold text-lg" style={{ color: flat ? '#059669' : '#334155' }}>{flat ? '✓ একদম সমতল' : `ঝোঁক: ${bn(Math.abs(ang.g).toFixed(1))}° / ${bn(Math.abs(ang.b).toFixed(1))}°`}</p>
        : <p className="text-sm text-gray-500">ফোন সমতল জায়গায় রেখে শুরু করুন — বাবল মাঝখানে এলে সমতল।</p>}
      {msg && <p className="text-sm text-amber-600">{msg}</p>}
      {!listening && <button type="button" className={btn} style={{ background: VIOLET }} onClick={start}>সেন্সর চালু করুন</button>}
      <p className="text-[11px] text-gray-400">কিছু ফোনে সেন্সরের মান সামান্য এদিক-ওদিক হতে পারে।</p>
    </div>
  )
}

/* 37 ── স্ক্রিন রুলার ── */
export function RulerTool() {
  const [ppi, setPpi] = useLS('ruler-ppi', 96)
  const cmPx = ppi / 2.54
  const ticks = Array.from({ length: 16 }, (_, i) => i)
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">স্ক্রিনের ধারে জিনিস রেখে মাপুন। সঠিক মাপের জন্য আগে ক্যালিব্রেশন করুন: একটি ব্যাংক কার্ড (প্রস্থ ৮.৫৬ সেমি) নিচের বাক্সের সঙ্গে মিলিয়ে স্লাইডার টানুন।</p>
      <div className="rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-xs font-bold text-amber-800" style={{ width: 8.56 * cmPx, height: 54, maxWidth: '100%' }}>কার্ডের প্রস্থ</div>
      <div><label className={lbl}>ক্যালিব্রেশন (PPI): {bn(ppi)}</label>
        <input type="range" min="72" max="220" value={ppi} onChange={e => setPpi(Number(e.target.value))} className="w-full accent-violet-600" /></div>
      <div className="relative h-20 rounded-lg bg-slate-50 border overflow-hidden">
        {ticks.map(cm => (
          <div key={cm} className="absolute top-0" style={{ left: cm * cmPx }}>
            <div className="w-px bg-slate-700" style={{ height: 26 }} />
            <span className="text-[10px] font-bold text-slate-600 absolute top-7 -translate-x-1/2">{bn(cm)}</span>
            {[0.25, 0.5, 0.75].map(f => <div key={f} className="absolute w-px bg-slate-400" style={{ left: f * cmPx, height: f === 0.5 ? 16 : 10 }} />)}
          </div>))}
        <span className="absolute bottom-1 left-2 text-[10px] text-gray-400">সেন্টিমিটার (আনুমানিক — ক্যালিব্রেশনের ওপর নির্ভরশীল)</span>
      </div>
    </div>
  )
}

/* 38 ── স্ক্রিন টর্চ ── */
export function TorchTool() {
  const [on, setOn] = useState(false); const [warm, setWarm] = useState('0')
  const bg = `rgb(255, ${255 - Math.round(Number(warm) * 0.55)}, ${255 - Math.round(Number(warm) * 1.35)})`
  function open() { setOn(true); try { document.documentElement.requestFullscreen?.() } catch {} }
  function close() { setOn(false); try { if (document.fullscreenElement) document.exitFullscreen() } catch {} }
  return (
    <div className={card + ' text-center'}>
      <p className="font-extrabold text-5xl">🔦</p>
      <p className="text-sm text-gray-600">পুরো স্ক্রিন উজ্জ্বল সাদা করে টর্চের মতো ব্যবহার করুন। (ক্যামেরার ফ্ল্যাশ ওয়েব অ্যাপ থেকে জ্বালানো যায় না — এটি স্ক্রিন-টর্চ।)</p>
      <div><label className={lbl}>আলোর ধরন: {Number(warm) === 0 ? 'ঠান্ডা সাদা' : 'উষ্ণ আলো'}</label>
        <input type="range" min="0" max="100" value={warm} onChange={e => setWarm(e.target.value)} className="w-full accent-violet-600" /></div>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={open}>টর্চ জ্বালান</button>
      {on && <div className="fixed inset-0 z-[999] flex items-end justify-center pb-10" style={{ background: bg }} onClick={close}>
        <span className="text-xs px-4 py-2 rounded-full bg-black/45 text-white font-bold">বন্ধ করতে ট্যাপ করুন</span>
      </div>}
    </div>
  )
}

/* ════════ সময় ও তারিখ ════════ */

/* 39 ── ইন্টারভাল টাইমার ── */
export function IntervalTimer() {
  const [w, setW] = useState('40'); const [r, setR] = useState('20'); const [rounds, setRounds] = useState('8')
  const [st, setSt] = useState<{ phase: 'work' | 'rest'; round: number; left: number; run: boolean }>({ phase: 'work', round: 1, left: 40, run: false })
  const endRef = useRef(0)
  const W = Math.max(1, Number(w) || 40), R = Math.max(1, Number(r) || 20), RD = Math.max(1, Number(rounds) || 8)
  useEffect(() => {
    if (!st.run) return
    endRef.current = Date.now() + st.left * 1000
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000))
      setSt(prev => {
        if (left > 0) return { ...prev, left }
        try { navigator.vibrate?.(200) } catch {}
        if (prev.phase === 'work') { const nl = R; endRef.current = Date.now() + nl * 1000; return { ...prev, phase: 'rest', left: nl } }
        if (prev.round >= RD) { clearInterval(id); return { ...prev, run: false, left: 0 } }
        const nl = W; endRef.current = Date.now() + nl * 1000; return { ...prev, phase: 'work', round: prev.round + 1, left: nl }
      })
    }, 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.run])
  const mm = String(Math.floor(st.left / 60)).padStart(2, '0'), ss = String(st.left % 60).padStart(2, '0')
  return (
    <div className={card + ' text-center'}>
      <div className="grid grid-cols-3 gap-2 text-left">
        <Num label="কাজ (সেকেন্ড)" v={w} set={setW} /><Num label="বিশ্রাম (সেকেন্ড)" v={r} set={setR} /><Num label="রাউন্ড" v={rounds} set={setRounds} />
      </div>
      <p className="text-6xl font-extrabold font-mono" dir="ltr" style={{ color: st.phase === 'work' ? VIOLET : '#059669' }}>{mm}:{ss}</p>
      <p className="font-bold text-slate-700">{st.phase === 'work' ? '💪 কাজের সময়' : '😌 বিশ্রাম'} · রাউন্ড {bn(st.round)}/{bn(RD)}</p>
      <div className="flex gap-2 justify-center">
        {!st.run ? <button type="button" className={btn} style={{ background: VIOLET }} onClick={() => setSt({ phase: 'work', round: 1, left: W, run: true })}>▶ শুরু</button>
          : <button type="button" className={btn} style={{ background: '#64748b' }} onClick={() => setSt(s => ({ ...s, run: false }))}>⏸ থামান</button>}
        <button type="button" className={btnGhost} onClick={() => setSt({ phase: 'work', round: 1, left: W, run: false })}>রিসেট</button>
      </div>
      <p className="text-[11px] text-gray-400">Tabata ধাঁচের ব্যায়াম/পড়ার জন্য — ধাপ বদলালে ফোন কাঁপবে। স্ক্রিন খোলা রাখুন।</p>
    </div>
  )
}

/* 40 ── সময়ের হিসাব ── */
export function TimeCalc() {
  const [t1, setT1] = useState('09:00'); const [t2, setT2] = useState('17:30')
  const [base, setBase] = useState('09:00'); const [dh, setDh] = useState(''); const [dm, setDm] = useState(''); const [sign, setSign] = useState<1 | -1>(1)
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
  const fmtDur = (mins: number) => `${bn(Math.floor(Math.abs(mins) / 60))} ঘণ্টা ${bn(Math.abs(mins) % 60)} মিনিট`
  const fmtClock = (mins: number) => { const x = ((mins % 1440) + 1440) % 1440; return bn(String(Math.floor(x / 60)).padStart(2, '0')) + ':' + bn(String(x % 60).padStart(2, '0')) }
  const diff = toMin(t2) - toMin(t1)
  const res = toMin(base) + sign * ((Number(dh) || 0) * 60 + (Number(dm) || 0))
  return (
    <div className={card}>
      <p className="font-extrabold text-sm">দুটি সময়ের ব্যবধান</p>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>শুরু</label><input className={inp} type="time" value={t1} onChange={e => setT1(e.target.value)} /></div>
        <div><label className={lbl}>শেষ</label><input className={inp} type="time" value={t2} onChange={e => setT2(e.target.value)} /></div>
      </div>
      <Result><p className="font-bold">ব্যবধান: {fmtDur(diff)}{diff < 0 ? ' (পরের দিন ধরে ' + fmtDur(diff + 1440) + ')' : ''}</p></Result>
      <p className="font-extrabold text-sm pt-1">সময়ের সঙ্গে যোগ/বিয়োগ</p>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>সময়</label><input className={inp} type="time" value={base} onChange={e => setBase(e.target.value)} /></div>
        <div><label className={lbl}>কাজ</label><select className={inp} value={sign} onChange={e => setSign(Number(e.target.value) as 1 | -1)}><option value={1}>যোগ করুন</option><option value={-1}>বিয়োগ করুন</option></select></div>
        <Num label="ঘণ্টা" v={dh} set={setDh} /><Num label="মিনিট" v={dm} set={setDm} />
      </div>
      <Result><p className="font-bold">ফলাফল: {fmtClock(res)}</p></Result>
    </div>
  )
}

/* 41 ── বিশেষ দিনের কাউন্টার ── */
type DayItem = { name: string; date: string }
export function DayCounter() {
  const [items, setItems] = useLS<DayItem[]>('daycounter-v1', [])
  const [name, setName] = useState(''); const [date, setDate] = useState('')
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date))
  function add() { if (name.trim() && date) { setItems([...items, { name: name.trim(), date }]); setName(''); setDate('') } }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>দিনের নাম</label><input className={inp} value={name} onChange={e => setName(e.target.value)} placeholder="যেমন: জন্মদিন" /></div>
        <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      </div>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={add}>+ যোগ করুন</button>
      <div className="space-y-1">
        {sorted.map((it, i) => {
          const d = Math.round((new Date(it.date + 'T00:00:00').getTime() - today.getTime()) / 86400000)
          return <div key={i} className="flex justify-between items-center border-b border-slate-50 py-2">
            <span><b className="text-sm block">{it.name}</b><span className="text-xs text-gray-400">{new Date(it.date + 'T00:00:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</span></span>
            <span className="flex items-center gap-2">
              <span className="font-extrabold" style={{ color: d === 0 ? '#059669' : d > 0 ? VIOLET : '#94a3b8' }}>{d === 0 ? 'আজই!' : d > 0 ? 'আর ' + bn(d) + ' দিন' : bn(-d) + ' দিন আগে'}</span>
              <button type="button" className="text-red-500 font-bold px-1" onClick={() => setItems(items.filter(x => x !== it))}>×</button>
            </span></div>
        })}
        {!items.length && <p className="text-sm text-gray-400 text-center">এখনো কিছু যোগ হয়নি।</p>}
      </div>
    </div>
  )
}

/* 42 ── দুজনের বয়সের পার্থক্য ── */
export function AgeDiff() {
  const [a, setA] = useState(''); const [b, setB] = useState('')
  let out: any = null
  if (a && b) {
    const d1 = new Date(a + 'T00:00:00'), d2 = new Date(b + 'T00:00:00')
    if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d1.getTime() !== d2.getTime()) {
      const [older, younger] = d1 < d2 ? [d1, d2] : [d2, d1]
      let y = younger.getFullYear() - older.getFullYear(), m = younger.getMonth() - older.getMonth(), d = younger.getDate() - older.getDate()
      if (d < 0) { m--; d += new Date(younger.getFullYear(), younger.getMonth(), 0).getDate() }
      if (m < 0) { y--; m += 12 }
      out = { y, m, d, days: Math.round((younger.getTime() - older.getTime()) / 86400000), firstOlder: d1 < d2 }
    }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>প্রথম জনের জন্ম তারিখ</label><input className={inp} type="date" value={a} onChange={e => setA(e.target.value)} /></div>
        <div><label className={lbl}>দ্বিতীয় জনের জন্ম তারিখ</label><input className={inp} type="date" value={b} onChange={e => setB(e.target.value)} /></div>
      </div>
      {out && <Result><Big>পার্থক্য {bn(out.y)} বছর {bn(out.m)} মাস {bn(out.d)} দিন</Big>
        <p className="text-sm text-gray-600">{out.firstOlder ? 'প্রথম' : 'দ্বিতীয়'} জন বড় · মোট {bn(out.days.toLocaleString('en-US'))} দিনের তফাত</p></Result>}
    </div>
  )
}

/* ════════ ইসলামিক টুলস ════════ */

/* 43 ── হিফজ সহায়ক ── */
export function HifzHelper() {
  const [txt, setTxt] = useState(''); const [level, setLevel] = useState(0); const [peek, setPeek] = useState<Record<number, boolean>>({})
  const words = txt.trim() ? txt.trim().split(/\s+/) : []
  const hidden = (i: number) => level > 0 && ((i * 2654435761) % 100) / 100 < level * 0.25
  return (
    <div className={card}>
      <div><label className={lbl}>আয়াত / দোয়া / হাদিসের লেখা বসান</label>
        <textarea className={ta} rows={3} value={txt} onChange={e => { setTxt(e.target.value); setPeek({}) }} placeholder="মুখস্থ করতে চান এমন লেখা এখানে বসান" /></div>
      <div><label className={lbl}>লুকানোর মাত্রা: {bn(level)} / {bn(4)}</label>
        <input type="range" min="0" max="4" step="1" value={level} onChange={e => setLevel(Number(e.target.value))} className="w-full accent-violet-600" />
        <div className="flex justify-between text-[11px] text-gray-400"><span>সব দেখা যাবে</span><span>অর্ধেক লুকানো</span><span>সব লুকানো</span></div></div>
      {words.length > 0 && <div className="rounded-xl bg-slate-50 p-4 leading-loose text-[17px]" dir="auto">
        {words.map((w, i) => hidden(i) && !peek[i]
          ? <button key={i} type="button" onClick={() => setPeek({ ...peek, [i]: true })} className="inline-block rounded-md bg-slate-800 text-slate-800 px-2 mx-0.5 select-none" style={{ minWidth: Math.max(28, w.length * 9) }}>?</button>
          : <span key={i} className="mx-0.5">{w}</span>)}
      </div>}
      <p className="text-[11px] text-gray-400">ধাপে ধাপে মাত্রা বাড়িয়ে পড়ুন — লুকানো শব্দে ট্যাপ করলে দেখা যাবে। নিজে নিজে পরীক্ষা দেওয়ার সেরা উপায়।</p>
    </div>
  )
}

/* 44 ── হিজরি বয়স ── */
export function HijriAge() {
  const [dob, setDob] = useState('')
  let out: any = null
  if (dob) {
    const b = new Date(dob + 'T00:00:00'), now = new Date()
    if (!isNaN(b.getTime()) && b <= now) {
      const hb = hijri(b), hn = hijri(now)
      let y = hn.y - hb.y, m = hn.m - hb.m, d = hn.d - hb.d
      if (d < 0) { m--; d += 30 }
      if (m < 0) { y--; m += 12 }
      out = { hb, y, m, d, days: Math.round((now.getTime() - b.getTime()) / 86400000) }
    }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>জন্ম তারিখ (ইংরেজি)</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {out && <Result><Big>হিজরি বয়স {bn(out.y)} বছর {bn(out.m)} মাস {bn(out.d)} দিন</Big>
        <p className="text-sm text-gray-600">জন্মের হিজরি তারিখ: {bn(out.hb.d)} {HIJRI_BN[out.hb.m - 1]} {bn(out.hb.y)} হিজরি</p>
        <p className="text-xs text-gray-400">মোট {bn(out.days.toLocaleString('en-US'))} দিন · হিজরি মাস ৩০ দিন ধরে আনুমানিক মাস-দিন হিসাব।</p></Result>}
    </div>
  )
}

/* 45 ── কাজা নামাজের খাতা ── */
const QAZA_KEYS: [string, string][] = [['fajr', 'ফজর'], ['dhuhr', 'যোহর'], ['asr', 'আসর'], ['maghrib', 'মাগরিব'], ['isha', 'এশা'], ['witr', 'বিতর']]
export function QazaLog() {
  const [log, setLog] = useLS<Record<string, number>>('qaza-v1', {})
  const [target, setTarget] = useState('5')
  const total = QAZA_KEYS.reduce((s, [k]) => s + (log[k] || 0), 0)
  const bump = (k: string, d: number) => setLog({ ...log, [k]: Math.max(0, (log[k] || 0) + d) })
  return (
    <div className={card}>
      <p className="text-sm text-gray-600">প্রতিটি ওয়াক্তের বাকি কাজা নামাজের সংখ্যা লিখে রাখুন — আদায় হলে কমান। তথ্য শুধু এই ফোনেই থাকে।</p>
      <div className="space-y-1">
        {QAZA_KEYS.map(([k, label]) => (
          <div key={k} className="flex items-center justify-between border-b border-slate-50 py-2">
            <span className="font-bold text-sm">{label}</span>
            <span className="flex items-center gap-2">
              <button type="button" className="w-8 h-8 rounded-full bg-red-100 text-red-600 font-extrabold" onClick={() => bump(k, -1)}>−</button>
              <input className="w-16 text-center border rounded-lg py-1.5 font-extrabold" type="number" value={log[k] || 0}
                onChange={e => setLog({ ...log, [k]: Math.max(0, Number(e.target.value) || 0) })} />
              <button type="button" className="w-8 h-8 rounded-full bg-slate-100 font-extrabold" onClick={() => bump(k, 1)}>+</button>
              <button type="button" className="px-2.5 py-1.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-extrabold" onClick={() => bump(k, -1)}>আদায় ✓</button>
            </span>
          </div>))}
      </div>
      <Result><Big>মোট বাকি {bn(total)} ওয়াক্ত</Big>
        <div className="flex items-center justify-center gap-2 mt-1">
          <span className="text-sm text-gray-600">দৈনিক লক্ষ্য</span>
          <input className="w-16 text-center border rounded-lg py-1 font-bold" type="number" value={target} onChange={e => setTarget(e.target.value)} />
          <span className="text-sm text-gray-600">ওয়াক্ত</span>
        </div>
        {total > 0 && Number(target) > 0 && <p className="text-sm text-gray-600">এই গতিতে শেষ হতে প্রায় {bn(Math.ceil(total / Number(target)))} দিন লাগবে, ইনশাআল্লাহ।</p>}
      </Result>
    </div>
  )
}

/* 46 ── ফারায়েজ হিসাব (সহজ ক্ষেত্রে) ── */
type Frac = [number, number]
const fAdd = (a: Frac, b: Frac): Frac => { const n = a[0] * b[1] + b[0] * a[1], d = a[1] * b[1], g = gcd(n, d) || 1; return [n / g, d / g] }
const fSub = (a: Frac, b: Frac): Frac => fAdd(a, [-b[0], b[1]])
const fMul = (a: Frac, b: Frac): Frac => { const n = a[0] * b[0], d = a[1] * b[1], g = gcd(n, d) || 1; return [n / g, d / g] }
const fStr = (f: Frac) => f[0] === 0 ? '০' : f[1] === 1 ? bn(f[0]) : bn(f[0]) + '/' + bn(f[1])
export function FaraidCalc() {
  const [spouse, setSpouse] = useState('wife'); const [wives, setWives] = useState('1')
  const [sons, setSons] = useState('0'); const [daus, setDaus] = useState('0')
  const [father, setFather] = useState(true); const [mother, setMother] = useState(true)
  const [estate, setEstate] = useState('')
  const S = Number(sons) || 0, D = Number(daus) || 0, kids = S + D > 0
  const rows: { label: string; share: Frac; note?: string }[] = []
  let fixed: Frac = [0, 1]
  const addRow = (label: string, share: Frac, note?: string) => { rows.push({ label, share, note }); fixed = fAdd(fixed, share) }
  if (spouse === 'wife') addRow(`স্ত্রী (${bn(wives)} জন মিলে)`, kids ? [1, 8] : [1, 4])
  if (spouse === 'husband') addRow('স্বামী', kids ? [1, 4] : [1, 2])
  if (mother) addRow('মা', kids ? [1, 6] : [1, 3])
  if (father && kids) addRow('বাবা (নির্দিষ্ট অংশ)', [1, 6])
  if (D > 0 && S === 0) addRow(`মেয়ে (${bn(D)} জন মিলে)`, D === 1 ? [1, 2] : [2, 3])
  let residue = fSub([1, 1], fixed)
  let awl = false
  if (residue[0] < 0) { // আউল — সব নির্দিষ্ট অংশ অনুপাতে কমবে
    awl = true
    const scale: Frac = [fixed[1], fixed[0]]
    for (const r of rows) r.share = fMul(r.share, scale)
    residue = [0, 1]
  }
  if (residue[0] > 0) {
    if (S > 0) {
      const unit = fMul(residue, [1, 2 * S + D])
      rows.push({ label: `প্রতিটি ছেলে (×${bn(S)})`, share: fMul(unit, [2, 1]), note: 'অবশিষ্টাংশ থেকে' })
      if (D > 0) rows.push({ label: `প্রতিটি মেয়ে (×${bn(D)})`, share: unit, note: 'অবশিষ্টাংশ থেকে' })
    } else if (father) {
      rows.push({ label: 'বাবা (অবশিষ্টাংশ)', share: residue })
    } else {
      // রদ্দ: স্বামী/স্ত্রী ছাড়া নির্দিষ্ট অংশীদারদের মধ্যে অনুপাতে ফেরত
      const raddable = rows.filter(r => !r.label.startsWith('স্ত্রী') && !r.label.startsWith('স্বামী'))
      const rsum = raddable.reduce((s, r) => fAdd(s, r.share), [0, 1] as Frac)
      if (rsum[0] > 0) { for (const r of raddable) { const extra = fMul(residue, [r.share[0] * rsum[1], r.share[1] * rsum[0]]); r.share = fAdd(r.share, extra); r.note = (r.note ? r.note + ' · ' : '') + 'রদ্দসহ' } residue = [0, 1] }
    }
  }
  const E = Number(estate)
  return (
    <div className={card}>
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[13px] text-amber-800">
        ⚠️ এটি শুধু <b>সহজ ক্ষেত্রের</b> প্রাথমিক হিসাব (স্বামী/স্ত্রী, ছেলে, মেয়ে, বাবা, মা)। ভাই-বোন, দাদা-দাদি, একাধিক স্ত্রীর জটিল ভাগ বা মতভেদ থাকলে <b>অবশ্যই আলেম/মুফতির পরামর্শ নিন</b> — সম্পত্তি বণ্টনের আগে নিজে যাচাই করুন।
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>জীবিত স্বামী/স্ত্রী</label>
          <select className={inp} value={spouse} onChange={e => setSpouse(e.target.value)}>
            <option value="wife">স্ত্রী আছেন</option><option value="husband">স্বামী আছেন</option><option value="none">কেউ নেই</option>
          </select></div>
        {spouse === 'wife' ? <Num label="স্ত্রীর সংখ্যা" v={wives} set={setWives} /> : <span />}
        <Num label="ছেলের সংখ্যা" v={sons} set={setSons} /><Num label="মেয়ের সংখ্যা" v={daus} set={setDaus} />
      </div>
      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={father} onChange={e => setFather(e.target.checked)} className="accent-violet-600 w-4 h-4" />বাবা জীবিত</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={mother} onChange={e => setMother(e.target.checked)} className="accent-violet-600 w-4 h-4" />মা জীবিত</label>
      </div>
      <Num label="মোট সম্পত্তির মূল্য (৳, ঐচ্ছিক)" v={estate} set={setEstate} />
      <div className="space-y-1">
        {rows.map((r, i) => <Row key={i} k={r.label + (r.note ? ` (${r.note})` : '')} v={fStr(r.share) + ' অংশ' + (E > 0 ? ' · ' + money(E * r.share[0] / r.share[1]) : '') + ' · ' + bn((r.share[0] / r.share[1] * 100).toFixed(1)) + '%'} bold />)}
        {residue[0] > 0 && <Row k="অবশিষ্ট (অন্যান্য আত্মীয়/বাইতুল মাল)" v={fStr(residue) + ' অংশ'} />}
      </div>
      {awl && <p className="text-sm text-amber-600">নির্দিষ্ট অংশের যোগফল ১-এর বেশি হওয়ায় 'আউল' নিয়মে সব অংশ অনুপাতে কমানো হয়েছে।</p>}
      {spouse === 'wife' && Number(wives) > 1 && rows[0] && <p className="text-xs text-gray-400">স্ত্রীদের অংশ সবাই মিলে ভাগ করে নেবেন — প্রত্যেকে {fStr(fMul(rows[0].share, [1, Number(wives)]))} অংশ করে।</p>}
    </div>
  )
}

/* ════════ দৈনন্দিন ════════ */

/* 47 ── আবহাওয়া বিস্তারিত (৭ দিন) ── */
const WMO: Record<number, string> = { 0: 'পরিষ্কার আকাশ', 1: 'প্রায় পরিষ্কার', 2: 'আংশিক মেঘলা', 3: 'মেঘলা', 45: 'কুয়াশা', 48: 'কুয়াশা', 51: 'হালকা গুঁড়ি বৃষ্টি', 53: 'গুঁড়ি বৃষ্টি', 55: 'ঘন গুঁড়ি বৃষ্টি', 61: 'হালকা বৃষ্টি', 63: 'মাঝারি বৃষ্টি', 65: 'ভারী বৃষ্টি', 66: 'বরফ-বৃষ্টি', 67: 'বরফ-বৃষ্টি', 71: 'তুষার', 73: 'তুষার', 75: 'তুষার', 77: 'তুষারকণা', 80: 'হালকা ঝড়ো বৃষ্টি', 81: 'ঝড়ো বৃষ্টি', 82: 'প্রবল ঝড়ো বৃষ্টি', 85: 'তুষারঝড়', 86: 'তুষারঝড়', 95: 'বজ্রঝড়', 96: 'শিলাসহ বজ্রঝড়', 99: 'শিলাসহ বজ্রঝড়' }
export function Weather7() {
  const [dist, setDist] = useState(getLoc().name); const [data, setData] = useState<any>(null); const [fail, setFail] = useState(false); const [loading, setLoading] = useState(false)
  function load(name: string) {
    const loc = districtLoc(name); setLoading(true); setFail(false)
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FDhaka`)
      .then(r => r.ok ? r.json() : Promise.reject(0)).then(j => j?.daily ? setData(j) : setFail(true)).catch(() => setFail(true)).finally(() => setLoading(false))
  }
  useEffect(() => { load(getLoc().name) }, [])
  return (
    <div className={card}>
      <div className="flex gap-2">
        <select className={inp} value={dist} onChange={e => setDist(e.target.value)}>{DISTRICTS.map(x => <option key={x[1]} value={x[1]}>{x[1]}</option>)}</select>
        <button type="button" className={btn} style={{ background: VIOLET }} onClick={() => load(dist)}>দেখুন</button>
      </div>
      {loading && <p className="text-sm text-gray-400 text-center">লাইভ আবহাওয়া আনা হচ্ছে...</p>}
      {fail && <p className="text-sm text-red-600 text-center">আনা যায়নি — ইন্টারনেট সংযোগ দেখুন।</p>}
      {data && <>
        <Result><Big>{dist}: {bn(Math.round(data.current.temperature_2m))}°C · {WMO[data.current.weather_code] || ''}</Big>
          <p className="text-sm text-gray-600">অনুভূত {bn(Math.round(data.current.apparent_temperature))}°C · আর্দ্রতা {bn(data.current.relative_humidity_2m)}% · বাতাস {bn(Math.round(data.current.wind_speed_10m))} কিমি/ঘণ্টা</p></Result>
        <div className="space-y-1">
          {data.daily.time.map((d: string, i: number) => (
            <div key={d} className="flex justify-between items-center border-b border-slate-50 py-1.5 text-sm">
              <span className="font-bold w-24">{i === 0 ? 'আজ' : new Date(d + 'T12:00:00').toLocaleDateString('bn-BD', { weekday: 'long' })}</span>
              <span className="flex-1 text-gray-600">{WMO[data.daily.weather_code[i]] || ''}</span>
              <span className="text-sky-600 text-xs w-14 text-right">বৃষ্টি {bn(data.daily.precipitation_probability_max?.[i] ?? 0)}%</span>
              <span className="font-bold w-24 text-right">{bn(Math.round(data.daily.temperature_2m_min[i]))}° – {bn(Math.round(data.daily.temperature_2m_max[i]))}°</span>
            </div>))}
        </div>
      </>}
      <p className="text-[11px] text-gray-400">লাইভ তথ্য: Open-Meteo — ইন্টারনেট লাগবে।</p>
    </div>
  )
}

/* 48 ── জুতার সাইজ রূপান্তর ── */
const SHOE: [number, number, number, number, number][] = [
  [23.0, 36, 5, 6, 4.5], [23.5, 37, 5.5, 6.5, 5], [24.0, 38, 6, 7, 5.5], [24.5, 39, 6.5, 7.5, 6],
  [25.0, 40, 7, 8, 6.5], [25.5, 41, 8, 9, 7.5], [26.0, 42, 8.5, 9.5, 8], [26.5, 43, 9.5, 10.5, 8.5],
  [27.0, 44, 10, 11, 9.5], [27.5, 45, 11, 12, 10.5], [28.0, 46, 12, 13, 11.5], [28.5, 47, 13, 14, 12.5],
]
export function ShoeSize() {
  const [cm, setCm] = useState('')
  const C = Number(cm)
  const row = C > 0 ? SHOE.reduce((best, r) => Math.abs(r[0] - C) < Math.abs(best[0] - C) ? r : best, SHOE[0]) : null
  return (
    <div className={card}>
      <Num label="পায়ের দৈর্ঘ্য (সেমি) — গোড়ালি থেকে বুড়ো আঙুল" v={cm} set={setCm} step="any" />
      {row && <Result><div className="text-left space-y-1">
        <Row k="বাংলাদেশ / EU সাইজ" v={bn(row[1])} bold /><Row k="US (পুরুষ)" v={bn(row[2])} />
        <Row k="US (নারী)" v={bn(row[3])} /><Row k="UK সাইজ" v={bn(row[4])} />
      </div>
        <p className="text-xs text-gray-400 pt-1">বাংলাদেশের দোকানে সাধারণত EU সাইজই চলে। ব্র্যান্ডভেদে আধা সাইজ এদিক-ওদিক হতে পারে।</p></Result>}
    </div>
  )
}

/* 49 ── টেক্সট ফাইল তৈরি ── */
export function TxtMaker() {
  const [title, setTitle] = useState(''); const [body, setBody] = useState('')
  function save() {
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    dl(url, (title.trim() || 'lekha') + '.txt')
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
  return (
    <div className={card}>
      <div><label className={lbl}>ফাইলের নাম</label><input className={inp} value={title} onChange={e => setTitle(e.target.value)} placeholder="যেমন: amar-note" /></div>
      <textarea className={ta} rows={6} value={body} onChange={e => setBody(e.target.value)} placeholder="লেখা লিখুন..." />
      <div className="flex items-center gap-3">
        <button type="button" className={btn} style={{ background: VIOLET }} disabled={!body} onClick={save}>⬇ .txt ডাউনলোড</button>
        <span className="text-sm text-gray-400">{bn(body.split(/\s+/).filter(Boolean).length)} শব্দ</span>
      </div>
    </div>
  )
}

/* 50 ── বাজারের তালিকা ── */
type BazItem = { name: string; qty: string; price: string; done: boolean }
export function BazarList() {
  const [items, setItems] = useLS<BazItem[]>('bazar-v1', [])
  const [name, setName] = useState(''); const [qty, setQty] = useState(''); const [price, setPrice] = useState('')
  const total = items.reduce((s, i) => s + (Number(i.price) || 0), 0)
  function add() { if (name.trim()) { setItems([...items, { name: name.trim(), qty, price, done: false }]); setName(''); setQty(''); setPrice('') } }
  return (
    <div className={card}>
      <div className="grid grid-cols-[1fr_80px_90px] gap-2">
        <div><label className={lbl}>আইটেম</label><input className={inp} value={name} onChange={e => setName(e.target.value)} placeholder="যেমন: চাল" /></div>
        <div><label className={lbl}>পরিমাণ</label><input className={inp} value={qty} onChange={e => setQty(e.target.value)} placeholder="৫ কেজি" /></div>
        <div><label className={lbl}>আনু. দাম ৳</label><input className={inp} type="number" value={price} onChange={e => setPrice(e.target.value)} /></div>
      </div>
      <button type="button" className={btn} style={{ background: VIOLET }} onClick={add}>+ তালিকায় যোগ</button>
      <div className="space-y-1">
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-2 border-b border-slate-50 py-2">
            <input type="checkbox" checked={it.done} onChange={() => setItems(items.map((x, j) => j === i ? { ...x, done: !x.done } : x))} className="accent-emerald-600 w-5 h-5" />
            <span className={'flex-1 text-sm font-semibold ' + (it.done ? 'line-through text-gray-400' : '')}>{it.name}{it.qty ? ' — ' + it.qty : ''}</span>
            <span className="text-sm font-bold">{it.price ? money(Number(it.price)) : ''}</span>
            <button type="button" className="text-red-500 font-bold px-1" onClick={() => setItems(items.filter((_, j) => j !== i))}>×</button>
          </div>))}
        {!items.length && <p className="text-sm text-gray-400 text-center">তালিকা খালি — বাজারের আইটেম যোগ করুন।</p>}
      </div>
      {items.length > 0 && <Result><Big>আনুমানিক মোট {money(total)}</Big>
        <button type="button" className={btnGhost + ' mt-1 text-xs'} onClick={() => setItems(items.filter(i => !i.done))}>কেনা হয়ে যাওয়াগুলো মুছুন</button></Result>}
    </div>
  )
}

/* ── রেজিস্ট্রি (আরও ৫০টি) ── */
export const MORE_TOOLS: MiniTool[] = [
  { key: 'dps', label: 'DPS হিসাব', section: 'অর্থ ও হিসাব', Comp: DpsCalc },
  { key: 'sanchaya', label: 'সঞ্চয়পত্রের লাভ', section: 'অর্থ ও হিসাব', Comp: SanchayaCalc },
  { key: 'remit', label: 'রেমিট্যান্স হিসাব', section: 'অর্থ ও হিসাব', Comp: RemitCalc },
  { key: 'crypto', label: 'ক্রিপ্টো দাম (লাইভ)', section: 'অর্থ ও হিসাব', Comp: CryptoPrice },
  { key: 'fitr', label: 'যাকাতুল ফিতর', section: 'অর্থ ও হিসাব', Comp: FitrCalc },
  { key: 'budgetplan', label: 'বাজেট প্ল্যানার', section: 'অর্থ ও হিসাব', Comp: BudgetPlan },
  { key: 'unitprice', label: 'কোনটা সাশ্রয়ী', section: 'অর্থ ও হিসাব', Comp: UnitPrice },
  { key: 'scicalc', label: 'বৈজ্ঞানিক ক্যালকুলেটর', section: 'ক্যালকুলেটর', Comp: SciCalc },
  { key: 'fraction', label: 'ভগ্নাংশ হিসাব', section: 'ক্যালকুলেটর', Comp: FractionCalc },
  { key: 'ratio', label: 'অনুপাত হিসাব', section: 'ক্যালকুলেটর', Comp: RatioCalc },
  { key: 'stats', label: 'গড় / মধ্যক হিসাব', section: 'ক্যালকুলেটর', Comp: StatsCalc },
  { key: 'numwords', label: 'সংখ্যা থেকে কথা', section: 'ক্যালকুলেটর', Comp: NumWords },
  { key: 'numconv', label: 'বাংলা ↔ English সংখ্যা', section: 'ক্যালকুলেটর', Comp: NumConv },
  { key: 'roman', label: 'রোমান সংখ্যা', section: 'ক্যালকুলেটর', Comp: RomanConv },
  { key: 'bodyfat', label: 'শরীরের চর্বির %', section: 'স্বাস্থ্য', Comp: BodyFat },
  { key: 'idealweight', label: 'আদর্শ ওজন', section: 'স্বাস্থ্য', Comp: IdealWeight },
  { key: 'sugar', label: 'রক্তের চিনি রূপান্তর', section: 'স্বাস্থ্য', Comp: SugarConv },
  { key: 'epi', label: 'শিশুর টিকার তালিকা', section: 'স্বাস্থ্য', Comp: EpiSchedule },
  { key: 'breathing', label: 'শ্বাসের ব্যায়াম', section: 'স্বাস্থ্য', Comp: BreathingGuide },
  { key: 'sortlines', label: 'লাইন সাজানো', section: 'লেখা ও টেক্সট', Comp: SortLines },
  { key: 'cleantext', label: 'লেখা পরিষ্কার', section: 'লেখা ও টেক্সট', Comp: CleanText },
  { key: 'findreplace', label: 'খুঁজে বদলান', section: 'লেখা ও টেক্সট', Comp: FindReplace },
  { key: 'charfreq', label: 'অক্ষরের ফ্রিকোয়েন্সি', section: 'লেখা ও টেক্সট', Comp: CharFreq },
  { key: 'passmeter', label: 'পাসওয়ার্ডের শক্তি', section: 'লেখা ও টেক্সট', Comp: PassStrength },
  { key: 'hashtool', label: 'হ্যাশ তৈরি (SHA)', section: 'লেখা ও টেক্সট', Comp: HashTool },
  { key: 'nato', label: 'ন্যাটো বর্ণমালা', section: 'লেখা ও টেক্সট', Comp: NatoTool },
  { key: 'imgresize', label: 'ছবি ছোট করা', section: 'ছবি ও মিডিয়া', Comp: ImgResize },
  { key: 'imgfilter', label: 'ছবির ফিল্টার', section: 'ছবি ও মিডিয়া', Comp: ImgFilter },
  { key: 'collage', label: 'ছবির কোলাজ', section: 'ছবি ও মিডিয়া', Comp: Collage },
  { key: 'imgtext', label: 'ছবিতে লেখা বসানো', section: 'ছবি ও মিডিয়া', Comp: ImgText },
  { key: 'eyedrop', label: 'ছবি থেকে রঙ বাছাই', section: 'ছবি ও মিডিয়া', Comp: ColorPick },
  { key: 'signpad', label: 'সই তৈরি', section: 'ছবি ও মিডিয়া', Comp: SignPad },
  { key: 'barcode', label: 'বারকোড তৈরি', section: 'ছবি ও মিডিয়া', Comp: BarcodeGen },
  { key: 'voicerec', label: 'ভয়েস রেকর্ডার', section: 'ছবি ও মিডিয়া', Comp: VoiceRec },
  { key: 'screencolor', label: 'স্ক্রিনের রঙ পরীক্ষা', section: 'ফোন ও সেন্সর', Comp: ScreenTest },
  { key: 'leveltool', label: 'বাবল লেভেল', section: 'ফোন ও সেন্সর', Comp: LevelTool },
  { key: 'rulertool', label: 'স্ক্রিন রুলার', section: 'ফোন ও সেন্সর', Comp: RulerTool },
  { key: 'torch', label: 'স্ক্রিন টর্চ', section: 'ফোন ও সেন্সর', Comp: TorchTool },
  { key: 'intervaltimer', label: 'ইন্টারভাল টাইমার', section: 'সময় ও তারিখ', Comp: IntervalTimer },
  { key: 'timecalc', label: 'সময়ের হিসাব', section: 'সময় ও তারিখ', Comp: TimeCalc },
  { key: 'daycounter', label: 'বিশেষ দিনের কাউন্টার', section: 'সময় ও তারিখ', Comp: DayCounter },
  { key: 'agediff', label: 'বয়সের পার্থক্য', section: 'সময় ও তারিখ', Comp: AgeDiff },
  { key: 'hifz', label: 'হিফজ সহায়ক', section: 'ইসলামিক টুলস', Comp: HifzHelper },
  { key: 'hijriage', label: 'হিজরি বয়স', section: 'ইসলামিক টুলস', Comp: HijriAge },
  { key: 'qazalog', label: 'কাজা নামাজের খাতা', section: 'ইসলামিক টুলস', Comp: QazaLog },
  { key: 'faraid', label: 'ফারায়েজ হিসাব', section: 'ইসলামিক টুলস', Comp: FaraidCalc },
  { key: 'weather7', label: 'আবহাওয়া (৭ দিন)', section: 'দৈনন্দিন', Comp: Weather7 },
  { key: 'shoesize', label: 'জুতার সাইজ', section: 'দৈনন্দিন', Comp: ShoeSize },
  { key: 'txtmaker', label: 'টেক্সট ফাইল তৈরি', section: 'দৈনন্দিন', Comp: TxtMaker },
  { key: 'bazarlist', label: 'বাজারের তালিকা', section: 'দৈনন্দিন', Comp: BazarList },
]
