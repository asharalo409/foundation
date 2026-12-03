import { useEffect, useRef, useState } from 'react'
import { bnDigits, hijri, HIJRI_BN, nextPrayer, PN } from './prayer'
import { Zakat } from './IslamicTools'
import IslamicQuiz from './IslamicQuiz'
import { playSound } from './sound'

/* ছোট টুলসমূহ — সব হিসাব সত্যিকারের, কোনো ভুয়া ডেটা নয়।
   ToolsPage-এর রেজিস্ট্রি (TOOL_REGISTRY) এগুলোকে টাইল আকারে সাজায়। */

export const bn = (n: number | string) => bnDigits(String(n))
export const inp = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500'
export const lbl = 'block text-xs font-bold text-gray-500 mb-1'
export const card = 'bg-white rounded-2xl p-4 shadow-sm space-y-3'
export const resBox = 'rounded-xl p-3.5 text-center space-y-0.5'
export const VIOLET = '#6349EB'
export const money = (x: number) => '৳' + bn(Math.round(x).toLocaleString('en-US'))

export function Num({ label, v, set, step }: any) {
  return (
    <div>
      <label className={lbl}>{label}</label>
      <input className={inp} type="number" step={step} value={v} onChange={e => set(e.target.value)} />
    </div>
  )
}
export function Result({ children }: any) {
  return <div className={resBox} style={{ background: '#6349EB10' }}>{children}</div>
}
export function Big({ children }: any) {
  return <p className="text-xl font-extrabold" style={{ color: VIOLET }}>{children}</p>
}

/* ── বয়স ক্যালকুলেটর ── */
export function AgeCalc() {
  const [dob, setDob] = useState('')
  let out: any = null
  if (dob) {
    const b = new Date(dob + 'T00:00:00')
    const now = new Date()
    if (!isNaN(b.getTime()) && b <= now) {
      let y = now.getFullYear() - b.getFullYear()
      let m = now.getMonth() - b.getMonth()
      let d = now.getDate() - b.getDate()
      if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate() }
      if (m < 0) { y--; m += 12 }
      const days = Math.floor((now.getTime() - b.getTime()) / 86400000)
      out = { y, m, d, days, weeks: Math.floor(days / 7) }
    }
  }
  return (
    <div className={card}>
      <div><label className={lbl}>জন্ম তারিখ</label><input className={inp} type="date" value={dob} onChange={e => setDob(e.target.value)} /></div>
      {out ? (
        <Result>
          <Big>{bn(out.y)} বছর {bn(out.m)} মাস {bn(out.d)} দিন</Big>
          <p className="text-sm text-gray-600">মোট {bn(out.days.toLocaleString('en-US'))} দিন · {bn(out.weeks.toLocaleString('en-US'))} সপ্তাহ</p>
        </Result>
      ) : <p className="text-sm text-gray-400">জন্ম তারিখ দিলে বয়স হিসাব হবে।</p>}
    </div>
  )
}

/* ── BMI + BMR ── */
export function BmiCalc() {
  const [w, setW] = useState('')
  const [h, setH] = useState('')
  const bmi = Number(w) > 0 && Number(h) > 0 ? Number(w) / Math.pow(Number(h) / 100, 2) : 0
  const cat = bmi === 0 ? '' : bmi < 18.5 ? 'ওজন কম' : bmi < 25 ? 'স্বাভাবিক' : bmi < 30 ? 'ওজন বেশি' : 'স্থূলতা'
  const ideal = Number(h) > 0 ? [18.5 * Math.pow(Number(h) / 100, 2), 24.9 * Math.pow(Number(h) / 100, 2)] : null
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <Num label="ওজন (কেজি)" v={w} set={setW} />
        <Num label="উচ্চতা (সেমি)" v={h} set={setH} />
      </div>
      {bmi > 0 && (
        <Result>
          <Big>BMI {bn(bmi.toFixed(1))} — {cat}</Big>
          {ideal && <p className="text-sm text-gray-600">আপনার উচ্চতায় আদর্শ ওজন: {bn(ideal[0].toFixed(1))}–{bn(ideal[1].toFixed(1))} কেজি</p>}
        </Result>
      )}
    </div>
  )
}
export function BmrCalc() {
  const [w, setW] = useState(''); const [h, setH] = useState(''); const [a, setA] = useState(''); const [g, setG] = useState('m'); const [act, setAct] = useState('1.375')
  const ok = Number(w) > 0 && Number(h) > 0 && Number(a) > 0
  const bmr = ok ? 10 * Number(w) + 6.25 * Number(h) - 5 * Number(a) + (g === 'm' ? 5 : -161) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="ওজন (কেজি)" v={w} set={setW} /><Num label="উচ্চতা (সেমি)" v={h} set={setH} /><Num label="বয়স" v={a} set={setA} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>লিঙ্গ</label>
          <select className={inp} value={g} onChange={e => setG(e.target.value)}><option value="m">পুরুষ</option><option value="f">মহিলা</option></select></div>
        <div><label className={lbl}>কাজের ধরন</label>
          <select className={inp} value={act} onChange={e => setAct(e.target.value)}>
            <option value="1.2">বসে কাজ</option><option value="1.375">হালকা চলাফেরা</option><option value="1.55">মাঝারি পরিশ্রম</option><option value="1.725">ভারী পরিশ্রম</option>
          </select></div>
      </div>
      {ok && <Result><Big>BMR {bn(Math.round(bmr))} ক্যালরি/দিন</Big><p className="text-sm text-gray-600">ওজন ধরে রাখতে দৈনিক প্রয়োজন প্রায় {bn(Math.round(bmr * Number(act)))} ক্যালরি (TDEE)</p></Result>}
    </div>
  )
}

