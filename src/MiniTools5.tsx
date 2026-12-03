import { useEffect, useRef, useState } from 'react'
import { bn, inp, lbl, card, VIOLET, money, Num, Result, Big } from './MiniTools'
import type { MiniTool } from './MiniTools'

/* আরও ৬০টি টুল (পঞ্চম ধাপ) — সবই সত্যিকারের হিসাব/লজিক, ডিভাইসেই থাকে।
   কোনো শব্দ নেই, কোনো বাইরের লিংক নেই। আগের রেজিস্ট্রি ধরনেই। */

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
const uid = () => Math.random().toString(36).slice(2, 9)

/* ════════ অর্থ ও হিসাব ════════ */

/* 1 ── ভাড়া বনাম কেনা তুলনা ── */
export function RentVsBuy() {
  const [rent, setRent] = useState('15000'); const [inc, setInc] = useState('5'); const [price, setPrice] = useState('6000000')
  const [down, setDown] = useState('1200000'); const [rate, setRate] = useState('9'); const [years, setYears] = useState('10')
  const R = Number(rent), I = Number(inc) / 100, P = Number(price), D = Number(down), RT = Number(rate) / 100 / 12, Y = Number(years)
  let rentTotal = 0; for (let y = 0; y < Y; y++) rentTotal += R * 12 * Math.pow(1 + I, y)
  const loan = Math.max(0, P - D), n = Y * 12
  const emi = loan > 0 ? (RT > 0 ? loan * RT * Math.pow(1 + RT, n) / (Math.pow(1 + RT, n) - 1) : loan / n) : 0
  const buyTotal = D + emi * n
  const ok = R > 0 && P > 0 && Y > 0
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="মাসিক ভাড়া (৳)" v={rent} set={setRent} /><Num label="ভাড়া বৃদ্ধি (%/বছর)" v={inc} set={setInc} />
        <Num label="ফ্ল্যাটের দাম (৳)" v={price} set={setPrice} /><Num label="ডাউন পেমেন্ট (৳)" v={down} set={setDown} />
        <Num label="ঋণের সুদ (%/বছর)" v={rate} set={setRate} /><Num label="মেয়াদ (বছর)" v={years} set={setYears} />
      </div>
      {ok && <Result><Big>{bn(Y)} বছরে ভাড়া: {money(rentTotal)} · কিনলে: {money(buyTotal)}</Big>
        <Row k="মাসিক কিস্তি (EMI)" v={money(emi)} />
        <Row k="ঋণের মোট সুদ" v={money(emi * n - loan)} />
        <Row k="পার্থক্য" v={money(Math.abs(buyTotal - rentTotal)) + (buyTotal < rentTotal ? ' — কেনা সাশ্রয়ী (সম্পত্তিও থাকছে)' : ' — ভাড়া সাশ্রয়ী (তবে সম্পত্তি হচ্ছে না)')} bold />
        <p className="text-xs text-gray-400 pt-1">রক্ষণাবেক্ষণ, রেজিস্ট্রেশন খরচ ও সম্পত্তির দাম-বৃদ্ধি ধরা হয়নি — সিদ্ধান্তের আগে এগুলোও ভাবুন।</p></Result>}
    </div>
  )
}

/* 2 ── মোবাইল ডাটা প্যাক তুলনা ── */
export function DataPack() {
  type P = { id: string; name: string; gb: string; days: string; price: string }
  const [packs, setPacks] = useLS<P[]>('mt5-datapack', [
    { id: uid(), name: 'প্যাক ১', gb: '10', days: '30', price: '299' },
    { id: uid(), name: 'প্যাক ২', gb: '25', days: '30', price: '499' },
  ])
  const add = () => setPacks([...packs, { id: uid(), name: 'প্যাক ' + (packs.length + 1), gb: '', days: '', price: '' }])
  const upd = (id: string, f: keyof P, v: string) => setPacks(packs.map(p => p.id === id ? { ...p, [f]: v } : p))
  const scored = packs.map(p => { const gb = Number(p.gb), d = Number(p.days), pr = Number(p.price); return { ...p, perGb: gb > 0 && pr > 0 ? pr / gb : 0, perDay: d > 0 && pr > 0 ? pr / d : 0 } }).filter(p => p.perGb > 0)
  const best = scored.length ? scored.reduce((a, b) => a.perGb < b.perGb ? a : b) : null
  return (
    <div className={card}>
      {packs.map(p => (
        <div key={p.id} className="flex gap-1.5 items-end">
          <div className="flex-1"><label className={lbl}>নাম</label><input className={inp} value={p.name} onChange={e => upd(p.id, 'name', e.target.value)} /></div>
          <div className="w-16"><label className={lbl}>GB</label><input className={inp} type="number" value={p.gb} onChange={e => upd(p.id, 'gb', e.target.value)} /></div>
          <div className="w-16"><label className={lbl}>দিন</label><input className={inp} type="number" value={p.days} onChange={e => upd(p.id, 'days', e.target.value)} /></div>
          <div className="w-20"><label className={lbl}>দাম ৳</label><input className={inp} type="number" value={p.price} onChange={e => upd(p.id, 'price', e.target.value)} /></div>
          <button className="text-red-400 font-bold px-1 pb-2" onClick={() => setPacks(packs.filter(x => x.id !== p.id))}>✕</button>
        </div>
      ))}
      <button className={btnGhost + ' w-full'} onClick={add}>+ আরও প্যাক যোগ করুন</button>
      {scored.length > 0 && <Result>
        {scored.map(p => <Row key={p.id} k={p.name} v={'প্রতি GB ' + money(p.perGb) + ' · প্রতিদিন ' + money(p.perDay)} />)}
        {best && <Big>সবচেয়ে সাশ্রয়ী: {best.name}</Big>}
      </Result>}
    </div>
  )
}

/* 3 ── গ্যাস বিল হিসাব ── */
export function GasBill() {
  const [mode, setMode] = useState<'flat' | 'meter'>('flat')
  const [burner, setBurner] = useState<'1' | '2'>('2')
  const [units, setUnits] = useState('40'); const [rate, setRate] = useState('18')
  const flat = burner === '1' ? 990 : 1080
  const meterBill = Number(units) * Number(rate)
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={mode === 'flat' ? btn : btnGhost} style={mode === 'flat' ? { background: VIOLET } : {}} onClick={() => setMode('flat')}>মিটার ছাড়া (নির্ধারিত)</button>
        <button className={mode === 'meter' ? btn : btnGhost} style={mode === 'meter' ? { background: VIOLET } : {}} onClick={() => setMode('meter')}>মিটার আছে</button>
      </div>
      {mode === 'flat' ? (
        <>
          <div className="flex gap-2">
            <button className={burner === '1' ? btn : btnGhost} style={burner === '1' ? { background: VIOLET } : {}} onClick={() => setBurner('1')}>এক চুলা</button>
            <button className={burner === '2' ? btn : btnGhost} style={burner === '2' ? { background: VIOLET } : {}} onClick={() => setBurner('2')}>দুই চুলা</button>
          </div>
          <Result><Big>মাসিক বিল: {money(flat)}</Big><p className="text-xs text-gray-400">আবাসিক নির্ধারিত হার (তিতাস) — হার বদলালে বিলও বদলাবে।</p></Result>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2"><Num label="ব্যবহার (ঘনমিটার)" v={units} set={setUnits} /><Num label="হার (৳/ঘনমিটার)" v={rate} set={setRate} /></div>
          <Result><Big>মাসিক বিল: {money(meterBill)}</Big><p className="text-xs text-gray-400">মিটার রিডিং অনুযায়ী। ন্যূনতম চার্জ ও ভ্যাট প্রযোজ্য হতে পারে।</p></Result>
        </>
      )}
    </div>
  )
}

/* 4 ── ওয়াসা পানির বিল ── */
export function WasaBill() {
  const [litre, setLitre] = useState('15000'); const [type, setType] = useState<'res' | 'com'>('res')
  const rate = type === 'res' ? 15.18 : 42
  const water = Number(litre) / 1000 * rate
  const sewer = water * 0.5
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={type === 'res' ? btn : btnGhost} style={type === 'res' ? { background: VIOLET } : {}} onClick={() => setType('res')}>আবাসিক</button>
        <button className={type === 'com' ? btn : btnGhost} style={type === 'com' ? { background: VIOLET } : {}} onClick={() => setType('com')}>বাণিজ্যিক</button>
      </div>
      <Num label="মাসে পানি ব্যবহার (লিটার)" v={litre} set={setLitre} />
      <Result><Big>মোট বিল: {money(water + sewer)}</Big>
        <Row k="পানির চার্জ" v={money(water)} /><Row k="পয়ঃনিষ্কাশন (৫০%)" v={money(sewer)} />
        <p className="text-xs text-gray-400 pt-1">ঢাকা ওয়াসার আনুমানিক হার (প্রতি ১,০০০ লিটারে আবাসিক ৳১৫.১৮)। এলাকা ও হারভেদে বদলাতে পারে।</p></Result>
    </div>
  )
}

/* 5 ── জমির খাজনা আনুমানিক ── */
export function Khajna() {
  const [area, setArea] = useState('10'); const [cat, setCat] = useState('agri')
  const rates: Record<string, { l: string; r: number }> = {
    agri: { l: 'কৃষি জমি', r: 10 }, home: { l: 'আবাসিক', r: 60 }, com: { l: 'বাণিজ্যিক', r: 250 }, ind: { l: 'শিল্প', r: 150 },
  }
  const tax = Number(area) * rates[cat].r
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="জমির পরিমাণ (শতাংশ)" v={area} set={setArea} />
        <div><label className={lbl}>জমির ধরন</label>
          <select className={inp} value={cat} onChange={e => setCat(e.target.value)}>
            {Object.entries(rates).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}
          </select></div>
      </div>
      <Result><Big>বার্ষিক খাজনা আনুমানিক: {money(tax)}</Big>
        <p className="text-xs text-gray-400">এটি শুধু ধারণার জন্য — প্রকৃত খাজনা এলাকা, জরিপ ও সরকারি হার অনুযায়ী হয়। সঠিক হিসাবের জন্য ভূমি অফিসে যাচাই করুন।</p></Result>
    </div>
  )
}

/* 6 ── বাজারের দামের খাতা ── */
export function PriceTrack() {
  type E = { id: string; item: string; price: number; date: string }
  const [list, setList] = useLS<E[]>('mt5-prices', [])
  const [item, setItem] = useState(''); const [price, setPrice] = useState('')
  const add = () => { if (!item.trim() || !(Number(price) > 0)) return; setList([{ id: uid(), item: item.trim(), price: Number(price), date: todayStr() }, ...list]); setItem(''); setPrice('') }
  const items = [...new Set(list.map(e => e.item))]
  return (
    <div className={card}>
      <div className="flex gap-2">
        <input className={inp} placeholder="পণ্যের নাম (যেমন: চাল)" value={item} onChange={e => setItem(e.target.value)} />
        <input className={inp} type="number" placeholder="দাম ৳" value={price} onChange={e => setPrice(e.target.value)} />
        <button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button>
      </div>
      {items.map(it => {
        const rows = list.filter(e => e.item === it)
        const last = rows[0], prev = rows[1]
        const chg = prev ? ((last.price - prev.price) / prev.price) * 100 : 0
        return <div key={it} className="border-b border-slate-50 py-1.5">
          <div className="flex justify-between text-sm"><span className="font-bold">{it}</span><span className="font-extrabold">{money(last.price)}{prev && <span className={chg > 0 ? 'text-red-500' : chg < 0 ? 'text-emerald-600' : 'text-gray-400'}> ({chg > 0 ? '▲' : chg < 0 ? '▼' : '—'} {bn(Math.abs(chg).toFixed(1))}%)</span>}</span></div>
          <p className="text-xs text-gray-400">{rows.slice(0, 3).map(r => bn(r.date) + ': ' + money(r.price)).join(' · ')}</p>
        </div>
      })}
      {list.length > 0 && <button className="text-xs text-red-400 font-bold" onClick={() => setList([])}>সব মুছে ফেলুন</button>}
      {!list.length && <p className="text-sm text-gray-400">নিয়মিত দাম লিখে রাখলে কোন পণ্যের দাম বাড়ছে-কমছে সহজে বুঝতে পারবেন।</p>}
    </div>
  )
}

/* 7 ── উপহারের বাজেট ── */
export function GiftBudget() {
  type G = { id: string; who: string; amount: string; done: boolean }
  const [list, setList] = useLS<G[]>('mt5-gifts', [])
  const [budget, setBudget] = useLS('mt5-gift-budget', '5000')
  const total = list.reduce((s, g) => s + (Number(g.amount) || 0), 0)
  const add = () => setList([...list, { id: uid(), who: '', amount: '', done: false }])
  const upd = (id: string, f: keyof G, v: any) => setList(list.map(g => g.id === id ? { ...g, [f]: v } : g))
  return (
    <div className={card}>
      <Num label="মোট বাজেট (৳)" v={budget} set={setBudget} />
      {list.map(g => (
        <div key={g.id} className="flex gap-1.5 items-center">
          <input type="checkbox" checked={g.done} onChange={e => upd(g.id, 'done', e.target.checked)} className="w-5 h-5 accent-violet-600" />
          <input className={inp} placeholder="কার জন্য" value={g.who} onChange={e => upd(g.id, 'who', e.target.value)} />
          <input className={inp} type="number" placeholder="৳" value={g.amount} onChange={e => upd(g.id, 'amount', e.target.value)} />
          <button className="text-red-400 font-bold px-1" onClick={() => setList(list.filter(x => x.id !== g.id))}>✕</button>
        </div>
      ))}
      <button className={btnGhost + ' w-full'} onClick={add}>+ জন যোগ করুন</button>
      <Result><Big>মোট পরিকল্পনা: {money(total)} / {money(Number(budget) || 0)}</Big>
        <p className="text-sm text-gray-600">{total <= (Number(budget) || 0) ? 'বাজেটের মধ্যে আছে ✓' : 'বাজেট ছাড়িয়ে গেছে ' + money(total - (Number(budget) || 0))}</p></Result>
    </div>
  )
}

/* 8 ── রাইড খরচ ভাগ ── */
export function RideCost() {
  const [fare, setFare] = useState('600'); const [people, setPeople] = useState('4'); const [dist, setDist] = useState('12')
  const F = Number(fare), N = Math.max(1, Number(people) || 1), D = Number(dist)
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="মোট ভাড়া (৳)" v={fare} set={setFare} /><Num label="যাত্রী সংখ্যা" v={people} set={setPeople} /><Num label="দূরত্ব (কিমি)" v={dist} set={setDist} /></div>
      {F > 0 && <Result><Big>জনপ্রতি: {money(F / N)}</Big>
        {D > 0 && <Row k="প্রতি কিমি খরচ" v={money(F / D)} />}
        <Row k="মোট ভাড়া" v={money(F)} bold /></Result>}
    </div>
  )
}

/* 9 ── মাইলেজ হিসাব ── */
export function Mileage() {
  type E = { id: string; odo: number; litre: number; price: number; date: string }
  const [list, setList] = useLS<E[]>('mt5-mileage', [])
  const [odo, setOdo] = useState(''); const [litre, setLitre] = useState(''); const [price, setPrice] = useState('')
  const add = () => { if (!(Number(odo) > 0) || !(Number(litre) > 0)) return; setList([...list, { id: uid(), odo: Number(odo), litre: Number(litre), price: Number(price) || 0, date: todayStr() }].sort((a, b) => a.odo - b.odo)); setOdo(''); setLitre(''); setPrice('') }
  let stats: any = null
  if (list.length >= 2) {
    const dist = list[list.length - 1].odo - list[0].odo
    const fuelUsed = list.slice(1).reduce((s, e) => s + e.litre, 0)
    const cost = list.slice(1).reduce((s, e) => s + e.price, 0)
    if (dist > 0 && fuelUsed > 0) stats = { kmpl: dist / fuelUsed, perKm: cost / dist, dist, cost }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="ওডোমিটার (কিমি)" v={odo} set={setOdo} /><Num label="তেল (লিটার)" v={litre} set={setLitre} /><Num label="দাম (৳)" v={price} set={setPrice} /></div>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={add}>এন্ট্রি যোগ করুন</button>
      {stats && <Result><Big>মাইলেজ: {num2(stats.kmpl)} কিমি/লিটার</Big>
        <Row k="মোট দূরত্ব" v={bn(stats.dist.toLocaleString('en-US')) + ' কিমি'} /><Row k="প্রতি কিমি খরচ" v={money(stats.perKm)} /><Row k="মোট তেলের খরচ" v={money(stats.cost)} /></Result>}
      {list.slice().reverse().slice(0, 5).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{bn(e.date)}</span><span>{bn(e.odo.toLocaleString('en-US'))} কিমি · {num2(e.litre)} লি</span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      <p className="text-xs text-gray-400">প্রতিবার তেল ভরার সময় ওডোমিটার রিডিং লিখুন — দুই বা ততোধিক এন্ট্রি হলেই মাইলেজ হিসাব হবে।</p>
    </div>
  )
}

/* 10 ── ঋণের আগাম পরিশোধ সাশ্রয় ── */
export function PrepaySave() {
  const [loan, setLoan] = useState('500000'); const [rate, setRate] = useState('10'); const [months, setMonths] = useState('60'); const [extra, setExtra] = useState('2000')
  const P = Number(loan), r = Number(rate) / 100 / 12, n = Number(months), X = Number(extra)
  const emi = P > 0 && n > 0 ? (r > 0 ? P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : P / n) : 0
  const simulate = (pay: number) => { let bal = P, m = 0, interest = 0; while (bal > 0 && m < 1200) { const i = bal * r; interest += i; bal = bal + i - pay; m++ } return { m, interest } }
  const base = emi > 0 ? simulate(emi) : { m: 0, interest: 0 }
  const withX = emi > 0 ? simulate(emi + X) : { m: 0, interest: 0 }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="ঋণের পরিমাণ (৳)" v={loan} set={setLoan} /><Num label="সুদ (%/বছর)" v={rate} set={setRate} /><Num label="মেয়াদ (মাস)" v={months} set={setMonths} /><Num label="প্রতি মাসে অতিরিক্ত (৳)" v={extra} set={setExtra} /></div>
      {emi > 0 && <Result><Big>সুদ বাঁচবে: {money(base.interest - withX.interest)}</Big>
        <Row k="সাধারণ কিস্তি (EMI)" v={money(emi)} />
        <Row k="স্বাভাবিক মেয়াদ" v={bn(base.m) + ' মাস'} />
        <Row k="অতিরিক্ত দিলে মেয়াদ" v={bn(withX.m) + ' মাস (' + bn(base.m - withX.m) + ' মাস আগে শেষ)'} bold /></Result>}
    </div>
  )
}

/* 11 ── পে-ডে পর্যন্ত বাজেট ── */
export function PaydayBudget() {
  const [balance, setBalance] = useState('8000'); const [payday, setPayday] = useState('')
  const days = payday ? Math.max(0, Math.ceil((new Date(payday + 'T00:00').getTime() - new Date(todayStr() + 'T00:00').getTime()) / 86400000)) : 0
  const B = Number(balance)
  return (
    <div className={card}>
      <Num label="হাতে আছে (৳)" v={balance} set={setBalance} />
      <div><label className={lbl}>পরের বেতনের তারিখ</label><input className={inp} type="date" value={payday} onChange={e => setPayday(e.target.value)} /></div>
      {payday && days > 0 && <Result><Big>প্রতিদিন খরচ করা যাবে: {money(B / days)}</Big>
        <Row k="বাকি দিন" v={bn(days) + ' দিন'} /><Row k="সাপ্তাহিক বাজেট" v={money(B / days * 7)} /></Result>}
      {payday && days === 0 && <Result><Big>আজই বেতনের দিন!</Big></Result>}
    </div>
  )
}

/* 12 ── দান-সদকার খাতা ── */
export function CharityLog() {
  type E = { id: string; what: string; amount: number; date: string }
  const [list, setList] = useLS<E[]>('mt5-charity', [])
  const [what, setWhat] = useState(''); const [amount, setAmount] = useState('')
  const add = () => { if (!(Number(amount) > 0)) return; setList([{ id: uid(), what: what.trim() || 'সদকা', amount: Number(amount), date: todayStr() }, ...list]); setWhat(''); setAmount('') }
  const month = todayStr().slice(0, 7)
  const mTotal = list.filter(e => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0)
  const total = list.reduce((s, e) => s + e.amount, 0)
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="কোথায়/কীসে দিলেন" value={what} onChange={e => setWhat(e.target.value)} /><input className={inp} type="number" placeholder="৳" value={amount} onChange={e => setAmount(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      <Result><Big>এই মাসে মোট দান: {money(mTotal)}</Big><Row k="সর্বমোট (এই খাতায়)" v={money(total)} bold /></Result>
      {list.slice(0, 8).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{e.what} <span className="text-gray-400 text-xs">{bn(e.date)}</span></span><span className="font-bold">{money(e.amount)}</span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      <p className="text-xs text-gray-400">দান গোপন রাখাই উত্তম — এই খাতা শুধু নিজের হিসাবের জন্য, এই ডিভাইসেই থাকে।</p>
    </div>
  )
}

/* 13 ── ব্রেক-ইভেন হিসাব ── */
export function BreakEven() {
  const [fixed, setFixed] = useState('50000'); const [price, setPrice] = useState('500'); const [cost, setCost] = useState('300')
  const F = Number(fixed), P = Number(price), C = Number(cost), margin = P - C
  const units = margin > 0 ? Math.ceil(F / margin) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="মাসিক স্থায়ী খরচ (৳)" v={fixed} set={setFixed} /><Num label="বিক্রয়মূল্য/টি (৳)" v={price} set={setPrice} /><Num label="উৎপাদন খরচ/টি (৳)" v={cost} set={setCost} /></div>
      {margin > 0 ? <Result><Big>ব্রেক-ইভেন: মাসে {bn(units.toLocaleString('en-US'))}টি বিক্রি</Big>
        <Row k="প্রতি ইউনিটে লাভ" v={money(margin)} /><Row k="ব্রেক-ইভেন বিক্রয়মূল্য" v={money(units * P)} bold /></Result>
      : <p className="text-sm text-red-400 font-bold">বিক্রয়মূল্য উৎপাদন খরচের চেয়ে বেশি হতে হবে।</p>}
    </div>
  )
}

/* 14 ── ফ্রিল্যান্স রেট হিসাব ── */
export function FreelanceRate() {
  const [target, setTarget] = useState('60000'); const [days, setDays] = useState('22'); const [hours, setHours] = useState('6'); const [exp, setExp] = useState('15')
  const T = Number(target), D = Number(days), H = Number(hours), E = Number(exp) / 100
  const gross = T / (1 - E || 1)
  const hourly = D > 0 && H > 0 ? gross / (D * H) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="মাসে লক্ষ্য আয় (৳)" v={target} set={setTarget} /><Num label="মাসে কাজের দিন" v={days} set={setDays} /><Num label="দিনে বিলযোগ্য ঘণ্টা" v={hours} set={setHours} /><Num label="খরচ/ট্যাক্স সংরক্ষণ (%)" v={exp} set={setExp} /></div>
      {hourly > 0 && <Result><Big>ঘণ্টা-রেট: {money(hourly)}</Big>
        <Row k="দৈনিক রেট" v={money(hourly * H)} /><Row k="মাসে মোট বিল করতে হবে" v={money(gross)} bold /></Result>}
    </div>
  )
}

/* 15 ── পড়াশোনার বার্ষিক খরচ ── */
export function SchoolFees() {
  const [monthly, setMonthly] = useState('3000'); const [months, setMonths] = useState('12'); const [admission, setAdmission] = useState('10000'); const [exam, setExam] = useState('2000'); const [books, setBooks] = useState('5000'); const [transport, setTransport] = useState('1000')
  const total = Number(monthly) * Number(months) + Number(admission) + Number(exam) + Number(books) + Number(transport) * Number(months)
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="মাসিক বেতন/কোচিং (৳)" v={monthly} set={setMonthly} /><Num label="মাস" v={months} set={setMonths} />
        <Num label="ভর্তি ফি (৳)" v={admission} set={setAdmission} /><Num label="পরীক্ষা ফি (৳)" v={exam} set={setExam} />
        <Num label="বই-খাতা (৳)" v={books} set={setBooks} /><Num label="মাসিক যাতায়াত (৳)" v={transport} set={setTransport} />
      </div>
      <Result><Big>বছরে মোট: {money(total)}</Big><Row k="মাসে গড় খরচ" v={money(total / 12)} bold /></Result>
    </div>
  )
}