/* ── GPA / CGPA ── */
const GRADES: [string, number][] = [['A+', 5], ['A', 4], ['A-', 3.5], ['B', 3], ['C', 2], ['D', 1], ['F', 0]]
export function GpaCalc() {
  const [mode, setMode] = useState<'gpa' | 'cgpa'>('gpa')
  const [rows, setRows] = useState<number[]>([5, 5, 5])
  const [opt, setOpt] = useState<number>(-1)
  const [sem, setSem] = useState<{ g: string; c: string }[]>([{ g: '', c: '' }, { g: '', c: '' }])
  let gpa: number | null = null
  if (mode === 'gpa' && rows.length) {
    const fail = rows.some((p, i) => p === 0 && i !== opt) || (opt >= 0 && rows[opt] === 0 && rows.filter((p, i) => i !== opt && p === 0).length > 0)
    const main = rows.filter((_, i) => i !== opt)
    let sum = main.reduce((s, p) => s + p, 0)
    if (opt >= 0 && rows[opt] > 2) sum += rows[opt] - 2
    gpa = fail || main.some(p => p === 0) ? 0 : Math.min(5, sum / main.length)
  }
  let cgpa: number | null = null
  if (mode === 'cgpa') {
    const valid = sem.filter(s => Number(s.g) > 0 && Number(s.c) > 0)
    if (valid.length) cgpa = valid.reduce((s, x) => s + Number(x.g) * Number(x.c), 0) / valid.reduce((s, x) => s + Number(x.c), 0)
  }
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['gpa', 'GPA (স্কুল/কলেজ)'], ['cgpa', 'CGPA (বিশ্ববিদ্যালয়)']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className={'flex-1 py-2 rounded-xl text-sm font-bold ' + (mode === k ? 'text-white' : 'bg-white border')}
            style={mode === k ? { background: VIOLET } : undefined}>{l}</button>
        ))}
      </div>
      {mode === 'gpa' ? (
        <>
          {rows.map((p, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-sm font-bold w-16 shrink-0">বিষয় {bn(i + 1)}</span>
              <select className={inp} value={p} onChange={e => { const n = rows.slice(); n[i] = Number(e.target.value); setRows(n) }}>
                {GRADES.map(([g, pt]) => <option key={g} value={pt}>{g} ({bn(pt)})</option>)}
              </select>
              <button type="button" className={'text-[11px] font-bold px-2 py-1 rounded-lg shrink-0 ' + (opt === i ? 'text-white' : 'border')} style={opt === i ? { background: VIOLET } : undefined}
                onClick={() => setOpt(opt === i ? -1 : i)}>ঐচ্ছিক</button>
              <button type="button" className="text-red-500 font-bold px-1" onClick={() => setRows(rows.filter((_, x) => x !== i))}>×</button>
            </div>
          ))}
          <button type="button" className="w-full border rounded-xl py-2 text-sm font-bold" onClick={() => setRows([...rows, 5])}>+ বিষয় যোগ করুন</button>
          {gpa !== null && <Result><Big>GPA {bn(gpa.toFixed(2))}</Big><p className="text-xs text-gray-500">ঐচ্ছিক বিষয়ে ২.০০-এর বেশি পয়েন্ট যোগ হয় (বাংলাদেশ পদ্ধতি)। যেকোনো আবশ্যিক বিষয়ে F হলে GPA ০।</p></Result>}
        </>
      ) : (
        <>
          {sem.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input className={inp} type="number" step="0.01" placeholder={'সেমিস্টার ' + bn(i + 1) + '-এর GPA (৪.০০)'} value={s.g}
                onChange={e => { const n = sem.slice(); n[i] = { ...n[i], g: e.target.value }; setSem(n) }} />
              <input className={inp} type="number" placeholder="ক্রেডিট" value={s.c}
                onChange={e => { const n = sem.slice(); n[i] = { ...n[i], c: e.target.value }; setSem(n) }} />
            </div>
          ))}
          <button type="button" className="w-full border rounded-xl py-2 text-sm font-bold" onClick={() => setSem([...sem, { g: '', c: '' }])}>+ সেমিস্টার যোগ করুন</button>
          {cgpa !== null && <Result><Big>CGPA {bn(cgpa.toFixed(2))}</Big></Result>}
        </>
      )}
    </div>
  )
}