/* 16 ── অনুষ্ঠানের খরচ পরিকল্পনা ── */
export function WeddingCost() {
  const [guests, setGuests] = useState('300'); const [perHead, setPerHead] = useState('450'); const [venue, setVenue] = useState('80000'); const [decor, setDecor] = useState('30000'); const [other, setOther] = useState('50000')
  const food = Number(guests) * Number(perHead)
  const total = food + Number(venue) + Number(decor) + Number(other)
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="অতিথি সংখ্যা" v={guests} set={setGuests} /><Num label="জনপ্রতি খাবার (৳)" v={perHead} set={setPerHead} />
        <Num label="ভেন্যু ভাড়া (৳)" v={venue} set={setVenue} /><Num label="সাজসজ্জা (৳)" v={decor} set={setDecor} />
        <Num label="অন্যান্য (৳)" v={other} set={setOther} />
      </div>
      <Result><Big>মোট আনুমানিক: {money(total)}</Big>
        <Row k="খাবার" v={money(food)} /><Row k="জনপ্রতি মোট খরচ" v={money(Number(guests) > 0 ? total / Number(guests) : 0)} bold /></Result>
    </div>
  )
}

/* 17 ── কোরবানির ভাগের হিসাব ── */
export function QurbaniShare() {
  const [price, setPrice] = useState('140000'); const [shares, setShares] = useState('7'); const [extra, setExtra] = useState('5000')
  const P = Number(price), S = Math.max(1, Number(shares) || 1)
  const per = (P + Number(extra)) / S
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="পশুর দাম (৳)" v={price} set={setPrice} /><Num label="ভাগের সংখ্যা" v={shares} set={setShares} /><Num label="অন্যান্য খরচ (৳)" v={extra} set={setExtra} /></div>
      <Result><Big>প্রতি ভাগ: {money(per)}</Big>
        <Row k="মোট খরচ" v={money(P + Number(extra))} bold />
        <p className="text-xs text-gray-400 pt-1">গরু/মহিষ/উটে সর্বোচ্চ ৭ ভাগ, ছাগল/ভেড়ায় ১ ভাগ। মাসআলার জন্য স্থানীয় আলেমের পরামর্শ নিন।</p></Result>
    </div>
  )
}

/* 18 ── গ্র্যাচুইটি আনুমানিক ── */
export function PensionCalc() {
  const [basic, setBasic] = useState('30000'); const [service, setService] = useState('25')
  const B = Number(basic), Y = Number(service)
  const gratuity = B * Math.max(0, Y) * 2
  const pension = B * 0.45
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="শেষ মূল বেতন (৳)" v={basic} set={setBasic} /><Num label="চাকরির মেয়াদ (বছর)" v={service} set={setService} /></div>
      <Result><Big>আনুমানিক গ্র্যাচুইটি: {money(gratuity)}</Big>
        <Row k="আনুমানিক মাসিক পেনশন (মূল বেতনের ~৪৫%)" v={money(pension)} />
        <p className="text-xs text-gray-400 pt-1">সরকারি চাকরির সাধারণ ধারণা অনুযায়ী আনুমানিক — প্রকৃত হিসাব পেনশন বিধি ও সর্বশেষ প্রজ্ঞাপন অনুযায়ী হয়।</p></Result>
    </div>
  )
}

/* ════════ রূপান্তর ════════ */

/* 19 ── মন-সের ⇄ কেজি ── */
export function BdWeight() {
  const [v, setV] = useState('1'); const [from, setFrom] = useState('mon')
  const toKg: Record<string, number> = { mon: 37.3242, ser: 0.933104, chotak: 0.058319, kg: 1, g: 0.001 }
  const names: Record<string, string> = { mon: 'মন', ser: 'সের', chotak: 'ছটাক', kg: 'কেজি', g: 'গ্রাম' }
  const kg = (Number(v) || 0) * toKg[from]
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="পরিমাণ" v={v} set={setV} />
        <div><label className={lbl}>একক</label><select className={inp} value={from} onChange={e => setFrom(e.target.value)}>{Object.keys(toKg).map(k => <option key={k} value={k}>{names[k]}</option>)}</select></div>
      </div>
      <Result>{Object.keys(toKg).map(k => <Row key={k} k={names[k]} v={num2(kg / toKg[k])} bold={k === 'kg'} />)}
        <p className="text-xs text-gray-400 pt-1">১ মন = ৪০ সের ≈ ৩৭.৩২৪২ কেজি (বাংলাদেশের প্রচলিত মান)।</p></Result>
    </div>
  )
}

/* 20 ── রান্নার মাপ রূপান্তর ── */
export function CookConv() {
  const ing: Record<string, { l: string; cup: number }> = {
    flour: { l: 'ময়দা/আটা', cup: 120 }, sugar: { l: 'চিনি', cup: 200 }, rice: { l: 'চাল', cup: 185 }, oil: { l: 'তেল', cup: 218 }, milk: { l: 'দুধ', cup: 245 }, water: { l: 'পানি', cup: 236 },
  }
  const [k, setK] = useState('flour'); const [amt, setAmt] = useState('1'); const [unit, setUnit] = useState('cup')
  const gPer: Record<string, number> = { cup: ing[k].cup, tbsp: ing[k].cup / 16, tsp: ing[k].cup / 48 }
  const grams = (Number(amt) || 0) * (unit === 'g' ? 1 : gPer[unit])
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <div><label className={lbl}>উপকরণ</label><select className={inp} value={k} onChange={e => setK(e.target.value)}>{Object.entries(ing).map(([kk, v]) => <option key={kk} value={kk}>{v.l}</option>)}</select></div>
        <Num label="পরিমাণ" v={amt} set={setAmt} />
        <div><label className={lbl}>একক</label><select className={inp} value={unit} onChange={e => setUnit(e.target.value)}><option value="cup">কাপ</option><option value="tbsp">টেবিল চামচ</option><option value="tsp">চা চামচ</option><option value="g">গ্রাম</option></select></div>
      </div>
      <Result><Big>{ing[k].l}: {num2(grams)} গ্রাম</Big>
        <Row k="কাপে" v={num2(grams / ing[k].cup)} /><Row k="টেবিল চামচে" v={num2(grams / (ing[k].cup / 16))} /><Row k="চা চামচে" v={num2(grams / (ing[k].cup / 48))} /></Result>
    </div>
  )
}

/* 21 ── কাগজের সাইজ ── */
export function PaperSize() {
  const sizes = [
    { n: 'A3', w: 297, h: 420 }, { n: 'A4', w: 210, h: 297 }, { n: 'A5', w: 148, h: 210 }, { n: 'A6', w: 105, h: 148 },
    { n: 'লিগ্যাল', w: 216, h: 356 }, { n: 'লেটার', w: 216, h: 279 }, { n: 'এক্সিকিউটিভ', w: 184, h: 267 }, { n: 'B5', w: 176, h: 250 },
  ]
  const [sel, setSel] = useState(sizes[1])
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-2">{sizes.map(s => <button key={s.n} className={sel.n === s.n ? btn : btnGhost} style={sel.n === s.n ? { background: VIOLET } : {}} onClick={() => setSel(s)}>{s.n}</button>)}</div>
      <Result><Big>{sel.n}: {bn(sel.w)} × {bn(sel.h)} মিমি</Big>
        <Row k="ইঞ্চিতে" v={num2(sel.w / 25.4) + ' × ' + num2(sel.h / 25.4) + ' ইঞ্চি'} />
        <Row k="A4-এর তুলনায় ক্ষেত্রফল" v={num2((sel.w * sel.h) / (210 * 297) * 100) + '%'} /></Result>
    </div>
  )
}

/* 22 ── রুপার দাম হিসাব ── */
export function SilverCalc() {
  const [vori, setVori] = useState('2200'); const [amt, setAmt] = useState('5'); const [unit, setUnit] = useState('vori')
  const perGram = Number(vori) / 11.664
  const grams = unit === 'vori' ? Number(amt) * 11.664 : unit === 'tola' ? Number(amt) * 11.664 : Number(amt)
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="প্রতি ভরি রুপার দাম (৳)" v={vori} set={setVori} /><Num label="পরিমাণ" v={amt} set={setAmt} />
        <div><label className={lbl}>একক</label><select className={inp} value={unit} onChange={e => setUnit(e.target.value)}><option value="vori">ভরি</option><option value="gram">গ্রাম</option></select></div>
      </div>
      <Result><Big>দাম: {money(perGram * grams)}</Big><Row k="ওজন" v={num2(grams) + ' গ্রাম'} /><Row k="প্রতি গ্রাম" v={money(perGram)} /></Result>
    </div>
  )
}

/* 23 ── আংটির সাইজ রূপান্তর ── */
export function RingSize() {
  const [mm, setMm] = useState('18.1')
  const d = Number(mm)
  const us = (d - 11.63) / 0.812
  const eu = d * Math.PI
  return (
    <div className={card}>
      <Num label="আঙুলের ভেতরের ব্যাস (মিমি)" v={mm} set={setMm} />
      {d > 10 && d < 30 && <Result><Big>US সাইজ: {num2(us)}</Big>
        <Row k="ভেতরের পরিধি (EU)" v={num2(eu) + ' মিমি'} />
        <Row k="বাংলাদেশে প্রচলিত নম্বর (আনুমানিক)" v={bn(Math.round(us + 7))} />
        <p className="text-xs text-gray-400 pt-1">আঙুলে সুতা/কাগজ পেঁচিয়ে পরিধি মেপে π (৩.১৪১৬) দিয়ে ভাগ করলেই ব্যাস পাবেন।</p></Result>}
    </div>
  )
}

/* 24 ── ফন্ট সাইজ রূপান্তর ── */
export function FontPx() {
  const [v, setV] = useState('16'); const [from, setFrom] = useState('px'); const [base, setBase] = useState('16')
  const B = Number(base) || 16
  const px = from === 'px' ? Number(v) : from === 'pt' ? Number(v) * 96 / 72 : from === 'rem' ? Number(v) * B : Number(v) / 100 * B
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="মান" v={v} set={setV} />
        <div><label className={lbl}>একক</label><select className={inp} value={from} onChange={e => setFrom(e.target.value)}><option value="px">px</option><option value="pt">pt</option><option value="rem">rem</option><option value="percent">%</option></select></div>
        <Num label="বেস (px)" v={base} set={setBase} />
      </div>
      <Result><Row k="px" v={num2(px)} bold /><Row k="pt" v={num2(px * 72 / 96)} /><Row k="rem" v={num2(px / B)} /><Row k="em (%)" v={num2(px / B * 100) + '%'} /></Result>
    </div>
  )
}

/* 25 ── পর্দার অনুপাত হিসাব ── */
export function AspectRatio() {
  const [w, setW] = useState('1920'); const [h, setH] = useState('1080')
  const W = Number(w), H = Number(h)
  const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a
  const g = W > 0 && H > 0 ? gcd(W, H) : 1
  const [nh, setNh] = useState('720')
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="প্রস্থ (px)" v={w} set={setW} /><Num label="উচ্চতা (px)" v={h} set={setH} /></div>
      {W > 0 && H > 0 && <Result><Big>অনুপাত: {bn(W / g)}:{bn(H / g)}</Big>
        <Row k="দশমিক অনুপাত" v={num2(W / H)} />
        <div className="pt-2"><label className={lbl}>নতুন উচ্চতা দিলে প্রস্থ</label><input className={inp} type="number" value={nh} onChange={e => setNh(e.target.value)} /></div>
        <Row k="প্রস্থ হবে" v={bn(Math.round(W / H * (Number(nh) || 0))) + ' px'} bold /></Result>}
    </div>
  )
}

/* ════════ সময় ও তারিখ ════════ */

/* 26 ── জন্মদিনের বাকি দিন ── */
export function BirthdayLeft() {
  const [dob, setDob] = useState('')
  let out: any = null
  if (dob) {
    const b = new Date(dob + 'T00:00'), now = new Date(todayStr() + 'T00:00')
    let next = new Date(now.getFullYear(), b.getMonth(), b.getDate())
    if (next < now) next = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate())
    out = { days: Math.round((next.getTime() - now.getTime()) / 86400000), age: next.getFullYear() - b.getFullYear(), wd: next.toLocaleDateString('bn-BD', { weekday: 'long' }) }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>জন্ম তারিখ</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {out && <Result><Big>{out.days === 0 ? 'আজই জন্মদিন! শুভ জন্মদিন' : 'আর মাত্র ' + bn(out.days) + ' দিন'}</Big>
        <Row k="বয়স হবে" v={bn(out.age) + ' বছর'} /><Row k="বার হবে" v={out.wd} /></Result>}
    </div>
  )
}

/* 27 ── বিবাহবার্ষিকী কাউন্টার ── */
export function Anniversary() {
  const [date, setDate] = useState('')
  let out: any = null
  if (date) {
    const w = new Date(date + 'T00:00'), now = new Date(todayStr() + 'T00:00')
    const totalDays = Math.round((now.getTime() - w.getTime()) / 86400000)
    let next = new Date(now.getFullYear(), w.getMonth(), w.getDate())
    if (next < now) next = new Date(now.getFullYear() + 1, w.getMonth(), w.getDate())
    out = { years: next.getFullYear() - w.getFullYear(), left: Math.round((next.getTime() - now.getTime()) / 86400000), totalDays }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>বিবাহের তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      {out && out.totalDays >= 0 && <Result><Big>একসাথে {bn(out.totalDays.toLocaleString('en-US'))} দিন</Big>
        <Row k="আসছে" v={bn(out.years) + 'তম বার্ষিকী'} /><Row k="বাকি" v={out.left === 0 ? 'আজই বার্ষিকী!' : bn(out.left) + ' দিন'} bold /></Result>}
    </div>
  )
}

/* 28 ── চাকরির মেয়াদ হিসাব ── */
export function JobTenure() {
  const [join, setJoin] = useState(''); const [dob, setDob] = useState('')
  let svc: any = null, ret: any = null
  if (join) {
    const j = new Date(join + 'T00:00'), now = new Date()
    let y = now.getFullYear() - j.getFullYear(), m = now.getMonth() - j.getMonth(), d = now.getDate() - j.getDate()
    if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate() }
    if (m < 0) { y--; m += 12 }
    svc = { y, m, d }
  }
  if (dob) {
    const b = new Date(dob + 'T00:00'); const r = new Date(b.getFullYear() + 59, b.getMonth(), b.getDate())
    ret = { date: r.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }), days: Math.max(0, Math.round((r.getTime() - Date.now()) / 86400000)) }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>যোগদানের তারিখ</label><input className={inp} type="date" value={join} onChange={e => setJoin(e.target.value)} /></div>
      <div><label className={lbl}>জন্ম তারিখ (অবসরের হিসাবের জন্য)</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {svc && <Result><Big>চাকরির মেয়াদ: {bn(svc.y)} বছর {bn(svc.m)} মাস {bn(svc.d)} দিন</Big>
        {ret && <Row k="অবসর (৫৯ বছর বয়সে)" v={ret.date + ' · বাকি ' + bn(ret.days.toLocaleString('en-US')) + ' দিন'} bold />}</Result>}
    </div>
  )
}

/* 29 ── অনুষ্ঠানের কাউন্টডাউন তালিকা ── */
export function EventList() {
  type E = { id: string; name: string; date: string }
  const [list, setList] = useLS<E[]>('mt5-events', [])
  const [name, setName] = useState(''); const [date, setDate] = useState('')
  const add = () => { if (!name.trim() || !date) return; setList([...list, { id: uid(), name: name.trim(), date }].sort((a, b) => a.date < b.date ? -1 : 1)); setName(''); setDate('') }
  const now = new Date(todayStr() + 'T00:00').getTime()
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="অনুষ্ঠানের নাম" value={name} onChange={e => setName(e.target.value)} /><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.map(e => { const d = Math.round((new Date(e.date + 'T00:00').getTime() - now) / 86400000); return (
        <div key={e.id} className="flex justify-between items-center border-b border-slate-50 py-2">
          <div><p className="font-bold text-sm">{e.name}</p><p className="text-xs text-gray-400">{new Date(e.date + 'T00:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })}</p></div>
          <span className="font-extrabold" style={{ color: VIOLET }}>{d === 0 ? 'আজ!' : d > 0 ? bn(d) + ' দিন বাকি' : bn(-d) + ' দিন আগে'}</span>
          <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button>
        </div>) })}
      {!list.length && <p className="text-sm text-gray-400">পরীক্ষা, ভ্রমণ, পারিবারিক অনুষ্ঠান — সব কাউন্টডাউন এক জায়গায় রাখুন।</p>}
    </div>
  )
}

/* 30 ── স্কুল ভর্তির বয়স যাচাই ── */
export function SchoolAge() {
  const [dob, setDob] = useState(''); const [year, setYear] = useState(String(new Date().getFullYear() + 1))
  let out: any = null
  if (dob) {
    const b = new Date(dob + 'T00:00'), cut = new Date(Number(year), 0, 1)
    let y = cut.getFullYear() - b.getFullYear(), m = cut.getMonth() - b.getMonth(), d = cut.getDate() - b.getDate()
    if (d < 0) { m--; d += new Date(cut.getFullYear(), cut.getMonth(), 0).getDate() }
    if (m < 0) { y--; m += 12 }
    out = { y, m, d, ok: y >= 5 }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>শিশুর জন্ম তারিখ</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
        <Num label="ভর্তির বছর" v={year} set={setYear} />
      </div>
      {out && <Result><Big>{bn(year)} সালের ১ জানুয়ারিতে বয়স: {bn(out.y)} বছর {bn(out.m)} মাস</Big>
        <p className="text-sm text-gray-600">{out.ok ? 'প্রথম শ্রেণিতে ভর্তির বয়স (সাধারণত ৫+) হয়েছে ✓' : 'সাধারণত আরও কিছুদিন অপেক্ষা করতে হতে পারে'}</p>
        <p className="text-xs text-gray-400">বিদ্যালয়ভেদে নিয়ম বদলাতে পারে — সংশ্লিষ্ট বিদ্যালয়ে যাচাই করুন।</p></Result>}
    </div>
  )
}

/* 31 ── অধিবর্ষ ও শতাব্দী ── */
export function LeapCheck() {
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const Y = Number(year)
  const leap = Y > 0 && (Y % 400 === 0 || (Y % 4 === 0 && Y % 100 !== 0))
  let nextLeap = Y; while (!(nextLeap % 400 === 0 || (nextLeap % 4 === 0 && nextLeap % 100 !== 0))) nextLeap++
  return (
    <div className={card}>
      <Num label="বছর" v={year} set={setYear} />
      {Y > 0 && <Result><Big>{bn(Y)} সাল {leap ? 'অধিবর্ষ (লিপ ইয়ার)' : 'সাধারণ বছর'}</Big>
        <Row k="শতাব্দী" v={bn(Math.ceil(Y / 100)) + 'তম'} /><Row k="দশক" v={bn(Math.floor(Y / 10) * 10) + '-এর দশক'} />
        <Row k="ফেব্রুয়ারি মাস" v={leap ? '২৯ দিন' : '২৮ দিন'} />
        {!leap && <Row k="পরের অধিবর্ষ" v={bn(nextLeap)} />}</Result>}
    </div>
  )
}

/* 32 ── কিস্তির তারিখের তালিকা ── */
export function InstallDates() {
  const [start, setStart] = useState(todayStr()); const [count, setCount] = useState('12'); const [amt, setAmt] = useState('5000')
  const rows: string[] = []
  if (start) { const s = new Date(start + 'T00:00'); for (let i = 0; i < Math.min(60, Number(count) || 0); i++) { const d = new Date(s.getFullYear(), s.getMonth() + i, s.getDate()); rows.push(d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })) } }
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <div><label className={lbl}>প্রথম কিস্তি</label><input className={inp} type="date" value={start} onChange={e => setStart(e.target.value)} /></div>
        <Num label="কিস্তির সংখ্যা" v={count} set={setCount} /><Num label="প্রতি কিস্তি (৳)" v={amt} set={setAmt} />
      </div>
      {rows.length > 0 && <Result><Big>মোট: {money(Number(amt) * rows.length)}</Big>
        <div className="text-left space-y-1 pt-1 max-h-56 overflow-auto">{rows.map((r, i) => <p key={i} className="text-sm text-gray-600">{bn(i + 1)}. {r} — {money(Number(amt))}</p>)}</div>
        <button className={btnGhost + ' w-full mt-2'} onClick={() => copy(rows.map((r, i) => `${i + 1}. ${r} — ${amt} টাকা`).join('\n'))}>তালিকা কপি করুন</button></Result>}
    </div>
  )
}

/* ════════ স্বাস্থ্য ════════ */

/* 33 ── মাসিক চক্র হিসাব ── */
export function CycleCalc() {
  const [last, setLast] = useState(''); const [len, setLen] = useState('28')
  let out: any = null
  if (last) {
    const L = Number(len) || 28, base = new Date(last + 'T00:00')
    const add = (d: number) => { const x = new Date(base); x.setDate(x.getDate() + d); return x.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long' }) }
    out = { next: add(L), ovu: add(L - 14), fert: add(L - 19) + ' — ' + add(L - 10) }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>সর্বশেষ মাসিকের প্রথম দিন</label><input className={inp} type="date" value={last} onChange={e => setLast(e.target.value)} /></div>
        <Num label="চক্রের দৈর্ঘ্য (দিন)" v={len} set={setLen} />
      </div>
      {out && <Result><Row k="পরের মাসিক (আনুমানিক)" v={out.next} bold /><Row k="ডিম্বস্ফোটন (আনুমানিক)" v={out.ovu} /><Row k="উর্বর সময়" v={out.fert} />
        <p className="text-xs text-gray-400 pt-1">এটি গড় হিসাব — চক্র অনিয়মিত হলে তারিখ বদলাতে পারে। চিকিৎসকের পরামর্শের বিকল্প নয়।</p></Result>}
    </div>
  )
}

/* 34 ── শিশুর বৃদ্ধি যাচাই ── */
export function ChildGrowth() {
  const ref: [number, number, number, number, number][] = [
    [0, 3.3, 2.5, 4.4, 49.5], [3, 6.0, 4.5, 7.5, 61], [6, 7.6, 5.8, 9.4, 67], [9, 8.8, 6.7, 10.9, 72], [12, 9.5, 7.2, 11.8, 75.5],
    [18, 10.8, 8.2, 13.4, 82], [24, 12.0, 9.2, 14.8, 87], [36, 14.0, 10.8, 17.5, 95], [48, 16.0, 12.3, 20.0, 103], [60, 18.0, 14.0, 22.5, 110],
  ]
  const [months, setMonths] = useState('12'); const [w, setW] = useState(''); const [h, setH] = useState('')
  const M = Number(months)
  const row = ref.reduce((a, b) => Math.abs(b[0] - M) < Math.abs(a[0] - M) ? b : a, ref[0])
  const W = Number(w), H = Number(h)
  const judge = (v: number, lo: number, hi: number) => v <= 0 ? '' : v < lo ? 'গড়ের চেয়ে কম' : v > hi ? 'গড়ের চেয়ে বেশি' : 'স্বাভাবিক সীমায় ✓'
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="বয়স (মাস)" v={months} set={setMonths} /><Num label="ওজন (কেজি)" v={w} set={setW} /><Num label="উচ্চতা (সেমি)" v={h} set={setH} /></div>
      <Result>
        <Row k="এই বয়সে গড় ওজন" v={num2(row[1]) + ' কেজি (সীমা ' + num2(row[2]) + '–' + num2(row[3]) + ')'} />
        {W > 0 && <Row k="আপনার শিশুর ওজন" v={judge(W, row[2], row[3])} bold />}
        <Row k="এই বয়সে গড় উচ্চতা" v={num2(row[4]) + ' সেমি'} />
        <p className="text-xs text-gray-400 pt-1">আনুমানিক গড় মানের ভিত্তিতে ধারণা মাত্র। উদ্বেগ থাকলে শিশু-চিকিৎসকের কাছে যান।</p></Result>
    </div>
  )
}