/* ── শতকরা ── */
export function PercentCalc() {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [mode, setMode] = useState('of')
  const x = Number(a), y = Number(b)
  const out = mode === 'of' && y !== 0 ? (x / y) * 100 : mode === 'pct' ? (x * y) / 100 : mode === 'chg' && x !== 0 ? ((y - x) / x) * 100 : null
  return (
    <div className={card}>
      <div className="flex gap-2">
        {([['of', 'কত %'], ['pct', '% বের করুন'], ['chg', 'পরিবর্তন %']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className={'flex-1 py-2 rounded-xl text-[13px] font-bold ' + (mode === k ? 'text-white' : 'bg-white border')}
            style={mode === k ? { background: VIOLET } : undefined}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Num label={mode === 'chg' ? 'আগের মান' : mode === 'pct' ? 'মোট মান' : 'অংশ'} v={a} set={setA} />
        <Num label={mode === 'chg' ? 'নতুন মান' : mode === 'pct' ? 'শতকরা (%)' : 'মোট'} v={b} set={setB} />
      </div>
      {out !== null && isFinite(out) && <Result><Big>{bn(out.toFixed(2))}{mode === 'pct' ? '' : '%'}</Big>
        <p className="text-sm text-gray-600">{mode === 'of' ? `${bn(x)} হলো ${bn(y)}-এর ${bn(out.toFixed(2))}%` : mode === 'pct' ? `${bn(y)}% of ${bn(x)} = ${bn(out.toFixed(2))}` : `পরিবর্তন ${out >= 0 ? 'বেড়েছে' : 'কমেছে'} ${bn(Math.abs(out).toFixed(2))}%`}</p></Result>}
    </div>
  )
}

/* ── EMI / ঋণ ── */
export function EmiCalc() {
  const [p, setP] = useState(''); const [r, setR] = useState(''); const [n, setN] = useState('')
  const P = Number(p), R = Number(r) / 1200, N = Number(n)
  const emi = P > 0 && N > 0 ? (R > 0 ? (P * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1) : P / N) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="ঋণের পরিমাণ (৳)" v={p} set={setP} /><Num label="সুদ হার (%/বছর)" v={r} set={setR} /><Num label="মেয়াদ (মাস)" v={n} set={setN} />
      </div>
      {emi > 0 && (
        <Result>
          <Big>মাসিক কিস্তি {money(emi)}</Big>
          <p className="text-sm text-gray-600">মোট পরিশোধ {money(emi * N)} · মোট সুদ {money(emi * N - P)}</p>
        </Result>
      )}
    </div>
  )
}

/* ── একক রূপান্তর ── */
const UNITS: Record<string, { label: string; units: [string, number][] }> = {
  len: { label: 'দৈর্ঘ্য', units: [['মিটার', 1], ['কিলোমিটার', 1000], ['সেন্টিমিটার', 0.01], ['ফুট', 0.3048], ['ইঞ্চি', 0.0254], ['গজ', 0.9144], ['মাইল', 1609.34]] },
  wt: { label: 'ওজন', units: [['কেজি', 1], ['গ্রাম', 0.001], ['মণ', 37.3242], ['সের', 0.933], ['ভরি', 0.011664], ['পাউন্ড', 0.4536], ['টন', 1000]] },
  area: { label: 'জমির ক্ষেত্রফল', units: [['বর্গফুট', 1], ['কাঠা', 720], ['বিঘা', 14400], ['শতাংশ/শতক', 435.6], ['একর', 43560], ['বর্গমিটার', 10.7639]] },
  vol: { label: 'আয়তন', units: [['লিটার', 1], ['মিলিলিটার', 0.001], ['গ্যালন (US)', 3.785], ['কাপ', 0.24]] },
}
export function UnitConv() {
  const [cat, setCat] = useState('len')
  const [v, setV] = useState('')
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(1)
  const u = UNITS[cat]
  const out = Number(v) ? (Number(v) * u.units[from][1]) / u.units[to][1] : 0
  const [temp, setTemp] = useState('')
  const [tc, setTc] = useState(true)
  return (
    <div className={card}>
      <div className="flex gap-2 flex-wrap">
        {Object.entries(UNITS).map(([k, c]) => (
          <button key={k} type="button" onClick={() => { setCat(k); setFrom(0); setTo(1) }} className={'px-3 py-1.5 rounded-full text-xs font-bold ' + (cat === k ? 'text-white' : 'border')}
            style={cat === k ? { background: VIOLET } : undefined}>{c.label}</button>
        ))}
        <button type="button" onClick={() => setCat('temp')} className={'px-3 py-1.5 rounded-full text-xs font-bold ' + (cat === 'temp' ? 'text-white' : 'border')}
          style={cat === 'temp' ? { background: VIOLET } : undefined}>তাপমাত্রা</button>
      </div>
      {cat !== 'temp' ? (
        <>
          <Num label="মান" v={v} set={setV} />
          <div className="grid grid-cols-2 gap-2">
            <div><label className={lbl}>থেকে</label><select className={inp} value={from} onChange={e => setFrom(Number(e.target.value))}>{u.units.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></div>
            <div><label className={lbl}>তে</label><select className={inp} value={to} onChange={e => setTo(Number(e.target.value))}>{u.units.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></div>
          </div>
          {out !== 0 && <Result><Big>{bn(out.toLocaleString('bn-BD', { maximumFractionDigits: 4 }))} {u.units[to][0]}</Big></Result>}
        </>
      ) : (
        <>
          <div className="flex gap-2 items-end">
            <div className="flex-1"><Num label={tc ? 'সেলসিয়াস (°C)' : 'ফারেনহাইট (°F)'} v={temp} set={setTemp} /></div>
            <button type="button" className="border rounded-xl px-3 py-2.5 font-bold text-sm" onClick={() => setTc(!tc)}>⇄ বদলান</button>
          </div>
          {temp !== '' && <Result><Big>{bn((tc ? (Number(temp) * 9) / 5 + 32 : ((Number(temp) - 32) * 5) / 9).toFixed(1))} {tc ? '°F' : '°C'}</Big></Result>}
        </>
      )}
    </div>
  )
}

/* ── হিজরি ⇄ ইংরেজি তারিখ ── */
export function DateConv() {
  const [g, setG] = useState('')
  const [hd, setHd] = useState(''); const [hm2, setHm2] = useState(''); const [hy, setHy] = useState('')
  const [found, setFound] = useState('')
  let hOut: any = null
  if (g) { const d = new Date(g + 'T12:00:00'); if (!isNaN(d.getTime())) hOut = hijri(d) }
  function convert() {
    const D = Number(hd), M = Number(hm2), Y = Number(hy)
    if (!D || !M || !Y) return
    const guess = new Date(Math.round((Y - 1) * 354.37 + (M - 1) * 29.53 + D) * 86400000 + new Date(622, 6, 16).getTime())
    for (let add = -370; add < 370; add++) {
      const d = new Date(guess.getTime() + add * 86400000)
      const h = hijri(d)
      if (h.d === D && h.m === M && h.y === Y) {
        setFound(d.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
        return
      }
    }
    setFound('তারিখটি পাওয়া যায়নি — মান ঠিক আছে কিনা দেখুন।')
  }
  return (
    <div className={card}>
      <div><label className={lbl}>ইংরেজি তারিখ → হিজরি</label><input className={inp} type="date" value={g} onChange={e => setG(e.target.value)} /></div>
      {hOut && <Result><Big>{bn(hOut.d)} {HIJRI_BN[hOut.m - 1]} {bn(hOut.y)} হিজরি</Big></Result>}
      <div className="border-t pt-3">
        <label className={lbl}>হিজরি → ইংরেজি তারিখ</label>
        <div className="grid grid-cols-3 gap-2">
          <input className={inp} type="number" placeholder="দিন" value={hd} onChange={e => setHd(e.target.value)} />
          <input className={inp} type="number" placeholder="মাস (১-১২)" value={hm2} onChange={e => setHm2(e.target.value)} />
          <input className={inp} type="number" placeholder="বছর" value={hy} onChange={e => setHy(e.target.value)} />
        </div>
        <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold mt-2" style={{ background: VIOLET }} onClick={convert}>রূপান্তর করুন</button>
        {found && <p className="text-sm font-bold text-center mt-2">{found}</p>}
        <p className="text-[11px] text-gray-400 mt-1">মাসের নাম: {HIJRI_BN.map((n, i) => bn(i + 1) + '=' + n).join(', ')}</p>
      </div>
    </div>
  )
}

/* ── QR তৈরি ── */
export function QrGen() {
  const [text, setText] = useState('')
  const url = text.trim() ? 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=' + encodeURIComponent(text.trim()) : ''
  return (
    <div className={card}>
      <div><label className={lbl}>লিংক বা লেখা</label><input className={inp} value={text} onChange={e => setText(e.target.value)} placeholder="https://... বা যেকোনো লেখা" /></div>
      {url ? (
        <div className="text-center space-y-2">
          <img src={url} alt="QR" className="w-60 h-60 mx-auto rounded-xl border" />
          <a href={url} download="qr.png" className="inline-block text-white rounded-xl px-4 py-2 text-sm font-bold" style={{ background: VIOLET }}>ছবি ডাউনলোড</a>
          <p className="text-[11px] text-gray-400">QR ছবিটি api.qrserver.com থেকে তৈরি — অ্যাপের ভেতরেই দেখা যাচ্ছে।</p>
        </div>
      ) : <p className="text-sm text-gray-400">লেখা দিলেই QR তৈরি হয়ে যাবে।</p>}
    </div>
  )
}

/* ── পাসওয়ার্ড তৈরি ── */
export function PassGen() {
  const [len, setLen] = useState(14)
  const [sym, setSym] = useState(true)
  const [pw, setPw] = useState('')
  function gen() {
    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789' + (sym ? '!@#$%^&*?' : '')
    const buf = new Uint32Array(len)
    crypto.getRandomValues(buf)
    setPw(Array.from(buf, n => chars[n % chars.length]).join(''))
  }
  useEffect(() => { gen() }, [])
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <label className={lbl + ' !mb-0'}>দৈর্ঘ্য: {bn(len)}</label>
        <input type="range" min={8} max={32} value={len} onChange={e => setLen(Number(e.target.value))} className="flex-1" />
        <label className="text-sm font-bold flex items-center gap-1.5"><input type="checkbox" checked={sym} onChange={e => setSym(e.target.checked)} /> চিহ্ন</label>
      </div>
      <div className="rounded-xl bg-slate-900 text-white font-mono text-center py-3.5 px-3 break-all text-[15px]">{pw}</div>
      <div className="flex gap-2">
        <button type="button" className="flex-1 text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }} onClick={() => { playSound('tap'); gen() }}>নতুন তৈরি</button>
        <button type="button" className="flex-1 border rounded-xl py-2.5 font-bold" onClick={() => { navigator.clipboard?.writeText(pw).catch(() => {}) }}>কপি করুন</button>
      </div>
      <p className="text-[11px] text-gray-400">পাসওয়ার্ড আপনার ফোনেই তৈরি হয়, কোথাও পাঠানো হয় না।</p>
    </div>
  )
}

/* ── স্টপওয়াচ ── */
export function Stopwatch() {
  const [run, setRun] = useState(false)
  const [ms, setMs] = useState(0)
  const [laps, setLaps] = useState<number[]>([])
  const startRef = useRef(0)
  const baseRef = useRef(0)
  useEffect(() => {
    if (!run) return
    startRef.current = Date.now()
    const id = setInterval(() => setMs(baseRef.current + (Date.now() - startRef.current)), 47)
    return () => clearInterval(id)
  }, [run])
  const fmt = (x: number) => {
    const s = Math.floor(x / 1000)
    return bn(String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') + '.' + String(Math.floor((x % 1000) / 10)).padStart(2, '0'))
  }
  return (
    <div className={card + ' text-center'}>
      <p className="text-5xl font-extrabold tabular-nums py-3">{fmt(ms)}</p>
      <div className="flex gap-2 justify-center">
        <button type="button" className="px-5 py-2.5 rounded-xl text-white font-bold" style={{ background: run ? '#dc2626' : VIOLET }}
          onClick={() => { if (run) { baseRef.current = ms } setRun(!run) }}>{run ? 'থামান' : ms > 0 ? 'আবার শুরু' : 'শুরু'}</button>
        <button type="button" className="px-4 py-2.5 rounded-xl border font-bold" disabled={!run} onClick={() => setLaps([ms, ...laps])}>ল্যাপ</button>
        <button type="button" className="px-4 py-2.5 rounded-xl border font-bold" onClick={() => { setRun(false); setMs(0); baseRef.current = 0; setLaps([]) }}>রিসেট</button>
      </div>
      {laps.map((l, i) => <p key={i} className="text-sm text-gray-600">ল্যাপ {bn(laps.length - i)}: {fmt(l)}</p>)}
    </div>
  )
}

/* ── কাউন্টডাউন / পড়ার টাইমার ── */
export function Countdown() {
  const [min, setMin] = useState('25')
  const [left, setLeft] = useState<number | null>(null)
  const [run, setRun] = useState(false)
  useEffect(() => {
    if (!run || left === null) return
    if (left <= 0) {
      setRun(false)
      try { navigator.vibrate?.([300, 150, 300]) } catch {}
      playSound('success')
      return
    }
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [run, left])
  const mm = left !== null ? Math.floor(left / 60) : 0
  const ss = left !== null ? left % 60 : 0
  return (
    <div className={card + ' text-center'}>
      {left === null ? (
        <>
          <div className="flex gap-2 justify-center">
            {[5, 10, 15, 25, 45, 60].map(m => (
              <button key={m} type="button" onClick={() => setMin(String(m))} className={'px-3 py-1.5 rounded-full text-sm font-bold ' + (min === String(m) ? 'text-white' : 'border')}
                style={min === String(m) ? { background: VIOLET } : undefined}>{bn(m)} মি</button>
            ))}
          </div>
          <Num label="মিনিট" v={min} set={setMin} />
          <button type="button" className="w-full text-white rounded-xl py-3 font-bold" style={{ background: VIOLET }}
            onClick={() => { setLeft(Math.max(1, Number(min)) * 60); setRun(true) }}>শুরু করুন</button>
        </>
      ) : (
        <>
          <p className="text-6xl font-extrabold tabular-nums py-3">{bn(String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'))}</p>
          {left === 0 && <p className="font-bold text-green-700">সময় শেষ!</p>}
          <div className="flex gap-2 justify-center">
            <button type="button" className="px-5 py-2.5 rounded-xl text-white font-bold" style={{ background: VIOLET }} onClick={() => setRun(!run)}>{run ? 'বিরতি' : 'চালু'}</button>
            <button type="button" className="px-4 py-2.5 rounded-xl border font-bold" onClick={() => { setLeft(null); setRun(false) }}>রিসেট</button>
          </div>
        </>
      )}
    </div>
  )
}

/* ── নোট ── */
export function NotesTool() {
  const [notes, setNotes] = useState<{ t: string; at: number }[]>(() => { try { return JSON.parse(localStorage.getItem('tool-notes') || '[]') } catch { return [] } })
  const [txt, setTxt] = useState('')
  const saveAll = (n: any) => { setNotes(n); try { localStorage.setItem('tool-notes', JSON.stringify(n)) } catch {} }
  return (
    <div className={card}>
      <textarea className={inp} rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="এখানে লিখুন..." />
      <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }}
        onClick={() => { if (txt.trim()) { saveAll([{ t: txt.trim(), at: Date.now() }, ...notes]); setTxt('') } }}>নোট রাখুন</button>
      {notes.map((n, i) => (
        <div key={i} className="border rounded-xl p-3 flex gap-2">
          <p className="flex-1 text-sm whitespace-pre-wrap">{n.t}</p>
          <button type="button" className="text-red-500 font-bold shrink-0" onClick={() => saveAll(notes.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
      {notes.length === 0 && <p className="text-sm text-gray-400 text-center">নোট শুধু আপনার ফোনে থাকে।</p>}
    </div>
  )
}

/* ── শব্দ গণনা ── */
export function WordCount() {
  const [t, setT] = useState('')
  const words = t.trim() ? t.trim().split(/\s+/).length : 0
  const mins = words / 130
  return (
    <div className={card}>
      <textarea className={inp} rows={6} value={t} onChange={e => setT(e.target.value)} placeholder="লেখা পেস্ট করুন বা লিখুন..." />
      <div className="grid grid-cols-4 gap-2 text-center">
        {[[bn(words), 'শব্দ'], [bn(t.length), 'অক্ষর'], [bn(t.replace(/\s/g, '').length), 'স্পেস ছাড়া'], [bn(t.split('\n').filter(Boolean).length), 'লাইন']].map(([v, l]) => (
          <div key={l} className="rounded-xl bg-slate-50 border border-slate-100 py-2"><p className="font-extrabold">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>
        ))}
      </div>
      {words > 0 && <p className="text-sm text-gray-600 text-center">পড়তে সময় লাগবে প্রায় {bn(Math.max(1, Math.round(mins)))} মিনিট</p>}
    </div>
  )
}

/* ── টিপ ── */
export function TipCalc() {
  const [bill, setBill] = useState(''); const [pct, setPct] = useState('10'); const [people, setPeople] = useState('1')
  const B = Number(bill), tip = (B * Number(pct)) / 100, per = Number(people) > 0 ? (B + tip) / Number(people) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="বিল (৳)" v={bill} set={setBill} /><Num label="টিপ (%)" v={pct} set={setPct} /><Num label="লোক" v={people} set={setPeople} />
      </div>
      {B > 0 && <Result><Big>টিপ {money(tip)} · মোট {money(B + tip)}</Big>{Number(people) > 1 && <p className="text-sm text-gray-600">জনপ্রতি {money(per)}</p>}</Result>}
    </div>
  )
}

/* ── ডিসকাউন্ট ── */
export function DiscountCalc() {
  const [price, setPrice] = useState(''); const [off, setOff] = useState('')
  const P = Number(price), saveAmt = (P * Number(off)) / 100
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="আসল দাম (৳)" v={price} set={setPrice} /><Num label="ছাড় (%)" v={off} set={setOff} /></div>
      {P > 0 && Number(off) > 0 && <Result><Big>দিতে হবে {money(P - saveAmt)}</Big><p className="text-sm text-gray-600">সাশ্রয় {money(saveAmt)}</p></Result>}
    </div>
  )
}

/* ── জ্বালানি খরচ ── */
export function FuelCalc() {
  const [dist, setDist] = useState(''); const [mil, setMil] = useState(''); const [price, setPrice] = useState('')
  const litres = Number(dist) > 0 && Number(mil) > 0 ? Number(dist) / Number(mil) : 0
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2">
        <Num label="দূরত্ব (কিমি)" v={dist} set={setDist} /><Num label="মাইলেজ (কিমি/লিটার)" v={mil} set={setMil} /><Num label="তেলের দাম (৳/লিটার)" v={price} set={setPrice} />
      </div>
      {litres > 0 && <Result><Big>লাগবে {bn(litres.toFixed(2))} লিটার</Big>{Number(price) > 0 && <p className="text-sm text-gray-600">খরচ প্রায় {money(litres * Number(price))}</p>}</Result>}
    </div>
  )
}

/* ── বিদ্যুৎ বিল (আনুমানিক) ── */
export function ElecBill() {
  const [unit, setUnit] = useState('')
  const slabs: [number, number][] = [[75, 5.26], [125, 7.2], [100, 7.59], [100, 8.02], [200, 12.67], [Infinity, 14.61]]
  let rest = Number(unit) || 0
  let energy = 0
  for (const [cap, rate] of slabs) { const take = Math.min(rest, cap); if (take <= 0) break; energy += take * rate; rest -= take }
  const demand = 42, meter = 40
  const total = Number(unit) > 0 ? (energy + demand + meter) * 1.05 : 0
  return (
    <div className={card}>
      <Num label="ব্যবহৃত ইউনিট (kWh)" v={unit} set={setUnit} />
      {total > 0 && (
        <Result>
          <Big>আনুমানিক বিল {money(total)}</Big>
          <p className="text-sm text-gray-600">এনার্জি চার্জ {money(energy)} + ডিমান্ড {money(demand)} + মিটার ভাড়া {money(meter)} + ৫% ভ্যাট</p>
        </Result>
      )}
      <p className="text-[11px] text-gray-400">আবাসিক স্ল্যাব অনুযায়ী আনুমানিক হিসাব — এলাকা ও বিতরণ কোম্পানি ভেদে আসল বিলে ফারাক হতে পারে।</p>
    </div>
  )
}

/* ── তারিখের পার্থক্য ও তারিখ যোগ ── */
export function DateDiff() {
  const [a, setA] = useState(''); const [b, setB] = useState('')
  const [base, setBase] = useState(''); const [add, setAdd] = useState('')
  let diff: number | null = null
  if (a && b) { const x = new Date(a + 'T00:00:00').getTime(), y = new Date(b + 'T00:00:00').getTime(); if (!isNaN(x) && !isNaN(y)) diff = Math.round(Math.abs(y - x) / 86400000) }
  let added = ''
  if (base && add !== '') {
    const d = new Date(base + 'T00:00:00')
    if (!isNaN(d.getTime())) { d.setDate(d.getDate() + Number(add)); added = d.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>প্রথম তারিখ</label><input className={inp} type="date" value={a} onChange={e => setA(e.target.value)} /></div>
        <div><label className={lbl}>দ্বিতীয় তারিখ</label><input className={inp} type="date" value={b} onChange={e => setB(e.target.value)} /></div>
      </div>
      {diff !== null && <Result><Big>{bn(diff)} দিনের পার্থক্য</Big><p className="text-sm text-gray-600">প্রায় {bn(Math.floor(diff / 7))} সপ্তাহ {bn(diff % 7)} দিন</p></Result>}
      <div className="border-t pt-3 grid grid-cols-2 gap-2">
        <div><label className={lbl}>তারিখ থেকে</label><input className={inp} type="date" value={base} onChange={e => setBase(e.target.value)} /></div>
        <Num label="দিন যোগ/বিয়োগ (+/-)" v={add} set={setAdd} />
      </div>
      {added && <Result><Big>{added}</Big></Result>}
    </div>
  )
}

/* ── র‍্যান্ডম নম্বর ── */
export function RandomNum() {
  const [min, setMin] = useState('1'); const [max, setMax] = useState('100'); const [val, setVal] = useState<number | null>(null)
  function roll() {
    const lo = Math.min(Number(min) || 0, Number(max) || 0), hi = Math.max(Number(min) || 0, Number(max) || 0)
    const buf = new Uint32Array(1); crypto.getRandomValues(buf)
    setVal(lo + (buf[0] % (hi - lo + 1)))
  }
  return (
    <div className={card + ' text-center'}>
      <div className="grid grid-cols-2 gap-2 text-left"><Num label="সর্বনিম্ন" v={min} set={setMin} /><Num label="সর্বোচ্চ" v={max} set={setMax} /></div>
      {val !== null && <p className="text-5xl font-extrabold py-2" style={{ color: VIOLET }}>{bn(val)}</p>}
      <button type="button" className="w-full text-white rounded-xl py-3 font-bold" style={{ background: VIOLET }} onClick={() => { playSound('tap'); roll() }}>নম্বর তুলুন</button>
    </div>
  )
}

/* ── কয়েন ও ডাইস ── */
export function CoinDice() {
  const [coin, setCoin] = useState('')
  const [dice, setDice] = useState<number[]>([])
  const rnd = (n: number) => { const b = new Uint32Array(1); crypto.getRandomValues(b); return (b[0] % n) + 1 }
  return (
    <div className={card + ' text-center'}>
      <p className="text-4xl font-extrabold h-12 flex items-center justify-center">{coin || '🪙'}</p>
      <button type="button" className="w-full border rounded-xl py-2.5 font-bold" onClick={() => { playSound('tap'); setCoin(rnd(2) === 1 ? 'হেড (শাপলা)' : 'টেইল (লেখা)') }}>কয়েন ছুঁড়ুন</button>
      <div className="flex gap-2 justify-center py-1">
        {dice.map((d, i) => <span key={i} className="w-12 h-12 rounded-xl border-2 flex items-center justify-center text-xl font-extrabold" style={{ borderColor: VIOLET, color: VIOLET }}>{bn(d)}</span>)}
        {dice.length === 0 && <span className="text-gray-400 text-sm">ডাইসের ফল এখানে আসবে</span>}
      </div>
      <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }} onClick={() => { playSound('tap'); setDice([rnd(6), rnd(6)]) }}>দুই ডাইস ছুঁড়ুন</button>
    </div>
  )
}

/* ── মুদ্রা রূপান্তর (লাইভ) ── */
export function CurrencyConv() {
  const [amt, setAmt] = useState('1'); const [from, setFrom] = useState('USD'); const [to, setTo] = useState('BDT')
  const [rates, setRates] = useState<Record<string, number> | null>(null)
  const [fail, setFail] = useState(false)
  useEffect(() => {
    fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json()).then(j => { if (j?.rates) setRates(j.rates); else setFail(true) }).catch(() => setFail(true))
  }, [])
  const out = rates && Number(amt) ? (Number(amt) / (rates[from] || 1)) * (rates[to] || 1) : 0
  const codes = ['USD', 'BDT', 'SAR', 'AED', 'KWD', 'MYR', 'GBP', 'EUR', 'INR', 'QAR', 'OMR']
  return (
    <div className={card}>
      <Num label="পরিমাণ" v={amt} set={setAmt} />
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>থেকে</label><select className={inp} value={from} onChange={e => setFrom(e.target.value)}>{codes.map(c => <option key={c}>{c}</option>)}</select></div>
        <div><label className={lbl}>তে</label><select className={inp} value={to} onChange={e => setTo(e.target.value)}>{codes.map(c => <option key={c}>{c}</option>)}</select></div>
      </div>
      {fail && <p className="text-sm text-red-600">লাইভ রেট আনা যায়নি — ইন্টারনেট দেখুন।</p>}
      {out > 0 && <Result><Big>{bn(out.toLocaleString('bn-BD', { maximumFractionDigits: 2 }))} {to}</Big><p className="text-xs text-gray-500">লাইভ আন্তঃব্যাংক রেট (open.er-api.com) — মানি এক্সচেঞ্জে কিছুটা কম পেতে পারেন।</p></Result>}
    </div>
  )
}

/* ── ঘুমের হিসাব ── */
export function SleepCalc() {
  const [wake, setWake] = useState('06:00')
  const times = [6, 5, 4].map(cycles => {
    const [h, m] = wake.split(':').map(Number)
    const d = new Date(); d.setHours(h || 6, m || 0, 0, 0)
    d.setMinutes(d.getMinutes() - cycles * 90 - 15)
    return { cycles, t: d.toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' }) }
  })
  return (
    <div className={card}>
      <div><label className={lbl}>কখন উঠতে চান?</label><input className={inp} type="time" value={wake} onChange={e => setWake(e.target.value)} /></div>
      <p className="text-sm text-gray-600">ঘুমের চক্র ৯০ মিনিটের হয়। চক্রের শেষে উঠলে তরতাজা লাগে। ঘুমাতে যাওয়ার সময় (শুয়ে পড়ার ১৫ মিনিটসহ):</p>
      {times.map(({ cycles, t }) => (
        <div key={cycles} className="flex justify-between items-center rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <span className="font-bold">{t}</span><span className="text-xs text-gray-500">{bn(cycles)} চক্র · {bn(cycles * 1.5)} ঘণ্টা ঘুম</span>
        </div>
      ))}
    </div>
  )
}

/* ── পরবর্তী নামাজ ── */
export function NextPrayerTool() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const nx = nextPrayer(now)
  if (!nx) return <div className={card}><p className="text-sm text-gray-500">হিসাব করা যাচ্ছে না।</p></div>
  const left = nx.at - now
  const s = Math.max(0, Math.floor(left / 1000))
  return (
    <div className={card + ' text-center'}>
      <p className="text-sm text-gray-500">{nx.loc.name} — পরবর্তী ওয়াক্ত</p>
      <p className="text-3xl font-extrabold" style={{ color: VIOLET }}>{PN[nx.key]}</p>
      <p className="text-5xl font-extrabold tabular-nums">{bn([Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':'))}</p>
      <p className="text-sm text-gray-600">সময়: {new Date(nx.at).toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' })}</p>
    </div>
  )
}

/* ── রেজিস্ট্রি ── */
export type MiniTool = { key: string; label: string; section: string; Comp: () => JSX.Element }
export const MINI_TOOLS: MiniTool[] = [
  { key: 'age', label: 'বয়স ক্যালকুলেটর', section: 'ক্যালকুলেটর', Comp: AgeCalc },
  { key: 'bmi', label: 'BMI ক্যালকুলেটর', section: 'ক্যালকুলেটর', Comp: BmiCalc },
  { key: 'bmr', label: 'BMR ও ক্যালরি', section: 'ক্যালকুলেটর', Comp: BmrCalc },
  { key: 'gpa', label: 'GPA / CGPA', section: 'ক্যালকুলেটর', Comp: GpaCalc },
  { key: 'percent', label: 'শতকরা হিসাব', section: 'ক্যালকুলেটর', Comp: PercentCalc },
  { key: 'emi', label: 'ঋণ ও কিস্তি (EMI)', section: 'ক্যালকুলেটর', Comp: EmiCalc },
  { key: 'discount', label: 'ছাড়ের হিসাব', section: 'ক্যালকুলেটর', Comp: DiscountCalc },
  { key: 'tip', label: 'টিপ ক্যালকুলেটর', section: 'ক্যালকুলেটর', Comp: TipCalc },
  { key: 'fuel', label: 'জ্বালানি খরচ', section: 'ক্যালকুলেটর', Comp: FuelCalc },
  { key: 'elec', label: 'বিদ্যুৎ বিল', section: 'ক্যালকুলেটর', Comp: ElecBill },
  { key: 'unit', label: 'একক রূপান্তর', section: 'রূপান্তর', Comp: UnitConv },
  { key: 'currency', label: 'মুদ্রা রূপান্তর', section: 'রূপান্তর', Comp: CurrencyConv },
  { key: 'dateconv', label: 'হিজরি ⇄ ইংরেজি', section: 'রূপান্তর', Comp: DateConv },
  { key: 'datediff', label: 'তারিখের হিসাব', section: 'সময় ও তারিখ', Comp: DateDiff },
  { key: 'stopwatch', label: 'স্টপওয়াচ', section: 'সময় ও তারিখ', Comp: Stopwatch },
  { key: 'countdown', label: 'পড়ার টাইমার', section: 'সময় ও তারিখ', Comp: Countdown },
  { key: 'sleep', label: 'ঘুমের হিসাব', section: 'সময় ও তারিখ', Comp: SleepCalc },
  { key: 'nextprayer', label: 'পরবর্তী নামাজ', section: 'সময় ও তারিখ', Comp: NextPrayerTool },
  { key: 'qr', label: 'QR তৈরি', section: 'দৈনন্দিন', Comp: QrGen },
  { key: 'pass', label: 'পাসওয়ার্ড তৈরি', section: 'দৈনন্দিন', Comp: PassGen },
  { key: 'notes', label: 'নোট', section: 'দৈনন্দিন', Comp: NotesTool },
  { key: 'words', label: 'শব্দ গণনা', section: 'দৈনন্দিন', Comp: WordCount },
  { key: 'random', label: 'র‍্যান্ডম নম্বর', section: 'দৈনন্দিন', Comp: RandomNum },
  { key: 'coin', label: 'কয়েন ও ডাইস', section: 'দৈনন্দিন', Comp: CoinDice },
  { key: 'zakat', label: 'যাকাত ক্যালকুলেটর', section: 'ইসলামিক টুলস', Comp: Zakat },
  { key: 'quiz', label: 'ইসলামিক কুইজ', section: 'ইসলামিক টুলস', Comp: IslamicQuiz },
]