/* 35 ── রক্তদানের সময় হিসাব ── */
export function BloodDonor() {
  const [last, setLast] = useState('')
  let out: any = null
  if (last) {
    const l = new Date(last + 'T00:00'); const next = new Date(l); next.setMonth(next.getMonth() + 4)
    const days = Math.round((next.getTime() - Date.now()) / 86400000)
    out = { next: next.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }), days }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>সর্বশেষ রক্তদানের তারিখ</label><input className={inp} type="date" value={last} onChange={e => setLast(e.target.value)} /></div>
      {out && <Result><Big>{out.days <= 0 ? 'এখন আবার রক্ত দিতে পারবেন ✓' : 'আরও ' + bn(out.days) + ' দিন অপেক্ষা করুন'}</Big>
        <Row k="পরের সম্ভাব্য তারিখ" v={out.next} bold />
        <p className="text-xs text-gray-400 pt-1">সাধারণত পূর্ণ রক্তদানের পর অন্তত ৪ মাস বিরতি দেওয়া হয়। ওজন ৫০ কেজির কম হলে বা অসুস্থ থাকলে রক্ত দেবেন না।</p></Result>}
    </div>
  )
}

/* 36 ── ক্যাফেইন হিসাব ── */
export function Caffeine() {
  const drinks = [
    { n: 'চা (১ কাপ)', mg: 50 }, { n: 'কফি (১ কাপ)', mg: 95 }, { n: 'এসপ্রেসো (১ শট)', mg: 63 },
    { n: 'কোল্ড ড্রিংকস (৩৫০মিলি)', mg: 35 }, { n: 'এনার্জি ড্রিংক (২৫০মিলি)', mg: 80 }, { n: 'ডার্ক চকলেট (৫০গ্রা)', mg: 25 },
  ]
  const [counts, setCounts] = useState<Record<number, number>>({})
  const total = drinks.reduce((s, d, i) => s + d.mg * (counts[i] || 0), 0)
  return (
    <div className={card}>
      {drinks.map((d, i) => (
        <div key={i} className="flex justify-between items-center border-b border-slate-50 py-1.5">
          <span className="text-sm font-semibold">{d.n} <span className="text-gray-400 text-xs">({bn(d.mg)} মিগ্রা)</span></span>
          <span className="flex items-center gap-2">
            <button className={btnGhost + ' !py-1 !px-3'} onClick={() => setCounts({ ...counts, [i]: Math.max(0, (counts[i] || 0) - 1) })}>−</button>
            <b>{bn(counts[i] || 0)}</b>
            <button className={btnGhost + ' !py-1 !px-3'} onClick={() => setCounts({ ...counts, [i]: (counts[i] || 0) + 1 })}>+</button>
          </span>
        </div>
      ))}
      <Result><Big>আজ মোট ক্যাফেইন: {bn(total)} মিগ্রা</Big>
        <p className="text-sm text-gray-600">{total === 0 ? 'কিছু যোগ করুন' : total <= 200 ? 'নিরাপদ সীমায় আছে ✓' : total <= 400 ? 'সীমার কাছাকাছি — প্রাপ্তবয়স্কদের দৈনিক সর্বোচ্চ ~৪০০ মিগ্রা' : 'সীমা ছাড়িয়েছে — কমানো উচিত'}</p></Result>
    </div>
  )
}

/* 37 ── ঘুমের খাতা ── */
export function SleepLog() {
  type E = { id: string; date: string; hours: number }
  const [list, setList] = useLS<E[]>('mt5-sleep', [])
  const [hrs, setHrs] = useState('')
  const add = () => { const v = Number(hrs); if (!(v > 0 && v <= 24)) return; const t = todayStr(); setList([{ id: uid(), date: t, hours: v }, ...list.filter(e => e.date !== t)]); setHrs('') }
  const week = list.slice(0, 7)
  const avg = week.length ? week.reduce((s, e) => s + e.hours, 0) / week.length : 0
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} type="number" step="0.5" placeholder="গতরাতে কত ঘণ্টা ঘুম?" value={hrs} onChange={e => setHrs(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {week.length > 0 && <Result><Big>গত {bn(week.length)} রাতের গড়: {num2(avg)} ঘণ্টা</Big><p className="text-sm text-gray-600">{avg >= 7 ? 'ভালো ঘুম হচ্ছে ✓' : 'প্রাপ্তবয়স্কদের জন্য ৭–৯ ঘণ্টা ঘুম দরকার'}</p></Result>}
      {list.slice(0, 7).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{bn(e.date)}</span><b>{num2(e.hours)} ঘণ্টা</b><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
    </div>
  )
}

/* 38 ── টিকার রেকর্ড খাতা ── */
export function VaccineLog() {
  type E = { id: string; name: string; date: string; note: string }
  const [list, setList] = useLS<E[]>('mt5-vaccine', [])
  const [name, setName] = useState(''); const [date, setDate] = useState(todayStr()); const [note, setNote] = useState('')
  const add = () => { if (!name.trim() || !date) return; setList([{ id: uid(), name: name.trim(), date, note }, ...list]); setName(''); setNote('') }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <input className={inp} placeholder="টিকার নাম" value={name} onChange={e => setName(e.target.value)} />
        <input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} />
      </div>
      <input className={inp} placeholder="কার / নোট (ঐচ্ছিক)" value={note} onChange={e => setNote(e.target.value)} />
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={add}>রেকর্ড যোগ করুন</button>
      {list.map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1.5"><span><b>{e.name}</b> <span className="text-gray-400 text-xs">{bn(e.date)}{e.note ? ' · ' + e.note : ''}</span></span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      {!list.length && <p className="text-sm text-gray-400">নিজের ও পরিবারের নেওয়া টিকার রেকর্ড এখানে রাখুন।</p>}
    </div>
  )
}

/* 39 ── উপসর্গের খাতা ── */
export function SymptomLog() {
  type E = { id: string; date: string; text: string; sev: number }
  const [list, setList] = useLS<E[]>('mt5-symptom', [])
  const [text, setText] = useState(''); const [sev, setSev] = useState(2)
  const add = () => { if (!text.trim()) return; setList([{ id: uid(), date: todayStr(), text: text.trim(), sev }, ...list]); setText('') }
  return (
    <div className={card}>
      <input className={inp} placeholder="উপসর্গ লিখুন (যেমন: মাথাব্যথা, হালকা জ্বর)" value={text} onChange={e => setText(e.target.value)} />
      <div><label className={lbl}>তীব্রতা: {bn(sev)}/৫</label><input type="range" min={1} max={5} value={sev} onChange={e => setSev(Number(e.target.value))} className="w-full accent-violet-600" /></div>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={add}>যোগ করুন</button>
      {list.slice(0, 10).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1.5"><span>{e.text} <span className="text-gray-400 text-xs">{bn(e.date)}</span></span><span className="font-bold">{'●'.repeat(e.sev)}<span className="text-gray-300">{'●'.repeat(5 - e.sev)}</span></span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      {list.length > 0 && <button className={btnGhost + ' w-full'} onClick={() => copy(list.map(e => `${e.date}: ${e.text} (তীব্রতা ${e.sev}/৫)`).join('\n'))}>ডাক্তারকে দেখাতে তালিকা কপি করুন</button>}
      <p className="text-xs text-gray-400">উপসর্গ লিখে রাখলে ডাক্তারকে সঠিক ইতিহাস বলা সহজ হয়।</p>
    </div>
  )
}

/* 40 ── নাড়ির খাতা ── */
export function PulseLog() {
  type E = { id: string; date: string; bpm: number }
  const [list, setList] = useLS<E[]>('mt5-pulse', [])
  const [bpm, setBpm] = useState('')
  const add = () => { const v = Number(bpm); if (!(v >= 30 && v <= 220)) return; setList([{ id: uid(), date: todayStr(), bpm: v }, ...list]); setBpm('') }
  const avg = list.length ? list.reduce((s, e) => s + e.bpm, 0) / list.length : 0
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} type="number" placeholder="বিশ্রামে নাড়ি (bpm)" value={bpm} onChange={e => setBpm(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.length > 0 && <Result><Big>গড় বিশ্রাম-নাড়ি: {bn(Math.round(avg))} bpm</Big><p className="text-sm text-gray-600">প্রাপ্তবয়স্কদের স্বাভাবিক বিশ্রাম-নাড়ি সাধারণত ৬০–১০০ bpm</p></Result>}
      {list.slice(0, 7).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{bn(e.date)}</span><b>{bn(e.bpm)} bpm</b><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      <p className="text-xs text-gray-400">১৫ সেকেন্ডে নাড়ি গুনে ৪ দিয়ে গুণ করলেই প্রতি মিনিটের হিসাব পাবেন।</p>
    </div>
  )
}

/* 41 ── প্রাথমিক চিকিৎসা ── */
export function FirstAid() {
  const topics = [
    { t: 'পোড়া (আগুন/গরম পানি)', s: ['পোড়া জায়গা ১০–২০ মিনিট স্বাভাবিক ঠান্ডা পানির নিচে রাখুন', 'গয়না/টাইট কাপড় খুলে দিন', 'ফোসকা ফাটাবেন না, পেস্ট/তেল লাগাবেন না', 'পরিষ্কার কাপড় দিয়ে ঢেকে হাসপাতালে নিন'] },
    { t: 'কাটা ও রক্তপাত', s: ['পরিষ্কার কাপড় চেপে ধরে রাখুন ১০ মিনিট', 'সম্ভব হলে কাটা অংশ উঁচু করে রাখুন', 'রক্ত না থামলে বা কাটা গভীর হলে হাসপাতালে যান', 'ময়লা থাকলে পরিষ্কার পানি দিয়ে ধুয়ে নিন'] },
    { t: 'সাপের কামড়', s: ['রোগীকে শান্ত ও স্থির রাখুন, কামড়ের জায়গা নাড়াবেন না', 'বাঁধন/কাটাছেঁড়া/মুখ দিয়ে বিষ টানবেন না', 'দ্রুত হাসপাতালে নিন — অ্যান্টিভেনমই আসল চিকিৎসা', 'সম্ভব হলে সাপের বর্ণনা মনে রাখুন, ধরতে যাবেন না'] },
    { t: 'পানিতে ডোবা', s: ['দ্রুত পানি থেকে তুলুন, নিজের নিরাপত্তা আগে', 'শ্বাস না থাকলে মুখে-মুখে শ্বাস ও বুকে চাপ (CPR) শুরু করুন', 'পেট চেপে পানি বের করার চেষ্টা করবেন না', 'জ্ঞান থাকলেও হাসপাতালে নিন'] },
    { t: 'বিদ্যুৎস্পৃষ্ট', s: ['আগে বিদ্যুৎ বন্ধ করুন বা শুকনো কাঠ দিয়ে তার সরান', 'ভেজা হাতে/খালি হাতে রোগীকে ছোঁবেন না', 'শ্বাস-প্রশ্বাস যাচাই করুন, প্রয়োজনে CPR', 'হাসপাতালে নিন'] },
    { t: 'হিট স্ট্রোক', s: ['ছায়া/ঠান্ডা জায়গায় নিন, কাপড় ঢিলা করুন', 'শরীরে পানি ছিটিয়ে বাতাস করুন', 'জ্ঞান থাকলে অল্প অল্প পানি/স্যালাইন খাওয়ান', 'তাপমাত্রা না কমলে দ্রুত হাসপাতালে নিন'] },
    { t: 'শ্বাসরোধ (খাবার আটকে যাওয়া)', s: ['কাশতে পারলে কাশতে উৎসাহ দিন', 'পিঠে ৫ বার জোরে থাপ্পড় দিন (কাঁধের হাড়ের মাঝে)', 'না হলে পেটে চাপ (Heimlich) দিন', 'অজ্ঞান হলে CPR শুরু করে অ্যাম্বুলেন্স ডাকুন'] },
  ]
  const [open, setOpen] = useState(-1)
  return (
    <div className={card}>
      {topics.map((x, i) => (
        <div key={i} className="border border-slate-100 rounded-xl overflow-hidden">
          <button className="w-full text-left px-3 py-2.5 font-bold text-sm bg-slate-50" onClick={() => setOpen(open === i ? -1 : i)}>{x.t}</button>
          {open === i && <ol className="px-4 py-2 space-y-1 list-decimal list-inside">{x.s.map((s, j) => <li key={j} className="text-sm text-gray-600">{s}</li>)}</ol>}
        </div>
      ))}
      <p className="text-xs text-red-400 font-bold">জরুরি অবস্থায় ৯৯৯ (জাতীয় জরুরি সেবা) নম্বরে কল করুন। এই নির্দেশনা প্রাথমিক ধারণার জন্য — চিকিৎসার বিকল্প নয়।</p>
    </div>
  )
}

/* 42 ── রক্তের চিনির খাতা ── */
export function SugarLog() {
  type E = { id: string; date: string; kind: string; val: number }
  const [list, setList] = useLS<E[]>('mt5-sugar', [])
  const [val, setVal] = useState(''); const [kind, setKind] = useState('খালি পেটে')
  const add = () => { const v = Number(val); if (!(v > 0)) return; setList([{ id: uid(), date: todayStr(), kind, val: v }, ...list]); setVal('') }
  const judge = (k: string, v: number) => k === 'খালি পেটে' ? (v < 5.6 ? 'স্বাভাবিক ✓' : v < 7 ? 'সতর্ক (প্রি-ডায়াবেটিস সীমা)' : 'বেশি — ডাক্তার দেখান') : (v < 7.8 ? 'স্বাভাবিক ✓' : v < 11.1 ? 'সতর্ক' : 'বেশি — ডাক্তার দেখান')
  return (
    <div className={card}>
      <div className="flex gap-2">
        <select className={inp} value={kind} onChange={e => setKind(e.target.value)}><option>খালি পেটে</option><option>খাওয়ার ২ ঘণ্টা পরে</option><option>যেকোনো সময়</option></select>
        <input className={inp} type="number" step="0.1" placeholder="mmol/L" value={val} onChange={e => setVal(e.target.value)} />
        <button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button>
      </div>
      {list.slice(0, 8).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1.5"><span>{e.kind} <span className="text-gray-400 text-xs">{bn(e.date)}</span></span><span><b>{num2(e.val)}</b> <span className="text-xs text-gray-500">{judge(e.kind, e.val)}</span></span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      {!list.length && <p className="text-sm text-gray-400">নিয়মিত মাপা চিনির মান লিখে রাখুন — ডাক্তার দেখাতে কাজে লাগবে।</p>}
    </div>
  )
}

/* 43 ── জ্বরের খাতা ── */
export function FeverLog() {
  type E = { id: string; when: string; temp: number }
  const [list, setList] = useLS<E[]>('mt5-fever', [])
  const [temp, setTemp] = useState('')
  const add = () => { const v = Number(temp); if (!(v >= 90 && v <= 110)) return; setList([{ id: uid(), when: new Date().toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), temp: v }, ...list]); setTemp('') }
  const label = (t: number) => t < 99 ? 'স্বাভাবিক' : t < 100.4 ? 'হালকা জ্বর' : t < 102 ? 'জ্বর' : 'বেশি জ্বর — ডাক্তার দেখান'
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} type="number" step="0.1" placeholder="তাপমাত্রা (°F)" value={temp} onChange={e => setTemp(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.slice(0, 10).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1.5"><span>{e.when}</span><span><b>{num2(e.temp)}°F</b> <span className="text-xs text-gray-500">{label(e.temp)}</span></span><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      <p className="text-xs text-gray-400">জ্বর ৩ দিনের বেশি থাকলে, বা শিশু/বৃদ্ধের ক্ষেত্রে দ্রুত ডাক্তার দেখান।</p>
    </div>
  )
}

/* 44 ── গর্ভাবস্থার সপ্তাহ হিসাব ── */
export function PregWeek() {
  const [lmp, setLmp] = useState('')
  let out: any = null
  if (lmp) {
    const l = new Date(lmp + 'T00:00'); const days = Math.floor((Date.now() - l.getTime()) / 86400000)
    if (days >= 0 && days <= 300) {
      const wk = Math.floor(days / 7), d = days % 7
      const due = new Date(l); due.setDate(due.getDate() + 280)
      out = { wk, d, tri: wk < 13 ? 'প্রথম' : wk < 27 ? 'দ্বিতীয়' : 'তৃতীয়', left: 40 - wk, due: due.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }) }
    }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>সর্বশেষ মাসিকের প্রথম দিন (LMP)</label><input className={inp} type="date" value={lmp} onChange={e => setLmp(e.target.value)} /></div>
      {out && <Result><Big>এখন {bn(out.wk)} সপ্তাহ {bn(out.d)} দিন</Big>
        <Row k="ত্রৈমাসিক (ট্রাইমেস্টার)" v={out.tri} /><Row k="আনুমানিক প্রসবের তারিখ" v={out.due} bold /><Row k="বাকি প্রায়" v={bn(out.left) + ' সপ্তাহ'} />
        <p className="text-xs text-gray-400 pt-1">নিয়মিত চেকআপ ও আল্ট্রাসনোগ্রামের তারিখই সবচেয়ে নির্ভরযোগ্য।</p></Result>}
    </div>
  )
}

/* ════════ লেখা ও টেক্সট ════════ */

/* 45 ── লেখার শব্দ-লক্ষ্য ── */
export function WordGoal() {
  const [text, setText] = useState(''); const [goal, setGoal] = useLS('mt5-wordgoal', '500')
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const G = Number(goal) || 1
  const pct = Math.min(100, Math.round(words / G * 100))
  return (
    <div className={card}>
      <Num label="লক্ষ্য (শব্দ সংখ্যা)" v={goal} set={setGoal} />
      <textarea className={ta} rows={6} placeholder="এখানে লিখুন বা পেস্ট করুন..." value={text} onChange={e => setText(e.target.value)} />
      <div className="h-3 bg-slate-100 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: pct + '%', background: VIOLET }} /></div>
      <Result><Big>{bn(words.toLocaleString('en-US'))} / {bn(G.toLocaleString('en-US'))} শব্দ ({bn(pct)}%)</Big>
        <p className="text-sm text-gray-600">{words >= G ? 'লক্ষ্য পূরণ হয়েছে! ✓' : 'আরও ' + bn((G - words).toLocaleString('en-US')) + ' শব্দ বাকি'}</p></Result>
    </div>
  )
}

/* 46 ── পড়ার সময় অনুমান ── */
export function ReadTime() {
  const [text, setText] = useState('')
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const fmt = (min: number) => min < 1 ? bn(Math.round(min * 60)) + ' সেকেন্ড' : min < 60 ? num2(min) + ' মিনিট' : num2(min / 60) + ' ঘণ্টা'
  return (
    <div className={card}>
      <textarea className={ta} rows={6} placeholder="লেখা পেস্ট করুন..." value={text} onChange={e => setText(e.target.value)} />
      {words > 0 && <Result><Big>মোট {bn(words.toLocaleString('en-US'))} শব্দ</Big>
        <Row k="নীরবে পড়তে (২০০ শব্দ/মিনিট)" v={fmt(words / 200)} />
        <Row k="উচ্চস্বরে বলতে (১৩০ শব্দ/মিনিট)" v={fmt(words / 130)} />
        <Row k="ধীরে পড়তে (১৫০ শব্দ/মিনিট)" v={fmt(words / 150)} bold /></Result>}
    </div>
  )
}

/* 47 ── মোরস কোড রূপান্তর ── */
export function Morse() {
  const MAP: Record<string, string> = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', ' ': '/' }
  const REV: Record<string, string> = Object.fromEntries(Object.entries(MAP).map(([k, v]) => [v, k]))
  const [text, setText] = useState('SOS'); const [mode, setMode] = useState<'enc' | 'dec'>('enc')
  const out = mode === 'enc'
    ? text.toUpperCase().split('').map(c => MAP[c] ?? '').filter(Boolean).join(' ')
    : text.trim().split(/\s+/).map(tok => tok === '/' ? ' ' : (REV[tok] ?? '?')).join('')
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={mode === 'enc' ? btn : btnGhost} style={mode === 'enc' ? { background: VIOLET } : {}} onClick={() => setMode('enc')}>লেখা → মোরস</button>
        <button className={mode === 'dec' ? btn : btnGhost} style={mode === 'dec' ? { background: VIOLET } : {}} onClick={() => setMode('dec')}>মোরস → লেখা</button>
      </div>
      <textarea className={ta} rows={3} value={text} onChange={e => setText(e.target.value)} placeholder={mode === 'enc' ? 'ইংরেজি লেখা লিখুন' : 'মোরস লিখুন (যেমন: ... --- ...)'} />
      <Result><p className="font-mono font-bold break-all text-left" dir="ltr">{out || '—'}</p>
        <button className={btnGhost + ' w-full mt-2'} onClick={() => copy(out)}>কপি করুন</button></Result>
      <p className="text-xs text-gray-400">শব্দ আলাদা করতে / ব্যবহার করুন। শুধু ইংরেজি অক্ষর ও সংখ্যা সমর্থিত।</p>
    </div>
  )
}

/* 48 ── বাইনারি ⇄ লেখা ── */
export function BinaryText() {
  const [text, setText] = useState('Hi'); const [mode, setMode] = useState<'enc' | 'dec'>('enc')
  let out = '', err = ''
  try {
    if (mode === 'enc') out = text.split('').map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ')
    else out = text.trim().split(/\s+/).map(b => { if (!/^[01]+$/.test(b)) throw 0; return String.fromCharCode(parseInt(b, 2)) }).join('')
  } catch { err = 'সঠিক বাইনারি দিন (০ ও ১, ৮ বিট করে ফাঁক দিয়ে)' }
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={mode === 'enc' ? btn : btnGhost} style={mode === 'enc' ? { background: VIOLET } : {}} onClick={() => setMode('enc')}>লেখা → বাইনারি</button>
        <button className={mode === 'dec' ? btn : btnGhost} style={mode === 'dec' ? { background: VIOLET } : {}} onClick={() => setMode('dec')}>বাইনারি → লেখা</button>
      </div>
      <textarea className={ta} rows={3} value={text} onChange={e => setText(e.target.value)} />
      {err ? <p className="text-sm text-red-400 font-bold">{err}</p> : <Result><p className="font-mono text-sm break-all text-left" dir="ltr">{out || '—'}</p><button className={btnGhost + ' w-full mt-2'} onClick={() => copy(out)}>কপি করুন</button></Result>}
    </div>
  )
}

/* 49 ── সিজার সাইফার ── */
export function Caesar() {
  const [text, setText] = useState('Hello'); const [shift, setShift] = useState('3'); const [dec, setDec] = useState(false)
  const S = ((Number(shift) || 0) % 26 + 26) % 26
  const run = (t: string, s: number) => t.replace(/[a-zA-Z]/g, c => { const base = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - base + s) % 26 + base) })
  const out = run(text, dec ? -S : S)
  return (
    <div className={card}>
      <textarea className={ta} rows={3} value={text} onChange={e => setText(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Num label="শিফট (১–২৫)" v={shift} set={setShift} />
        <div><label className={lbl}>মোড</label><div className="flex gap-2">
          <button className={!dec ? btn : btnGhost} style={!dec ? { background: VIOLET } : {}} onClick={() => setDec(false)}>গোপন করুন</button>
          <button className={dec ? btn : btnGhost} style={dec ? { background: VIOLET } : {}} onClick={() => setDec(true)}>খুলুন</button>
        </div></div>
      </div>
      <Result><p className="font-bold break-all text-left" dir="ltr">{out}</p><button className={btnGhost + ' w-full mt-2'} onClick={() => copy(out)}>কপি করুন</button></Result>
    </div>
  )
}

/* 50 ── A1Z26 সাইফার ── */
export function A1Z26() {
  const [text, setText] = useState('ABC'); const [mode, setMode] = useState<'enc' | 'dec'>('enc')
  let out = ''
  if (mode === 'enc') out = text.toUpperCase().split('').map(c => c >= 'A' && c <= 'Z' ? String(c.charCodeAt(0) - 64) : c === ' ' ? '0' : '').filter(Boolean).join('-')
  else out = text.trim().split(/[-\s]+/).map(tok => { const n = Number(tok); return tok === '0' || tok === '' ? ' ' : n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '?' }).join('')
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={mode === 'enc' ? btn : btnGhost} style={mode === 'enc' ? { background: VIOLET } : {}} onClick={() => setMode('enc')}>লেখা → সংখ্যা</button>
        <button className={mode === 'dec' ? btn : btnGhost} style={mode === 'dec' ? { background: VIOLET } : {}} onClick={() => setMode('dec')}>সংখ্যা → লেখা</button>
      </div>
      <textarea className={ta} rows={3} value={text} onChange={e => setText(e.target.value)} placeholder={mode === 'enc' ? 'ইংরেজি লেখা' : 'যেমন: 8-5-12-12-15 (শব্দের ফাঁকে 0)'} />
      <Result><p className="font-bold break-all text-left" dir="ltr">{out || '—'}</p><button className={btnGhost + ' w-full mt-2'} onClick={() => copy(out)}>কপি করুন</button></Result>
      <p className="text-xs text-gray-400">A=১, B=২, ... Z=২৬ — শব্দের মাঝের ফাঁক বোঝাতে ০।</p>
    </div>
  )
}

/* 51 ── শব্দের ঘনত্ব ── */
export function KwFreq() {
  const [text, setText] = useState('')
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
  const freq = new Map<string, number>()
  words.forEach(w => freq.set(w, (freq.get(w) || 0) + 1))
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)
  return (
    <div className={card}>
      <textarea className={ta} rows={6} placeholder="লেখা পেস্ট করুন..." value={text} onChange={e => setText(e.target.value)} />
      {words.length > 0 && <Result><Big>মোট {bn(words.length.toLocaleString('en-US'))} শব্দ · অনন্য {bn(freq.size.toLocaleString('en-US'))}টি</Big>
        <div className="text-left pt-1">{top.map(([w, c]) => <Row key={w} k={w} v={bn(c) + ' বার (' + num2(c / words.length * 100) + '%)'} />)}</div></Result>}
    </div>
  )
}

/* 52 ── নমুনা লেখা তৈরি ── */
export function LoremGen() {
  const pool = ['মানুষের সেবায় এগিয়ে আসা আমাদের সবার দায়িত্ব', 'শিক্ষা জাতির মেরুদণ্ড, তাই পড়াশোনায় মনোযোগ দেওয়া জরুরি', 'সততা ও পরিশ্রম সফলতার চাবিকাঠি', 'প্রকৃতির সৌন্দর্য মনকে প্রশান্তি দেয়', 'সময়ের মূল্য বুঝে কাজ করা উচিত', 'পরিবার ও সমাজের প্রতি আমাদের কর্তব্য অনেক', 'প্রযুক্তি জীবনকে সহজ করেছে, তবে এর সঠিক ব্যবহার জরুরি', 'স্বাস্থ্যই সম্পদ — নিয়মিত ব্যায়াম ও সুষম খাবার দরকার']
  const [n, setN] = useState('3'); const [seed, setSeed] = useState(0)
  const paras: string[] = []
  for (let p = 0; p < Math.min(10, Number(n) || 0); p++) {
    const s: string[] = []
    for (let i = 0; i < 4; i++) s.push(pool[(seed + p * 3 + i * 2) % pool.length])
    paras.push(s.join('। ') + '।')
  }
  const full = paras.join('\n\n')
  return (
    <div className={card}>
      <div className="flex gap-2 items-end"><div className="flex-1"><Num label="অনুচ্ছেদ সংখ্যা" v={n} set={setN} /></div>
        <button className={btn} style={{ background: VIOLET }} onClick={() => setSeed(seed + 1)}>নতুন তৈরি</button></div>
      <div className="bg-slate-50 rounded-xl p-3 space-y-2 max-h-64 overflow-auto">{paras.map((p, i) => <p key={i} className="text-sm text-gray-600">{p}</p>)}</div>
      <button className={btnGhost + ' w-full'} onClick={() => copy(full)}>সব কপি করুন</button>
    </div>
  )
}

/* 53 ── স্টাইলিশ লেখা ── */
export function FancyText() {
  const [text, setText] = useState('Mujtahid')
  const styles: { n: string; f: (s: string) => string }[] = [
    { n: 'বোল্ড', f: s => s.replace(/[a-zA-Z0-9]/g, c => { const code = c.charCodeAt(0); return String.fromCodePoint(code >= 97 ? 0x1D41A + code - 97 : code >= 65 ? 0x1D400 + code - 65 : 0x1D7CE + code - 48) }) },
    { n: 'ইটালিক', f: s => s.replace(/[a-zA-Z]/g, c => { const code = c.charCodeAt(0); return String.fromCodePoint(code >= 97 ? 0x1D44E + code - 97 : 0x1D434 + code - 65) }) },
    { n: 'ডাবল', f: s => s.replace(/[a-zA-Z0-9]/g, c => { const code = c.charCodeAt(0); return String.fromCodePoint(code >= 97 ? 0x1D552 + code - 97 : code >= 65 ? 0x1D538 + code - 65 : 0x1D7D8 + code - 48) }) },
    { n: 'বৃত্তে', f: s => s.replace(/[a-zA-Z0-9]/g, c => { const code = c.charCodeAt(0); if (c === '0') return '⓪'; return String.fromCodePoint(code >= 97 ? 0x24D0 + code - 97 : code >= 65 ? 0x24B6 + code - 65 : 0x2460 + code - 49) }) },
    { n: 'ছোট হাতের রূপ', f: s => s.toUpperCase().replace(/[A-Z]/g, c => ({ A: 'ᴀ', B: 'ʙ', C: 'ᴄ', D: 'ᴅ', E: 'ᴇ', F: 'ꜰ', G: 'ɢ', H: 'ʜ', I: 'ɪ', J: 'ᴊ', K: 'ᴋ', L: 'ʟ', M: 'ᴍ', N: 'ɴ', O: 'ᴏ', P: 'ᴘ', Q: 'ǫ', R: 'ʀ', S: 's', T: 'ᴛ', U: 'ᴜ', V: 'ᴠ', W: 'ᴡ', X: 'x', Y: 'ʏ', Z: 'ᴢ' } as Record<string, string>)[c] || c) },
  ]
  return (
    <div className={card}>
      <input className={inp} dir="ltr" placeholder="English text" value={text} onChange={e => setText(e.target.value)} />
      {styles.map(s => { const out = s.f(text || ''); return (
        <button key={s.n} className="w-full text-left bg-slate-50 hover:bg-violet-50 rounded-xl px-3 py-2.5" onClick={() => copy(out)}>
          <span className="text-xs font-bold text-gray-400 block">{s.n} — চাপ দিলে কপি</span>
          <span className="font-bold break-all" dir="ltr">{out || '—'}</span>
        </button>) })}
      <p className="text-xs text-gray-400">ফেসবুক/ইনস্টাগ্রাম বায়োতে ব্যবহার করা যায়। শুধু ইংরেজি অক্ষর ও সংখ্যা।</p>
    </div>
  )
}

/* 54 ── লেখা পুনরাবৃত্তি ── */
export function RepeatText() {
  const [text, setText] = useState('আলহামদুলিল্লাহ'); const [n, setN] = useState('10'); const [sep, setSep] = useState('line')
  const N = Math.min(1000, Number(n) || 0)
  const out = Array.from({ length: N }, () => text).join(sep === 'line' ? '\n' : sep === 'space' ? ' ' : ', ')
  return (
    <div className={card}>
      <input className={inp} placeholder="যে লেখা বারবার আসবে" value={text} onChange={e => setText(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Num label="কতবার (সর্বোচ্চ ১০০০)" v={n} set={setN} />
        <div><label className={lbl}>মাঝখানে</label><select className={inp} value={sep} onChange={e => setSep(e.target.value)}><option value="line">নতুন লাইন</option><option value="space">ফাঁক</option><option value="comma">কমা</option></select></div>
      </div>
      <textarea className={ta} rows={6} readOnly value={out} />
      <button className={btnGhost + ' w-full'} onClick={() => copy(out)}>কপি করুন ({bn(out.length.toLocaleString('en-US'))} অক্ষর)</button>
    </div>
  )
}

/* 55 ── লাইনে নম্বর বসানো ── */
export function LineNum() {
  const [text, setText] = useState(''); const [start, setStart] = useState('1'); const [on, setOn] = useState(true)
  const lines = text.split('\n')
  const addNums = lines.map((l, i) => (Number(start) + i) + '. ' + l).join('\n')
  const strip = lines.map(l => l.replace(/^\s*\d+\s*[.)।:-]?\s*/, '')).join('\n')
  const out = on ? addNums : strip
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={on ? btn : btnGhost} style={on ? { background: VIOLET } : {}} onClick={() => setOn(true)}>নম্বর বসান</button>
        <button className={!on ? btn : btnGhost} style={!on ? { background: VIOLET } : {}} onClick={() => setOn(false)}>নম্বর মুছুন</button>
        {on && <div className="w-24"><Num label="শুরু" v={start} set={setStart} /></div>}
      </div>
      <textarea className={ta} rows={5} placeholder="লেখা পেস্ট করুন..." value={text} onChange={e => setText(e.target.value)} />
      <textarea className={ta} rows={5} readOnly value={text ? out : ''} placeholder="ফলাফল" />
      <button className={btnGhost + ' w-full'} onClick={() => copy(out)}>কপি করুন</button>
    </div>
  )
}

/* 56 ── দুই লেখার তুলনা ── */
export function DiffText() {
  const [a, setA] = useState(''); const [b, setB] = useState('')
  const la = a.split('\n'), lb = b.split('\n')
  const max = Math.max(la.length, lb.length)
  const same = la.join('\n') === lb.join('\n')
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <textarea className={ta} rows={6} placeholder="প্রথম লেখা" value={a} onChange={e => setA(e.target.value)} />
        <textarea className={ta} rows={6} placeholder="দ্বিতীয় লেখা" value={b} onChange={e => setB(e.target.value)} />
      </div>
      {(a || b) && <Result><Big>{same ? 'দুটি লেখা হুবহু একই ✓' : 'লেখা দুটিতে পার্থক্য আছে'}</Big>
        <div className="text-left pt-1 space-y-0.5 max-h-56 overflow-auto">
          {Array.from({ length: max }, (_, i) => la[i] !== lb[i] && (
            <p key={i} className="text-xs"><span className="text-red-500">− {la[i] ?? '(নেই)'}</span><br /><span className="text-emerald-600">+ {lb[i] ?? '(নেই)'}</span></p>
          ))}
        </div></Result>}
    </div>
  )
}

/* ════════ ক্যালকুলেটর ════════ */

/* 57 ── গুণোত্তর ধারার যোগফল ── */
export function GpSeries() {
  const [a, setA] = useState('2'); const [r, setR] = useState('3'); const [n, setN] = useState('5')
  const A = Number(a), R = Number(r), N = Number(n)
  const sum = N > 0 ? (R === 1 ? A * N : A * (Math.pow(R, N) - 1) / (R - 1)) : 0
  const nth = N > 0 ? A * Math.pow(R, N - 1) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="প্রথম পদ (a)" v={a} set={setA} /><Num label="সাধারণ অনুপাত (r)" v={r} set={setR} /><Num label="পদ সংখ্যা (n)" v={n} set={setN} /></div>
      {N > 0 && <Result><Big>যোগফল: {num2(sum)}</Big><Row k={bn(N) + 'তম পদ'} v={num2(nth)} bold />
        <p className="text-sm text-gray-500">{Array.from({ length: Math.min(N, 8) }, (_, i) => num2(A * Math.pow(R, i))).join(', ')}{N > 8 ? ', ...' : ''}</p></Result>}
    </div>
  )
}

/* 58 ── ম্যাট্রিক্স হিসাব (২×২) ── */
export function Matrix2() {
  const [a, setA] = useState(['1', '2', '3', '4']); const [b, setB] = useState(['5', '6', '7', '8']); const [op, setOp] = useState('mul')
  const A = a.map(Number), B = b.map(Number)
  const det = A[0] * A[3] - A[1] * A[2]
  let res: number[] | null = null, title = ''
  if (op === 'add') { res = A.map((x, i) => x + B[i]); title = 'A + B' }
  if (op === 'sub') { res = A.map((x, i) => x - B[i]); title = 'A − B' }
  if (op === 'mul') { res = [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]]; title = 'A × B' }
  const grid = (vals: string[], set: (v: string[]) => void, name: string) => (
    <div><label className={lbl}>{name}</label><div className="grid grid-cols-2 gap-1.5">
      {vals.map((v, i) => <input key={i} className={inp} type="number" value={v} onChange={e => { const n = [...vals]; n[i] = e.target.value; set(n) }} />)}
    </div></div>
  )
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-3">{grid(a, setA, 'ম্যাট্রিক্স A')}{grid(b, setB, 'ম্যাট্রিক্স B')}</div>
      <div className="flex gap-2 flex-wrap">
        {[['add', 'যোগ'], ['sub', 'বিয়োগ'], ['mul', 'গুণ']].map(([k, l]) => <button key={k} className={op === k ? btn : btnGhost} style={op === k ? { background: VIOLET } : {}} onClick={() => setOp(k)}>{l}</button>)}
      </div>
      {res && <Result><Big>{title}</Big>
        <div className="grid grid-cols-2 gap-1.5 max-w-[220px] mx-auto pt-1">{res.map((x, i) => <div key={i} className="bg-white rounded-lg py-2 font-extrabold">{num2(x)}</div>)}</div>
        <Row k="A-এর নির্ণায়ক (det)" v={num2(det)} bold /></Result>}
    </div>
  )
}

/* 59 ── জটিল সংখ্যা হিসাব ── */
export function ComplexNum() {
  const [x1, setX1] = useState('3'); const [y1, setY1] = useState('2'); const [x2, setX2] = useState('1'); const [y2, setY2] = useState('-4'); const [op, setOp] = useState('add')
  const a = Number(x1), b = Number(y1), c = Number(x2), d = Number(y2)
  let re = 0, im = 0
  if (op === 'add') { re = a + c; im = b + d }
  if (op === 'sub') { re = a - c; im = b - d }
  if (op === 'mul') { re = a * c - b * d; im = a * d + b * c }
  if (op === 'div') { const den = c * c + d * d || 1; re = (a * c + b * d) / den; im = (b * c - a * d) / den }
  const fmt = (re: number, im: number) => num2(re) + (im >= 0 ? ' + ' : ' − ') + num2(Math.abs(im)) + 'i'
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={lbl}>প্রথম: a + bi</label><div className="flex gap-1.5"><input className={inp} type="number" value={x1} onChange={e => setX1(e.target.value)} /><input className={inp} type="number" value={y1} onChange={e => setY1(e.target.value)} /></div></div>
        <div><label className={lbl}>দ্বিতীয়: c + di</label><div className="flex gap-1.5"><input className={inp} type="number" value={x2} onChange={e => setX2(e.target.value)} /><input className={inp} type="number" value={y2} onChange={e => setY2(e.target.value)} /></div></div>
      </div>
      <div className="flex gap-2 flex-wrap">
        {[['add', 'যোগ'], ['sub', 'বিয়োগ'], ['mul', 'গুণ'], ['div', 'ভাগ']].map(([k, l]) => <button key={k} className={op === k ? btn : btnGhost} style={op === k ? { background: VIOLET } : {}} onClick={() => setOp(k)}>{l}</button>)}
      </div>
      <Result><Big>{fmt(re, im)}</Big><Row k="মডুলাস |ফলাফল|" v={num2(Math.hypot(re, im))} /></Result>
    </div>
  )
}

/* 60 ── লগ ও সূচক হিসাব ── */
export function LogCalc() {
  const [x, setX] = useState('100'); const [base, setBase] = useState('10')
  const X = Number(x), B = Number(base)
  const ok = X > 0 && B > 0 && B !== 1
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="সংখ্যা (x)" v={x} set={setX} /><Num label="ভিত্তি (base)" v={base} set={setBase} /></div>
      {ok && <Result><Row k={'log' + bn(B) + '(' + bn(X) + ')'} v={num2(Math.log(X) / Math.log(B))} bold />
        <Row k="ln(x) — স্বাভাবিক লগ" v={num2(Math.log(X))} /><Row k="log₁₀(x)" v={num2(Math.log10(X))} />
        <Row k="√x" v={num2(Math.sqrt(X))} /><Row k="x²" v={num2(X * X)} /><Row k="eˣ" v={X <= 100 ? num2(Math.exp(X)) : 'অনেক বড়'} /></Result>}
    </div>
  )
}

/* ════════ রেজিস্ট্রি (পঞ্চম ধাপ) ════════ */
export const MORE_TOOLS_5: MiniTool[] = [
  { key: 'rentvsbuy', label: 'ভাড়া বনাম কেনা তুলনা', section: 'অর্থ ও হিসাব', Comp: RentVsBuy },
  { key: 'datapack', label: 'মোবাইল ডাটা প্যাক তুলনা', section: 'অর্থ ও হিসাব', Comp: DataPack },
  { key: 'gasbill', label: 'গ্যাস বিল হিসাব', section: 'অর্থ ও হিসাব', Comp: GasBill },
  { key: 'wasabill', label: 'ওয়াসা পানির বিল', section: 'অর্থ ও হিসাব', Comp: WasaBill },
  { key: 'khajna', label: 'জমির খাজনা আনুমানিক', section: 'অর্থ ও হিসাব', Comp: Khajna },
  { key: 'pricetrack', label: 'বাজারের দামের খাতা', section: 'অর্থ ও হিসাব', Comp: PriceTrack },
  { key: 'giftbudget', label: 'উপহারের বাজেট', section: 'অর্থ ও হিসাব', Comp: GiftBudget },
  { key: 'ridecost', label: 'রাইড খরচ ভাগ', section: 'অর্থ ও হিসাব', Comp: RideCost },
  { key: 'mileage', label: 'মাইলেজ হিসাব', section: 'অর্থ ও হিসাব', Comp: Mileage },
  { key: 'prepay', label: 'ঋণের আগাম পরিশোধ সাশ্রয়', section: 'অর্থ ও হিসাব', Comp: PrepaySave },
  { key: 'salaryday', label: 'পে-ডে পর্যন্ত বাজেট', section: 'অর্থ ও হিসাব', Comp: PaydayBudget },
  { key: 'charitylog', label: 'দান-সদকার খাতা', section: 'অর্থ ও হিসাব', Comp: CharityLog },
  { key: 'breakeven', label: 'ব্রেক-ইভেন হিসাব', section: 'অর্থ ও হিসাব', Comp: BreakEven },
  { key: 'frlrate', label: 'ফ্রিল্যান্স রেট হিসাব', section: 'অর্থ ও হিসাব', Comp: FreelanceRate },
  { key: 'schoolfees', label: 'পড়াশোনার বার্ষিক খরচ', section: 'অর্থ ও হিসাব', Comp: SchoolFees },
  { key: 'weddingcost', label: 'অনুষ্ঠানের খরচ পরিকল্পনা', section: 'অর্থ ও হিসাব', Comp: WeddingCost },
  { key: 'qurbanishare', label: 'কোরবানির ভাগের হিসাব', section: 'অর্থ ও হিসাব', Comp: QurbaniShare },
  { key: 'pensioncalc', label: 'গ্র্যাচুইটি আনুমানিক', section: 'অর্থ ও হিসাব', Comp: PensionCalc },
  { key: 'bdweight', label: 'মন-সের ⇄ কেজি', section: 'রূপান্তর', Comp: BdWeight },
  { key: 'cookconv', label: 'রান্নার মাপ রূপান্তর', section: 'রূপান্তর', Comp: CookConv },
  { key: 'papersize', label: 'কাগজের সাইজ', section: 'রূপান্তর', Comp: PaperSize },
  { key: 'silver', label: 'রুপার দাম হিসাব', section: 'রূপান্তর', Comp: SilverCalc },
  { key: 'ringconv', label: 'আংটির সাইজ রূপান্তর', section: 'রূপান্তর', Comp: RingSize },
  { key: 'fontpx', label: 'ফন্ট সাইজ রূপান্তর', section: 'রূপান্তর', Comp: FontPx },
  { key: 'aspectratio', label: 'পর্দার অনুপাত হিসাব', section: 'রূপান্তর', Comp: AspectRatio },
  { key: 'birthdayleft', label: 'জন্মদিনের বাকি দিন', section: 'সময় ও তারিখ', Comp: BirthdayLeft },
  { key: 'anniversary', label: 'বিবাহবার্ষিকী কাউন্টার', section: 'সময় ও তারিখ', Comp: Anniversary },
  { key: 'jobtenure', label: 'চাকরির মেয়াদ হিসাব', section: 'সময় ও তারিখ', Comp: JobTenure },
  { key: 'eventlist', label: 'অনুষ্ঠানের কাউন্টডাউন তালিকা', section: 'সময় ও তারিখ', Comp: EventList },
  { key: 'schoolage', label: 'স্কুল ভর্তির বয়স যাচাই', section: 'সময় ও তারিখ', Comp: SchoolAge },
  { key: 'leapcheck', label: 'অধিবর্ষ ও শতাব্দী', section: 'সময় ও তারিখ', Comp: LeapCheck },
  { key: 'installdates', label: 'কিস্তির তারিখের তালিকা', section: 'সময় ও তারিখ', Comp: InstallDates },
  { key: 'cycle', label: 'মাসিক চক্র হিসাব', section: 'স্বাস্থ্য', Comp: CycleCalc },
  { key: 'childgrowth', label: 'শিশুর বৃদ্ধি যাচাই', section: 'স্বাস্থ্য', Comp: ChildGrowth },
  { key: 'blooddonor', label: 'রক্তদানের সময় হিসাব', section: 'স্বাস্থ্য', Comp: BloodDonor },
  { key: 'caffeine', label: 'ক্যাফেইন হিসাব', section: 'স্বাস্থ্য', Comp: Caffeine },
  { key: 'sleeplog', label: 'ঘুমের খাতা', section: 'স্বাস্থ্য', Comp: SleepLog },
  { key: 'vaccinelog', label: 'টিকার রেকর্ড খাতা', section: 'স্বাস্থ্য', Comp: VaccineLog },
  { key: 'symptomlog', label: 'উপসর্গের খাতা', section: 'স্বাস্থ্য', Comp: SymptomLog },
  { key: 'pulselog', label: 'নাড়ির খাতা', section: 'স্বাস্থ্য', Comp: PulseLog },
  { key: 'firstaid', label: 'প্রাথমিক চিকিৎসা', section: 'স্বাস্থ্য', Comp: FirstAid },
  { key: 'sugarlog', label: 'রক্তের চিনির খাতা', section: 'স্বাস্থ্য', Comp: SugarLog },
  { key: 'feverlog', label: 'জ্বরের খাতা', section: 'স্বাস্থ্য', Comp: FeverLog },
  { key: 'pregweek', label: 'গর্ভাবস্থার সপ্তাহ হিসাব', section: 'স্বাস্থ্য', Comp: PregWeek },
  { key: 'wordgoal', label: 'লেখার শব্দ-লক্ষ্য', section: 'লেখা ও টেক্সট', Comp: WordGoal },
  { key: 'readtime', label: 'পড়ার সময় অনুমান', section: 'লেখা ও টেক্সট', Comp: ReadTime },
  { key: 'morse', label: 'মোরস কোড রূপান্তর', section: 'লেখা ও টেক্সট', Comp: Morse },
  { key: 'binarytext', label: 'বাইনারি ⇄ লেখা', section: 'লেখা ও টেক্সট', Comp: BinaryText },
  { key: 'caesar', label: 'সিজার সাইফার', section: 'লেখা ও টেক্সট', Comp: Caesar },
  { key: 'a1z26', label: 'A1Z26 সাইফার', section: 'লেখা ও টেক্সট', Comp: A1Z26 },
  { key: 'kwfreq', label: 'শব্দের ঘনত্ব', section: 'লেখা ও টেক্সট', Comp: KwFreq },
  { key: 'loremgen', label: 'নমুনা লেখা তৈরি', section: 'লেখা ও টেক্সট', Comp: LoremGen },
  { key: 'fancytext', label: 'স্টাইলিশ লেখা', section: 'লেখা ও টেক্সট', Comp: FancyText },
  { key: 'repeattext', label: 'লেখা পুনরাবৃত্তি', section: 'লেখা ও টেক্সট', Comp: RepeatText },
  { key: 'linenum', label: 'লাইনে নম্বর বসানো', section: 'লেখা ও টেক্সট', Comp: LineNum },
  { key: 'difftext', label: 'দুই লেখার তুলনা', section: 'লেখা ও টেক্সট', Comp: DiffText },
  { key: 'gpseries', label: 'গুণোত্তর ধারার যোগফল', section: 'ক্যালকুলেটর', Comp: GpSeries },
  { key: 'matrix2', label: 'ম্যাট্রিক্স হিসাব (২×২)', section: 'ক্যালকুলেটর', Comp: Matrix2 },
  { key: 'complexnum', label: 'জটিল সংখ্যা হিসাব', section: 'ক্যালকুলেটর', Comp: ComplexNum },
  { key: 'logcalc', label: 'লগ ও সূচক হিসাব', section: 'ক্যালকুলেটর', Comp: LogCalc },
]
