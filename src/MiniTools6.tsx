import { useEffect, useRef, useState } from 'react'
import { bn, inp, lbl, card, VIOLET, money, Num, Result, Big } from './MiniTools'
import type { MiniTool } from './MiniTools'

/* আরও ৬০টি টুল (ষষ্ঠ ধাপ) — সবই সত্যিকারের হিসাব/লজিক/খেলা, ডিভাইসেই থাকে।
   কোনো শব্দ নেই (সাইমন/মেট্রোনোমও শুধু দৃশ্যমান), কোনো বাইরের লিংক নেই। */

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
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

/* ════════ ক্যালকুলেটর ════════ */

/* 1 ── সম্ভাবনা হিসাব ── */
export function ProbCalc() {
  const [mode, setMode] = useState('dice')
  const [n, setN] = useState('2'); const [target, setTarget] = useState('7')
  const N = Number(n), T = Number(target)
  let res = ''
  if (mode === 'dice') {
    let fav = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === T) fav++
    res = T >= 2 && T <= 12 ? 'দুটি ছক্কায় যোগফল ' + bn(T) + ' পাওয়ার সম্ভাবনা: ' + bn(fav) + '/৩৬ = ' + num2(fav / 36 * 100) + '%' : 'যোগফল ২–১২ এর মধ্যে দিন'
  } else if (mode === 'coin') {
    let fav = 0; const total = Math.pow(2, N)
    const C = (nn: number, kk: number) => { let r = 1; for (let i = 0; i < kk; i++) r = r * (nn - i) / (i + 1); return r }
    fav = T >= 0 && T <= N ? C(N, T) : 0
    res = N >= 1 && N <= 20 ? bn(N) + 'টি কয়েনে ঠিক ' + bn(T) + 'টি হেড: ' + num2(fav / total * 100) + '% (' + bn(fav) + '/' + bn(total) + ')' : 'কয়েন ১–২০টি দিন'
  } else {
    const p = N >= 1 ? Math.pow(1 / 6, 0) * (1 / Math.pow(6, 1)) : 0
    res = 'একটি ছক্কায় নির্দিষ্ট সংখ্যা (' + bn(T) + ') পাওয়ার সম্ভাবনা: ' + (T >= 1 && T <= 6 ? '১/৬ = ১৬.৬৭%' : 'সংখ্যা ১–৬ দিন')
    void p
  }
  return (
    <div className={card}>
      <div className="flex gap-2 flex-wrap">
        {[['dice', 'দুই ছক্কার যোগফল'], ['coin', 'কয়েনে হেড'], ['single', 'এক ছক্কা']].map(([k, l]) => <button key={k} className={mode === k ? btn : btnGhost} style={mode === k ? { background: VIOLET } : {}} onClick={() => setMode(k)}>{l}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {mode === 'coin' && <Num label="কয়েন সংখ্যা" v={n} set={setN} />}
        <Num label={mode === 'dice' ? 'কাঙ্ক্ষিত যোগফল' : mode === 'coin' ? 'কয়টি হেড' : 'কাঙ্ক্ষিত সংখ্যা'} v={target} set={setTarget} />
      </div>
      <Result><Big>{res}</Big></Result>
    </div>
  )
}

/* 2 ── সরল সমীকরণ সমাধান ── */
export function LinearEq() {
  const [a, setA] = useState('2'); const [b, setB] = useState('3'); const [c, setC] = useState('1'); const [d, setD] = useState('9')
  const A = Number(a), B = Number(b), C = Number(c), D = Number(d)
  const denom = A - C
  return (
    <div className={card}>
      <p className="text-center font-bold text-lg" dir="ltr">{a || 0}x + {b || 0} = {c || 0}x + {d || 0}</p>
      <div className="grid grid-cols-4 gap-2"><Num label="a" v={a} set={setA} /><Num label="b" v={b} set={setB} /><Num label="c" v={c} set={setC} /><Num label="d" v={d} set={setD} /></div>
      {denom !== 0 ? <Result><Big>x = {num2((D - B) / denom)}</Big>
        <p className="text-sm text-gray-500 text-left">ধাপ: {bn(A)}x − {bn(C)}x = {bn(D)} − {bn(B)} → {bn(denom)}x = {bn(D - B)} → x = {num2((D - B) / denom)}</p></Result>
      : <Result><Big>{B === D ? 'অসীম সমাধান (দুই পক্ষ একই)' : 'কোনো সমাধান নেই'}</Big></Result>}
    </div>
  )
}

/* ════════ পড়াশোনা ════════ */

/* 3 ── অধ্যায় ট্র্যাকার ── */
export function ChapterTrack() {
  type S = { id: string; name: string; total: number; done: number }
  const [list, setList] = useLS<S[]>('mt6-chapters', [])
  const [name, setName] = useState(''); const [total, setTotal] = useState('')
  const add = () => { if (!name.trim() || !(Number(total) > 0)) return; setList([...list, { id: uid(), name: name.trim(), total: Number(total), done: 0 }]); setName(''); setTotal('') }
  const setDone = (id: string, d: number) => setList(list.map(s => s.id === id ? { ...s, done: Math.max(0, Math.min(s.total, d)) } : s))
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="বিষয়ের নাম" value={name} onChange={e => setName(e.target.value)} /><input className={inp} type="number" placeholder="মোট অধ্যায়" value={total} onChange={e => setTotal(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.map(s => (
        <div key={s.id} className="border-b border-slate-50 py-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-sm">{s.name}</span>
            <span className="flex items-center gap-2">
              <button className={btnGhost + ' !py-0.5 !px-2.5'} onClick={() => setDone(s.id, s.done - 1)}>−</button>
              <b className="text-sm">{bn(s.done)}/{bn(s.total)}</b>
              <button className={btnGhost + ' !py-0.5 !px-2.5'} onClick={() => setDone(s.id, s.done + 1)}>+</button>
              <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== s.id))}>✕</button>
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden mt-1.5"><div className="h-full rounded-full transition-all" style={{ width: (s.done / s.total * 100) + '%', background: VIOLET }} /></div>
        </div>
      ))}
      {!list.length && <p className="text-sm text-gray-400">প্রতিটি বিষয়ের অধ্যায় শেষ হলেই এগিয়ে রাখুন — অগ্রগতি চোখে দেখা যাবে।</p>}
    </div>
  )
}

/* 4 ── ভুলের খাতা ── */
export function MistakeLog() {
  type E = { id: string; date: string; subject: string; text: string; reviewed: boolean }
  const [list, setList] = useLS<E[]>('mt6-mistakes', [])
  const [subject, setSubject] = useState(''); const [text, setText] = useState('')
  const add = () => { if (!text.trim()) return; setList([{ id: uid(), date: todayStr(), subject: subject.trim() || 'সাধারণ', text: text.trim(), reviewed: false }, ...list]); setText('') }
  return (
    <div className={card}>
      <input className={inp} placeholder="বিষয় (যেমন: আরবি ব্যাকরণ)" value={subject} onChange={e => setSubject(e.target.value)} />
      <textarea className={ta} rows={2} placeholder="কোথায় ভুল হয়েছিল, সঠিকটা কী — লিখুন" value={text} onChange={e => setText(e.target.value)} />
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={add}>খাতায় লিখুন</button>
      {list.map(e => (
        <div key={e.id} className="flex gap-2 items-start border-b border-slate-50 py-2">
          <input type="checkbox" checked={e.reviewed} onChange={ev => setList(list.map(x => x.id === e.id ? { ...x, reviewed: ev.target.checked } : x))} className="w-5 h-5 mt-0.5 accent-violet-600" />
          <div className="flex-1"><p className={'text-sm ' + (e.reviewed ? 'line-through text-gray-400' : '')}><b>{e.subject}:</b> {e.text}</p><p className="text-xs text-gray-400">{bn(e.date)}{e.reviewed ? ' · আবার দেখা হয়েছে ✓' : ''}</p></div>
          <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button>
        </div>
      ))}
      <p className="text-xs text-gray-400">ভুল লিখে রেখে বারবার দেখলে একই ভুল আর হয় না — পরীক্ষার আগে তালিকাটা দেখে নিন।</p>
    </div>
  )
}

/* 5 ── রিভিশন প্ল্যানার ── */
export function RevisionPlan() {
  const [exam, setExam] = useState(''); const [topics, setTopics] = useState('')
  const list = topics.split('\n').map(t => t.trim()).filter(Boolean)
  let plan: { topic: string; dates: string[] }[] = []
  if (exam && list.length) {
    const ex = new Date(exam + 'T00:00').getTime()
    plan = list.map((t, i) => {
      const first = ex - (list.length - i) * 2 * 86400000
      const dates = [0, 2, 6, 13].map(off => new Date(first + off * 86400000)).filter(d => d.getTime() <= ex).map(d => d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }))
      return { topic: t, dates }
    })
  }
  return (
    <div className={card}>
      <div><label className={lbl}>পরীক্ষার তারিখ</label><input className={inp} type="date" value={exam} onChange={e => setExam(e.target.value)} /></div>
      <div><label className={lbl}>বিষয়/অধ্যায় (প্রতি লাইনে একটি)</label><textarea className={ta} rows={4} placeholder={'অধ্যায় ১\nঅধ্যায় ২\nঅধ্যায় ৩'} value={topics} onChange={e => setTopics(e.target.value)} /></div>
      {plan.length > 0 && <Result><p className="font-bold text-left pb-1">ব্যবধান-পুনরাবৃত্তি পরিকল্পনা (পড়া → +২ দিন → +৬ দিন → +১৩ দিন):</p>
        {plan.map((p, i) => <Row key={i} k={p.topic} v={p.dates.join(' · ')} />)}
        <button className={btnGhost + ' w-full mt-2'} onClick={() => copy(plan.map(p => p.topic + ': ' + p.dates.join(', ')).join('\n'))}>পরিকল্পনা কপি করুন</button></Result>}
    </div>
  )
}

/* 6 ── পোমোডোরো খাতা ── */
export function PomoLog() {
  const [log, setLog] = useLS<Record<string, number>>('mt6-pomo', {})
  const today = todayStr()
  const add = (n: number) => setLog({ ...log, [today]: Math.max(0, (log[today] || 0) + n) })
  const days = Object.entries(log).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7)
  const weekTotal = days.reduce((s, [, v]) => s + v, 0)
  return (
    <div className={card}>
      <Result><Big>আজ: {bn(log[today] || 0)} সেশন ({bn((log[today] || 0) * 25)} মিনিট)</Big>
        <Row k="গত ৭ দিনের মোট" v={bn(weekTotal) + ' সেশন'} bold /></Result>
      <div className="flex gap-2">
        <button className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => add(1)}>+ ১ সেশন শেষ করলাম</button>
        <button className={btnGhost} onClick={() => add(-1)}>−</button>
      </div>
      {days.map(([d, v]) => <Row key={d} k={bn(d)} v={bn(v) + ' সেশন'} />)}
      <p className="text-xs text-gray-400">২৫ মিনিট মনোযোগ দিয়ে পড়ে ৫ মিনিট বিরতি — এক সেশন শেষ হলেই এখানে যোগ করুন।</p>
    </div>
  )
}

/* 7 ── পড়ার গতি মাপা (WPM) ── */
export function ReadWpm() {
  const passage = 'বাংলাদেশ দক্ষিণ এশিয়ার একটি সুন্দর দেশ। এদেশের বুক চিরে বয়ে গেছে শত শত নদী। সবুজ ধানক্ষেত, চা বাগান আর সুন্দরবনের ম্যানগ্রোভ বন দেশটিকে করেছে অনন্য। এখানকার মানুষ অতিথিপরায়ণ ও পরিশ্রমী। ছয়টি ঋতুতে প্রকৃতি সাজে নতুন নতুন রূপে। গ্রীষ্মে আম-কাঁঠালের ঘ্রাণ, বর্ষায় নদীতে নতুন পানি, শীতে পিঠা-পুলির উৎসব — প্রতিটি ঋতুরই আলাদা আনন্দ। পড়াশোনা ও জ্ঞান অর্জনের মাধ্যমে আমরা দেশের উন্নয়নে ভূমিকা রাখতে পারি।'
  const words = passage.split(/\s+/).length
  const [phase, setPhase] = useState<'idle' | 'reading' | 'done'>('idle')
  const [sec, setSec] = useState(0)
  const startRef = useRef(0)
  useEffect(() => { if (phase !== 'reading') return; const t = setInterval(() => setSec((Date.now() - startRef.current) / 1000), 100); return () => clearInterval(t) }, [phase])
  return (
    <div className={card}>
      {phase === 'idle' && <><p className="text-sm text-gray-500">নিচের অনুচ্ছেদটি স্বাভাবিক গতিতে পড়ুন। শুরু চাপলে সময় গণনা শুরু হবে; পড়া শেষ হলে "শেষ করলাম" চাপুন।</p>
        <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { startRef.current = Date.now(); setPhase('reading') }}>পড়া শুরু করুন</button></>}
      {phase !== 'idle' && <p className="text-base leading-relaxed bg-slate-50 rounded-xl p-3">{passage}</p>}
      {phase === 'reading' && <><p className="text-center font-bold">সময়: {num2(sec)} সেকেন্ড</p>
        <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => setPhase('done')}>পড়া শেষ করলাম</button></>}
      {phase === 'done' && <Result><Big>আপনার গতি: {bn(Math.round(words / (sec / 60)))} শব্দ/মিনিট</Big>
        <p className="text-sm text-gray-600">মোট {bn(words)} শব্দ পড়লেন {num2(sec)} সেকেন্ডে। প্রাপ্তবয়স্কদের গড় পড়ার গতি সাধারণত ১৫০–২৫০ শব্দ/মিনিট।</p>
        <button className={btnGhost + ' w-full mt-2'} onClick={() => setPhase('idle')}>আবার মাপুন</button></Result>}
    </div>
  )
}

/* 8 ── ইংরেজি শব্দভাণ্ডার ── */
export function EngVocab() {
  const WORDS: [string, string][] = [
    ['Abandon', 'ত্যাগ করা'], ['Brilliant', 'উজ্জ্বল / অসাধারণ'], ['Courage', 'সাহস'], ['Diligent', 'পরিশ্রমী'], ['Eloquent', 'বাকপটু'],
    ['Fragile', 'ভঙ্গুর'], ['Genuine', 'খাঁটি / আসল'], ['Humble', 'বিনয়ী'], ['Immense', 'বিশাল'], ['Justice', 'ন্যায়বিচার'],
    ['Knowledge', 'জ্ঞান'], ['Liberty', 'স্বাধীনতা'], ['Mercy', 'দয়া / রহমত'], ['Noble', 'মহৎ'], ['Obedient', 'বাধ্য / অনুগত'],
    ['Patient', 'ধৈর্যশীল'], ['Quest', 'অনুসন্ধান'], ['Rapid', 'দ্রুত'], ['Sincere', 'আন্তরিক'], ['Truthful', 'সত্যবাদী'],
    ['Unique', 'অনন্য'], ['Victory', 'বিজয়'], ['Wisdom', 'প্রজ্ঞা / হিকমত'], ['Yield', 'ফলন / হার মানা'], ['Zeal', 'উদ্যম'],
  ]
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn')
  const [qi, setQi] = useState(0); const [score, setScore] = useState(0); const [picked, setPicked] = useState(-1)
  const q = WORDS[qi % WORDS.length]
  const opts = [q, ...WORDS.filter(w => w !== q).sort(() => 0.5 - Math.random()).slice(0, 2)].sort(() => 0.5 - Math.random())
  const [qopts, setQopts] = useState(opts)
  useEffect(() => { if (mode === 'quiz') { const qq = WORDS[qi % WORDS.length]; setQopts([qq, ...WORDS.filter(w => w !== qq).sort(() => 0.5 - Math.random()).slice(0, 2)].sort(() => 0.5 - Math.random())); setPicked(-1) } }, [qi, mode])
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={mode === 'learn' ? btn : btnGhost} style={mode === 'learn' ? { background: VIOLET } : {}} onClick={() => setMode('learn')}>শিখুন</button>
        <button className={mode === 'quiz' ? btn : btnGhost} style={mode === 'quiz' ? { background: VIOLET } : {}} onClick={() => { setMode('quiz'); setQi(0); setScore(0) }}>কুইজ</button>
      </div>
      {mode === 'learn' ? (
        <div className="max-h-80 overflow-auto">{WORDS.map(([w, m], i) => <Row key={i} k={w} v={m} />)}</div>
      ) : (
        <>
          <p className="font-bold text-center text-lg" dir="ltr">{q[0]} — অর্থ কী?</p>
          <div className="space-y-2">{qopts.map((o, i) => (
            <button key={i} className={'w-full rounded-xl py-2.5 px-4 font-bold text-sm border ' + (picked === i ? (o === q ? 'bg-emerald-100 border-emerald-400' : 'bg-red-100 border-red-400') : 'bg-white')} onClick={() => { if (picked >= 0) return; setPicked(i); if (o === q) setScore(score + 1) }}>{o[1]}</button>
          ))}</div>
          {picked >= 0 && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => setQi(qi + 1)}>পরের প্রশ্ন</button>}
          <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)} / {bn(qi + (picked >= 0 ? 1 : 0))}</p>
        </>
      )}
    </div>
  )
}

/* 9 ── বাংলা টাইপিং অনুশীলন ── */
export function BnTyping() {
  const texts = ['আমাদের দেশ বাংলাদেশ সবুজে ভরা সুন্দর একটি দেশ।', 'পড়াশোনা করে মানুষ জ্ঞান অর্জন করে এবং জীবনে সফল হয়।', 'সততা মানুষের সবচেয়ে বড় গুণ, সৎ মানুষকে সবাই ভালোবাসে।']
  const [ti, setTi] = useState(0); const [val, setVal] = useState(''); const [sec, setSec] = useState(0); const [run, setRun] = useState(false)
  const target = texts[ti]
  useEffect(() => { if (!run) return; const t = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(t) }, [run])
  const correct = val.split('').filter((c, i) => c === target[i]).length
  const acc = val.length ? Math.round(correct / val.length * 100) : 100
  const done = val === target
  useEffect(() => { if (done) setRun(false) }, [done])
  return (
    <div className={card}>
      <p className="bg-slate-50 rounded-xl p-3 font-semibold leading-relaxed">{target.split('').map((c, i) => <span key={i} className={i < val.length ? (val[i] === c ? 'text-emerald-600' : 'text-red-500 bg-red-50') : ''}>{c}</span>)}</p>
      <textarea className={ta} rows={3} placeholder="এখানে হুবহু টাইপ করুন..." value={val} onChange={e => { if (!run && e.target.value) setRun(true); setVal(e.target.value) }} />
      <div className="flex justify-between text-sm font-bold"><span>সময়: {bn(sec)} সে.</span><span>নির্ভুলতা: {bn(acc)}%</span><span>{done ? 'সম্পূর্ণ! গতি: ' + bn(Math.round(target.split(/\s+/).length / (sec / 60) || 0)) + ' শব্দ/মিনিট' : ''}</span></div>
      <button className={btnGhost + ' w-full'} onClick={() => { setTi((ti + 1) % texts.length); setVal(''); setSec(0); setRun(false) }}>নতুন বাক্য</button>
    </div>
  )
}

/* 10 ── আরবি টাইপিং অনুশীলন ── */
export function ArabicType() {
  const texts = ['بسم الله الرحمن الرحيم', 'الحمد لله رب العالمين', 'إن الله مع الصابرين', 'طلب العلم فريضة', 'خيركم من تعلم القرآن وعلمه']
  const [ti, setTi] = useState(0); const [val, setVal] = useState('')
  const target = texts[ti]
  const correct = val.split('').filter((c, i) => c === target[i]).length
  const acc = val.length ? Math.round(correct / val.length * 100) : 100
  return (
    <div className={card}>
      <p dir="rtl" className="bg-slate-50 rounded-xl p-3 text-2xl leading-relaxed text-center">{target.split('').map((c, i) => <span key={i} className={i < val.length ? (val[i] === c ? 'text-emerald-600' : 'text-red-500') : ''}>{c}</span>)}</p>
      <textarea dir="rtl" className={ta + ' text-xl'} rows={2} placeholder="هنا اكتب..." value={val} onChange={e => setVal(e.target.value)} />
      <div className="flex justify-between text-sm font-bold"><span>নির্ভুলতা: {bn(acc)}%</span><span>{val === target ? 'সম্পূর্ণ হয়েছে ✓ মাশাআল্লাহ' : ''}</span></div>
      <button className={btnGhost + ' w-full'} onClick={() => { setTi((ti + 1) % texts.length); setVal('') }}>পরের বাক্য</button>
      <p className="text-xs text-gray-400">ফোনের কিবোর্ডে আরবি ভাষা চালু করে অনুশীলন করুন।</p>
    </div>
  )
}

/* 11 ── বাইনারি অনুশীলন ── */
export function BinaryQuiz() {
  const [q, setQ] = useState(() => Math.floor(Math.random() * 15) + 1)
  const [mode, setMode] = useState<'d2b' | 'b2d'>('d2b')
  const [ans, setAns] = useState(''); const [score, setScore] = useState(0); const [total, setTotal] = useState(0); const [fb, setFb] = useState('')
  const correct = mode === 'd2b' ? q.toString(2) : String(q)
  const shown = mode === 'd2b' ? String(q) : q.toString(2)
  const check = () => {
    const ok = ans.trim() === correct
    setFb(ok ? 'সঠিক! ✓' : 'ভুল — সঠিক উত্তর: ' + correct)
    setScore(score + (ok ? 1 : 0)); setTotal(total + 1)
  }
  const next = () => { setQ(Math.floor(Math.random() * 15) + 1); setAns(''); setFb(''); setMode(Math.random() < 0.5 ? 'd2b' : 'b2d') }
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">{mode === 'd2b' ? 'এই সংখ্যাটির বাইনারি লিখুন:' : 'এই বাইনারির দশমিক মান লিখুন:'}</p>
      <p className="text-center text-3xl font-extrabold" style={{ color: VIOLET }} dir="ltr">{shown}</p>
      <input className={inp + ' text-center font-mono'} dir="ltr" value={ans} onChange={e => setAns(e.target.value)} placeholder={mode === 'd2b' ? 'যেমন: 1010' : 'যেমন: 10'} />
      {fb ? <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={next}>পরের প্রশ্ন</button></>
      : <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={check}>যাচাই করুন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}/{bn(total)}</p>
    </div>
  )
}

/* 12 ── বানান অনুশীলন ── */
export function Spelling() {
  const WORDS: [string, string][] = [['necessary', 'প্রয়োজনীয়'], ['beautiful', 'সুন্দর'], ['environment', 'পরিবেশ'], ['government', 'সরকার'], ['knowledge', 'জ্ঞান'], ['occasion', 'উপলক্ষ'], ['separate', 'আলাদা'], ['tomorrow', 'আগামীকাল'], ['beginning', 'শুরু'], ['conscience', 'বিবেক']]
  const [qi, setQi] = useState(0); const [ans, setAns] = useState(''); const [score, setScore] = useState(0); const [fb, setFb] = useState('')
  const [word, meaning] = WORDS[qi % WORDS.length]
  const check = () => { const ok = ans.trim().toLowerCase() === word; setFb(ok ? 'সঠিক বানান! ✓' : 'ভুল — সঠিক: ' + word); if (ok) setScore(score + 1) }
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">এই অর্থের ইংরেজি শব্দটির বানান লিখুন:</p>
      <p className="text-center text-2xl font-extrabold" style={{ color: VIOLET }}>{meaning}</p>
      <input className={inp + ' text-center'} dir="ltr" value={ans} onChange={e => setAns(e.target.value)} placeholder="Type the spelling" />
      {fb ? <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQi(qi + 1); setAns(''); setFb('') }}>পরের শব্দ</button></>
      : <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={check}>যাচাই করুন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}</p>
    </div>
  )
}

/* 13 ── সাধারণ জ্ঞান কুইজ ── */
export function GkQuiz() {
  const QS: [string, string[], number][] = [
    ['বাংলাদেশের জাতীয় ফল কোনটি?', ['আম', 'কাঁঠাল', 'লিচু'], 1],
    ['বাংলাদেশের মুদ্রার নাম?', ['রুপি', 'টাকা', 'দিনার'], 1],
    ['জাতীয় সংগীতের রচয়িতা কে?', ['নজরুল ইসলাম', 'জসীমউদ্দীন', 'রবীন্দ্রনাথ ঠাকুর'], 2],
    ['বাংলাদেশের দীর্ঘতম নদী কোনটি?', ['পদ্মা', 'মেঘনা', 'যমুনা'], 1],
    ['বিশ্বের দীর্ঘতম সমুদ্র সৈকত কোনটি?', ['কক্সবাজার', 'কুয়াকাটা', 'পতেঙ্গা'], 0],
    ['বাংলাদেশের জাতীয় মাছ?', ['রুই', 'ইলিশ', 'কাতলা'], 1],
    ['সুন্দরবন কোন প্রাণীর জন্য বিখ্যাত?', ['হাতি', 'রয়েল বেঙ্গল টাইগার', 'হরিণ'], 1],
    ['বাংলাদেশ কত সালে স্বাধীন হয়?', ['১৯৪৭', '১৯৫২', '১৯৭১'], 2],
    ['পৃথিবীর সবচেয়ে বড় মহাদেশ?', ['আফ্রিকা', 'এশিয়া', 'ইউরোপ'], 1],
    ['মানবদেহে হাড়ের সংখ্যা (প্রাপ্তবয়স্ক)?', ['২০৬', '২২৬', '৩০৬'], 0],
    ['বাংলা নববর্ষ কোন তারিখে?', ['১ জানুয়ারি', '১৪ এপ্রিল', '২১ ফেব্রুয়ারি'], 1],
    ['কম্পিউটারের জনক কাকে বলা হয়?', ['বিল গেটস', 'চার্লস ব্যাবেজ', 'নিউটন'], 1],
  ]
  const [qi, setQi] = useState(0); const [score, setScore] = useState(0); const [picked, setPicked] = useState(-1)
  const [q, opts, right] = QS[qi % QS.length]
  return (
    <div className={card}>
      <p className="font-bold text-center">{q}</p>
      <div className="space-y-2">{opts.map((o, i) => (
        <button key={i} className={'w-full rounded-xl py-2.5 px-4 font-bold text-sm border ' + (picked === i ? (i === right ? 'bg-emerald-100 border-emerald-400' : 'bg-red-100 border-red-400') : picked >= 0 && i === right ? 'bg-emerald-50 border-emerald-300' : 'bg-white')} onClick={() => { if (picked >= 0) return; setPicked(i); if (i === right) setScore(score + 1) }}>{o}</button>
      ))}</div>
      {picked >= 0 && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQi(qi + 1); setPicked(-1) }}>পরের প্রশ্ন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)} · প্রশ্ন: {bn(qi + 1)}</p>
    </div>
  )
}

/* 14 ── দেশ-রাজধানী কুইজ ── */
export function CapQuiz() {
  const DATA: [string, string][] = [
    ['বাংলাদেশ', 'ঢাকা'], ['ভারত', 'নয়াদিল্লি'], ['পাকিস্তান', 'ইসলামাবাদ'], ['সৌদি আরব', 'রিয়াদ'], ['মালয়েশিয়া', 'কুয়ালালামপুর'],
    ['জাপান', 'টোকিও'], ['চীন', 'বেইজিং'], ['তুরস্ক', 'আঙ্কারা'], ['মিসর', 'কায়রো'], ['ইংল্যান্ড', 'লন্ডন'],
    ['আমেরিকা', 'ওয়াশিংটন ডিসি'], ['অস্ট্রেলিয়া', 'ক্যানবেরা'], ['কানাডা', 'অটোয়া'], ['ইন্দোনেশিয়া', 'জাকার্তা'], ['ইরান', 'তেহরান'],
  ]
  const [qi, setQi] = useState(0); const [score, setScore] = useState(0); const [picked, setPicked] = useState(-1); const [opts, setOpts] = useState<string[]>([])
  const cur = DATA[qi % DATA.length]
  useEffect(() => { setOpts([cur[1], ...DATA.filter(d => d !== cur).sort(() => 0.5 - Math.random()).slice(0, 2).map(d => d[1])].sort(() => 0.5 - Math.random())); setPicked(-1) }, [qi])
  return (
    <div className={card}>
      <p className="font-bold text-center">{cur[0]}-এর রাজধানী কোনটি?</p>
      <div className="space-y-2">{opts.map((o, i) => (
        <button key={i} className={'w-full rounded-xl py-2.5 px-4 font-bold text-sm border ' + (picked === i ? (o === cur[1] ? 'bg-emerald-100 border-emerald-400' : 'bg-red-100 border-red-400') : 'bg-white')} onClick={() => { if (picked >= 0) return; setPicked(i); if (o === cur[1]) setScore(score + 1) }}>{o}</button>
      ))}</div>
      {picked >= 0 && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => setQi(qi + 1)}>পরের প্রশ্ন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}</p>
    </div>
  )
}

/* 15 ── গণিত সূত্রের তালিকা ── */
export function Formulas() {
  const groups: { t: string; items: string[] }[] = [
    { t: 'বীজগণিত', items: ['(a+b)² = a² + 2ab + b²', '(a−b)² = a² − 2ab + b²', 'a² − b² = (a+b)(a−b)', '(a+b)³ = a³ + 3a²b + 3ab² + b³', 'a³ + b³ = (a+b)(a² − ab + b²)', 'a³ − b³ = (a−b)(a² + ab + b²)', '(a+b+c)² = a² + b² + c² + 2ab + 2bc + 2ca'] },
    { t: 'জ্যামিতি', items: ['ত্রিভুজের ক্ষেত্রফল = ½ × ভূমি × উচ্চতা', 'বৃত্তের ক্ষেত্রফল = πr²', 'বৃত্তের পরিধি = 2πr', 'আয়তক্ষেত্রের ক্ষেত্রফল = দৈর্ঘ্য × প্রস্থ', 'ঘনকের আয়তন = বাহু³', 'সিলিন্ডারের আয়তন = πr²h', 'পিথাগোরাস: অতিভুজ² = লম্ব² + ভূমি²'] },
    { t: 'ত্রিকোণমিতি', items: ['sin²θ + cos²θ = 1', 'tanθ = sinθ / cosθ', 'sin 30° = ½, cos 30° = √3/2', 'sin 45° = 1/√2, cos 45° = 1/√2', 'sin 60° = √3/2, cos 60° = ½', '1 + tan²θ = sec²θ'] },
    { t: 'ধারা', items: ['সমান্তর ধারার n-তম পদ = a + (n−1)d', 'সমান্তর ধারার যোগফল = n/2 × (2a + (n−1)d)', 'গুণোত্তর ধারার n-তম পদ = arⁿ⁻¹', '1 থেকে n পর্যন্ত যোগফল = n(n+1)/2'] },
  ]
  const [open, setOpen] = useState(0)
  return (
    <div className={card}>
      {groups.map((g, i) => (
        <div key={i} className="border border-slate-100 rounded-xl overflow-hidden">
          <button className="w-full text-left px-3 py-2.5 font-bold text-sm bg-slate-50" onClick={() => setOpen(open === i ? -1 : i)}>{g.t}</button>
          {open === i && <div className="px-3 py-2 space-y-1.5">{g.items.map((s, j) => <p key={j} className="text-sm font-semibold text-gray-700" dir="ltr">{s}</p>)}</div>}
        </div>
      ))}
    </div>
  )
}

/* 16 ── বই পড়ার অগ্রগতি ── */
export function BookLog() {
  type B = { id: string; name: string; total: number; cur: number }
  const [list, setList] = useLS<B[]>('mt6-books', [])
  const [name, setName] = useState(''); const [total, setTotal] = useState('')
  const add = () => { if (!name.trim() || !(Number(total) > 0)) return; setList([...list, { id: uid(), name: name.trim(), total: Number(total), cur: 0 }]); setName(''); setTotal('') }
  const setCur = (id: string, v: number) => setList(list.map(b => b.id === id ? { ...b, cur: Math.max(0, Math.min(b.total, v)) } : b))
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="বইয়ের নাম" value={name} onChange={e => setName(e.target.value)} /><input className={inp} type="number" placeholder="মোট পৃষ্ঠা" value={total} onChange={e => setTotal(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.map(b => (
        <div key={b.id} className="border-b border-slate-50 py-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-sm">{b.name} {b.cur >= b.total && <span className="text-emerald-600">· শেষ ✓</span>}</span>
            <span className="flex items-center gap-2">
              <button className={btnGhost + ' !py-0.5 !px-2.5'} onClick={() => setCur(b.id, b.cur - 10)}>−১০</button>
              <b className="text-sm">{bn(b.cur)}/{bn(b.total)}</b>
              <button className={btnGhost + ' !py-0.5 !px-2.5'} onClick={() => setCur(b.id, b.cur + 10)}>+১০</button>
              <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== b.id))}>✕</button>
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden mt-1.5"><div className="h-full rounded-full transition-all" style={{ width: (b.cur / b.total * 100) + '%', background: VIOLET }} /></div>
          <p className="text-xs text-gray-400 pt-1">{bn(Math.round(b.cur / b.total * 100))}% পড়া হয়েছে · বাকি {bn(b.total - b.cur)} পৃষ্ঠা</p>
        </div>
      ))}
      {!list.length && <p className="text-sm text-gray-400">যে বই পড়ছেন তার অগ্রগতি এখানে রাখুন।</p>}
    </div>
  )
}

/* ════════ দৈনন্দিন ════════ */

/* 17 ── তাপ অনুভূতি (হিট ইনডেক্স) ── */
export function TempFeel() {
  const [t, setT] = useState('35'); const [h, setH] = useState('70')
  const T = Number(t), H = Number(h)
  const F = T * 9 / 5 + 32
  let hi = -8.78469475556 + 1.61139411 * T + 2.33854883889 * H - 0.14611605 * T * H - 0.012308094 * T * T - 0.0164248277778 * H * H + 0.002211732 * T * T * H + 0.00072546 * T * H * H - 0.000003582 * T * T * H * H
  if (F < 80) hi = T
  const cat = hi < 27 ? 'আরামদায়ক' : hi < 32 ? 'সতর্কতা — গরম লাগবে' : hi < 40 ? 'বেশি সতর্কতা — হিট ক্লান্তির ঝুঁকি' : hi < 51 ? 'বিপজ্জনক — হিট স্ট্রোকের ঝুঁকি' : 'অত্যন্ত বিপজ্জনক'
  void F
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="তাপমাত্রা (°C)" v={t} set={setT} /><Num label="আর্দ্রতা (%)" v={h} set={setH} /></div>
      <Result><Big>অনুভূত তাপমাত্রা: {num2(hi)}°C</Big>
        <p className="text-sm font-bold text-gray-600">{cat}</p>
        <p className="text-xs text-gray-400 pt-1">আর্দ্রতা বেশি হলে ঘাম শুকায় না, তাই আসল তাপমাত্রার চেয়ে বেশি গরম লাগে। বেশি পানি পান করুন, দুপুরে রোদ এড়িয়ে চলুন।</p></Result>
    </div>
  )
}

/* 18 ── UV সূচক গাইড ── */
export function UvGuide() {
  const [uv, setUv] = useState('8')
  const U = Number(uv)
  const info = U < 3 ? { c: 'কম', a: 'সুরক্ষা সাধারণত দরকার নেই।', b: '—' }
    : U < 6 ? { c: 'মাঝারি', a: 'ছায়া খুঁজুন, সানস্ক্রিন ও টুপি ব্যবহার করুন।', b: 'প্রায় ৩০–৪৫ মিনিট' }
    : U < 8 ? { c: 'বেশি', a: 'দুপুরের রোদ এড়িয়ে চলুন, সানস্ক্রিন অবশ্যই লাগান।', b: 'প্রায় ২৫–৩০ মিনিট' }
    : U < 11 ? { c: 'অনেক বেশি', a: 'বাইরে কম থাকুন, পূর্ণ সুরক্ষা নিন।', b: 'প্রায় ১৫–২৫ মিনিট' }
    : { c: 'চরম', a: 'রোদে বের হওয়া এড়িয়ে চলুন।', b: '১৫ মিনিটেরও কম' }
  return (
    <div className={card}>
      <div><label className={lbl}>UV সূচক: {bn(U)}</label><input type="range" min={0} max={15} value={uv} onChange={e => setUv(e.target.value)} className="w-full accent-violet-600" /></div>
      <Result><Big>মাত্রা: {info.c}</Big>
        <Row k="সুরক্ষা ছাড়া রোদে পোড়ার সময়" v={info.b} />
        <p className="text-sm text-gray-600 pt-1">{info.a}</p>
        <p className="text-xs text-gray-400">আবহাওয়া অ্যাপে UV সূচক দেখা যায়। বাংলাদেশে গ্রীষ্মে দুপুরে UV প্রায়ই ১০+ থাকে।</p></Result>
    </div>
  )
}

/* 19 ── বাতাসের দিক ── */
export function WindDir() {
  const [deg, setDeg] = useState('90')
  const dirs = ['উত্তর', 'উত্তর-পূর্ব', 'পূর্ব', 'দক্ষিণ-পূর্ব', 'দক্ষিণ', 'দক্ষিণ-পশ্চিম', 'পশ্চিম', 'উত্তর-পশ্চিম']
  const en = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West']
  const D = ((Number(deg) % 360) + 360) % 360
  const idx = Math.floor((D + 22.5) / 45) % 8
  const from = dirs[idx]
  const to = dirs[(idx + 4) % 8]
  return (
    <div className={card}>
      <div><label className={lbl}>বাতাসের দিক (ডিগ্রি): {bn(D)}°</label><input type="range" min={0} max={359} value={deg} onChange={e => setDeg(e.target.value)} className="w-full accent-violet-600" /></div>
      <Result><Big>{from} দিক থেকে বইছে</Big>
        <Row k="ইংরেজিতে" v={en[idx]} /><Row k="যাচ্ছে" v={to + ' দিকে'} />
        <p className="text-xs text-gray-400 pt-1">আবহাওয়ার খবরে বাতাসের দিক বলতে বোঝায় বাতাস যেদিক থেকে আসছে। ০°=উত্তর, ৯০°=পূর্ব, ১৮০°=দক্ষিণ, ২৭০°=পশ্চিম।</p></Result>
    </div>
  )
}

/* 20 ── ঋতুর তথ্য ── */
export function SeasonInfo() {
  const [date, setDate] = useState(todayStr())
  const d = date ? new Date(date + 'T00:00') : new Date()
  const m = d.getMonth() + 1
  const bnSeasons = [
    { n: 'গ্রীষ্ম', months: [3, 4, 5], info: 'প্রচণ্ড গরম, কালবৈশাখী ঝড়ের সময়। আম-কাঁঠালের মৌসুম।' },
    { n: 'বর্ষা', months: [6, 7, 8], info: 'ভারী বৃষ্টি, নদীতে পানি বাড়ে। ইলিশের মৌসুম।' },
    { n: 'শরৎ', months: [9, 10], info: 'কাশফুল, পরিষ্কার আকাশ, হালকা শীতের আমেজ শুরু।' },
    { n: 'হেমন্ত', months: [11, 12], info: 'ধান কাটার মৌসুম, নবান্ন উৎসব।' },
    { n: 'শীত', months: [1, 2], info: 'কুয়াশা, পিঠা-পুলি ও খেজুরের রসের সময়।' },
  ]
  const banglaMonths: [number, number, string][] = [[11, 12, 'বৈশাখ-জ্যৈষ্ঠ: গ্রীষ্ম'], [1, 2, 'আষাঢ়-শ্রাবণ: বর্ষা'], [3, 4, 'ভাদ্র-আশ্বিন: শরৎ'], [5, 6, 'কার্তিক-অগ্রহায়ণ: হেমন্ত'], [7, 8, 'পৌষ-মাঘ: শীত'], [9, 10, 'ফাল্গুন-চৈত্র: বসন্ত']]
  const bIdx = (m + 8) % 12
  const bSeason = banglaMonths[Math.floor(bIdx / 2)]
  const cur = bnSeasons.find(s => s.months.includes(m))
  return (
    <div className={card}>
      <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <Result><Big>এখন {cur?.n} ঋতু</Big>
        <Row k="বাংলা ষড়ঋতু অনুযায়ী (আনুমানিক)" v={bSeason[2]} />
        <p className="text-sm text-gray-600 pt-1">{cur?.info}</p></Result>
    </div>
  )
}

/* 21 ── ফসলের ক্যালেন্ডার ── */
export function CropCal() {
  const crops = [
    { n: 'বোরো ধান', sow: 'নভেম্বর–ডিসেম্বর (চারা)', har: 'এপ্রিল–মে', note: 'সেচনির্ভর প্রধান ফসল' },
    { n: 'আমন ধান', sow: 'জুন–জুলাই', har: 'নভেম্বর–ডিসেম্বর', note: 'বৃষ্টিনির্ভর' },
    { n: 'আউশ ধান', sow: 'মার্চ–এপ্রিল', har: 'জুলাই–আগস্ট', note: 'স্বল্পমেয়াদি' },
    { n: 'গম', sow: 'নভেম্বর', har: 'মার্চ–এপ্রিল', note: 'শীতকালীন ফসল' },
    { n: 'পাট', sow: 'মার্চ–এপ্রিল', har: 'জুলাই–সেপ্টেম্বর', note: 'পানিতে পচাতে হয়' },
    { n: 'আলু', sow: 'অক্টোবর–নভেম্বর', har: 'জানুয়ারি–ফেব্রুয়ারি', note: 'হিমাগারে সংরক্ষণ' },
    { n: 'সরিষা', sow: 'অক্টোবর–নভেম্বর', har: 'জানুয়ারি–ফেব্রুয়ারি', note: 'কম সেচে হয়' },
    { n: 'মসুর ডাল', sow: 'অক্টোবর–নভেম্বর', har: 'ফেব্রুয়ারি–মার্চ', note: 'শুষ্ক মৌসুমের ফসল' },
    { n: 'ভুট্টা', sow: 'অক্টোবর–নভেম্বর / ফেব্রুয়ারি', har: 'ফেব্রুয়ারি–মার্চ / মে–জুন', note: 'দুই মৌসুমে চাষ হয়' },
    { n: 'পেঁয়াজ', sow: 'ডিসেম্বর–জানুয়ারি', har: 'মার্চ–এপ্রিল', note: 'শীতকালীন' },
    { n: 'মরিচ', sow: 'সারা বছর (মূলত অক্টোবর)', har: 'রোপণের ৬০–৯০ দিন পর', note: '' },
    { n: 'শীতকালীন সবজি', sow: 'সেপ্টেম্বর–নভেম্বর', har: 'নভেম্বর–ফেব্রুয়ারি', note: 'ফুলকপি, বাঁধাকপি, টমেটো' },
  ]
  const [sel, setSel] = useState(crops[0])
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-2">{crops.map(c => <button key={c.n} className={sel.n === c.n ? btn : btnGhost} style={sel.n === c.n ? { background: VIOLET } : {}} onClick={() => setSel(c)}>{c.n}</button>)}</div>
      <Result><Big>{sel.n}</Big>
        <Row k="বপন/রোপণ" v={sel.sow} bold /><Row k="ফসল তোলা" v={sel.har} />
        {sel.note && <p className="text-sm text-gray-500 pt-1">{sel.note}</p>}</Result>
      <p className="text-xs text-gray-400">সাধারণ ধারণা — এলাকা ও জাতভেদে সময় বদলায়। কৃষি অফিসের পরামর্শ নিন।</p>
    </div>
  )
}

/* 22 ── মাছ ধরার ভালো সময় ── */
export function FishGuide() {
  const [date, setDate] = useState(todayStr())
  const d = date ? new Date(date + 'T00:00') : new Date()
  const synodic = 29.530588853
  const known = Date.UTC(2000, 0, 6, 18, 14) / 86400000
  const age = ((d.getTime() / 86400000 - known) % synodic + synodic) % synodic
  const illum = Math.round((1 - Math.cos(2 * Math.PI * age / synodic)) / 2 * 100)
  const phase = age < 1.8 ? 'অমাবস্যা' : age < 7.4 ? 'ক্রিসেন্ট' : age < 14.8 ? 'পূর্ণিমার দিকে' : age < 16.6 ? 'পূর্ণিমা' : age < 22.1 ? 'কৃষ্ণপক্ষ' : age < 27.9 ? 'শেষের দিকে' : 'অমাবস্যার দিকে'
  const score = illum > 85 || illum < 15 ? 'খুব ভালো সময়' : illum > 60 ? 'ভালো সময়' : 'মোটামুটি সময়'
  return (
    <div className={card}>
      <div><label className={lbl}>তারিখ</label><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <Result><Big>{score}</Big>
        <Row k="চাঁদের বয়স" v={num2(age) + ' দিন (' + phase + ')'} /><Row k="চাঁদের আলো" v={bn(illum) + '%'} />
        <p className="text-sm text-gray-600 pt-1">ভোর (সূর্যোদয়ের আগে-পরে ১ ঘণ্টা) ও সন্ধ্যা মাছ ধরার সেরা সময়। পূর্ণিমা ও অমাবস্যার আশপাশে জোয়ারের টান বেশি থাকায় মাছ বেশি সক্রিয় থাকে বলে অভিজ্ঞ জেলেরা বলেন।</p></Result>
    </div>
  )
}

/* 23 ── ভ্রমণের প্যাকিং তালিকা ── */
export function TravelPack() {
  const base = ['জাতীয় পরিচয়পত্র/পাসপোর্ট', 'মোবাইল চার্জার ও পাওয়ার ব্যাংক', 'টুথব্রাশ ও টুথপেস্ট', 'পর্যাপ্ত পোশাক', 'তোয়ালে', 'ওষুধপত্র', 'পানির বোতল', 'নগদ টাকা ও কার্ড', 'ছাতা/রেইনকোট', 'সানগ্লাস ও সানস্ক্রিন']
  const extras: Record<string, string[]> = {
    sea: ['সাঁতারের পোশাক', 'ওয়াটারপ্রুফ ব্যাগ', 'স্যান্ডেল'],
    hill: ['গরম কাপড়', 'মজবুত জুতা', 'মশার ওষুধ'],
    work: ['ল্যাপটপ ও চার্জার', 'নোটবুক', 'আনুষ্ঠানিক পোশাক'],
    hajj: ['ইহরামের কাপড়', 'অভিজ্ঞ গাইডবই', 'প্রয়োজনীয় ওষুধের প্রেসক্রিপশন'],
  }
  const [kind, setKind] = useState('sea')
  const [checked, setChecked] = useLS<Record<string, boolean>>('mt6-pack', {})
  const items = [...base, ...(extras[kind] || [])]
  const doneCount = items.filter(i => checked[kind + ':' + i]).length
  return (
    <div className={card}>
      <div className="flex gap-2 flex-wrap">
        {[['sea', 'সমুদ্র'], ['hill', 'পাহাড়'], ['work', 'কাজে'], ['hajj', 'হজ্জ/উমরা']].map(([k, l]) => <button key={k} className={kind === k ? btn : btnGhost} style={kind === k ? { background: VIOLET } : {}} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      {items.map(i => (
        <label key={i} className="flex items-center gap-2.5 border-b border-slate-50 py-2 cursor-pointer">
          <input type="checkbox" checked={!!checked[kind + ':' + i]} onChange={e => setChecked({ ...checked, [kind + ':' + i]: e.target.checked })} className="w-5 h-5 accent-violet-600" />
          <span className={'text-sm font-semibold ' + (checked[kind + ':' + i] ? 'line-through text-gray-400' : '')}>{i}</span>
        </label>
      ))}
      <Result><Big>গোছানো হয়েছে: {bn(doneCount)}/{bn(items.length)}</Big></Result>
    </div>
  )
}

/* 24 ── সাপ্তাহিক খাবারের মেনু ── */
export function MenuGen() {
  const days = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার']
  const [menu, setMenu] = useLS<Record<string, string>>('mt6-menu', {})
  const suggestions = ['ভাত, ডাল, মাছ ভাজি, শাক', 'ভাত, মুরগির ঝোল, সবজি', 'খিচুড়ি, ডিম ভাজি, আচার', 'ভাত, গরুর মাংস, সালাদ', 'পোলাও, রোস্ট, দই', 'ভাত, ইলিশ, বেগুন ভাজি', 'বিরিয়ানি, কাবাব, বোরহানি']
  return (
    <div className={card}>
      {days.map((d, i) => (
        <div key={d} className="flex gap-2 items-center">
          <span className="w-24 text-sm font-bold shrink-0">{d}</span>
          <input className={inp} placeholder={suggestions[i]} value={menu[d] || ''} onChange={e => setMenu({ ...menu, [d]: e.target.value })} />
        </div>
      ))}
      <button className={btnGhost + ' w-full'} onClick={() => { const m: Record<string, string> = {}; days.forEach((d, i) => m[d] = suggestions[(i + Math.floor(Math.random() * 7)) % 7]); setMenu(m) }}>পরামর্শ দিয়ে ভরুন</button>
      <button className={btnGhost + ' w-full'} onClick={() => copy(days.map(d => d + ': ' + (menu[d] || '—')).join('\n'))}>মেনু কপি করুন</button>
    </div>
  )
}

/* 25 ── দৈনিক রুটিন তৈরি ── */
export function RoutineDay() {
  const [wake, setWake] = useState('05:00'); const [workStart, setWorkStart] = useState('09:00'); const [workEnd, setWorkEnd] = useState('17:00'); const [sleep, setSleep] = useState('23:00')
  const addH = (t: string, h: number) => { const [hh, mm] = t.split(':').map(Number); const d = new Date(0); d.setHours(hh + h, mm); return d.toTimeString().slice(0, 5) }
  const fmt = (t: string) => new Date('2000-01-01T' + t).toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' })
  const rows: [string, string][] = [
    [wake, 'ঘুম থেকে ওঠা ও ফজরের নামাজ'],
    [addH(wake, 1), 'হালকা ব্যায়াম ও নাশতা'],
    [addH(wake, 2), 'পড়াশোনা/গুরুত্বপূর্ণ কাজ'],
    [workStart, 'কাজ/ক্লাস শুরু'],
    [workEnd, 'কাজ/ক্লাস শেষ, বিশ্রাম'],
    [addH(workEnd, 1), 'পরিবারের সময় ও হাঁটা'],
    [addH(sleep, -1), 'রাতের খাবার ও পরদিনের প্রস্তুতি'],
    [sleep, 'ঘুম (মোবাইল দূরে রাখুন)'],
  ]
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>ঘুম থেকে ওঠা</label><input className={inp} type="time" value={wake} onChange={e => setWake(e.target.value)} /></div>
        <div><label className={lbl}>কাজ/ক্লাস শুরু</label><input className={inp} type="time" value={workStart} onChange={e => setWorkStart(e.target.value)} /></div>
        <div><label className={lbl}>কাজ/ক্লাস শেষ</label><input className={inp} type="time" value={workEnd} onChange={e => setWorkEnd(e.target.value)} /></div>
        <div><label className={lbl}>ঘুমানো</label><input className={inp} type="time" value={sleep} onChange={e => setSleep(e.target.value)} /></div>
      </div>
      <Result>{rows.map(([t, act], i) => <Row key={i} k={fmt(t)} v={act} />)}
        <button className={btnGhost + ' w-full mt-2'} onClick={() => copy(rows.map(([t, a]) => fmt(t) + ' — ' + a).join('\n'))}>রুটিন কপি করুন</button></Result>
    </div>
  )
}

/* 26 ── অতিথি আপ্যায়নের হিসাব ── */
export function GuestFood() {
  const [guests, setGuests] = useState('20'); const [menu, setMenu] = useState<'rice' | 'biriyani'>('biriyani')
  const G = Number(guests) || 0
  const riceKg = menu === 'biriyani' ? G * 0.12 : G * 0.15
  const meatKg = menu === 'biriyani' ? G * 0.18 : G * 0.15
  return (
    <div className={card}>
      <Num label="অতিথি সংখ্যা" v={guests} set={setGuests} />
      <div className="flex gap-2">
        <button className={menu === 'biriyani' ? btn : btnGhost} style={menu === 'biriyani' ? { background: VIOLET } : {}} onClick={() => setMenu('biriyani')}>বিরিয়ানি</button>
        <button className={menu === 'rice' ? btn : btnGhost} style={menu === 'rice' ? { background: VIOLET } : {}} onClick={() => setMenu('rice')}>ভাত-তরকারি</button>
      </div>
      {G > 0 && <Result><Big>{bn(G)} জনের জন্য আনুমানিক:</Big>
        <Row k="চাল" v={num2(riceKg) + ' কেজি'} bold />
        <Row k="মাংস" v={num2(meatKg) + ' কেজি'} />
        <Row k="তেল" v={num2(G * 0.03) + ' লিটার'} />
        <Row k="পেঁয়াজ" v={num2(G * 0.06) + ' কেজি'} />
        <Row k="পানি (পানীয়)" v={num2(G * 0.5) + ' লিটার'} />
        <p className="text-xs text-gray-400 pt-1">অভিজ্ঞ বাবুর্চিদের প্রচলিত হিসাব অনুযায়ী আনুমানিক — খাবারের ধরন অনুযায়ী বদলাতে পারে। ৫–১০% বাড়তি রাখা ভালো।</p></Result>}
    </div>
  )
}

/* 27 ── খাবারের মেয়াদ খাতা ── */
export function ExpiryLog() {
  type E = { id: string; name: string; expiry: string }
  const [list, setList] = useLS<E[]>('mt6-expiry', [])
  const [name, setName] = useState(''); const [date, setDate] = useState('')
  const add = () => { if (!name.trim() || !date) return; setList([...list, { id: uid(), name: name.trim(), expiry: date }].sort((a, b) => a.expiry < b.expiry ? -1 : 1)); setName(''); setDate('') }
  const daysLeft = (e: string) => Math.round((new Date(e + 'T00:00').getTime() - new Date(todayStr() + 'T00:00').getTime()) / 86400000)
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="খাবার/ওষুধের নাম" value={name} onChange={e => setName(e.target.value)} /><input className={inp} type="date" value={date} onChange={e => setDate(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.map(e => { const d = daysLeft(e.expiry); return (
        <div key={e.id} className="flex justify-between items-center border-b border-slate-50 py-2">
          <span className="font-bold text-sm">{e.name}</span>
          <span className={'text-sm font-extrabold ' + (d < 0 ? 'text-red-500' : d <= 7 ? 'text-amber-500' : 'text-emerald-600')}>{d < 0 ? 'মেয়াদ শেষ (' + bn(-d) + ' দিন আগে)' : d === 0 ? 'আজই শেষ দিন' : 'আর ' + bn(d) + ' দিন'}</span>
          <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button>
        </div>) })}
      {!list.length && <p className="text-sm text-gray-400">দুধ, ওষুধ, শুকনো খাবার — মেয়াদ লিখে রাখলে নষ্ট হওয়ার আগেই ব্যবহার করা যায়।</p>}
    </div>
  )
}

/* 28 ── গাছের যত্নের খাতা ── */
export function PlantLog() {
  type P = { id: string; name: string; interval: number; last: string }
  const [list, setList] = useLS<P[]>('mt6-plants', [])
  const [name, setName] = useState(''); const [interval, setInterval] = useState('3')
  const add = () => { if (!name.trim()) return; setList([...list, { id: uid(), name: name.trim(), interval: Math.max(1, Number(interval) || 3), last: todayStr() }]); setName('') }
  const daysSince = (d: string) => Math.round((new Date(todayStr() + 'T00:00').getTime() - new Date(d + 'T00:00').getTime()) / 86400000)
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} placeholder="গাছের নাম" value={name} onChange={e => setName(e.target.value)} /><input className={inp} type="number" placeholder="কতদিন পর পানি" value={interval} onChange={e => setInterval(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      {list.map(p => { const ds = daysSince(p.last); const due = ds >= p.interval; return (
        <div key={p.id} className="flex justify-between items-center border-b border-slate-50 py-2">
          <div><p className="font-bold text-sm">{p.name}</p><p className="text-xs text-gray-400">শেষ পানি: {bn(ds)} দিন আগে · প্রতি {bn(p.interval)} দিনে</p></div>
          <button className={due ? btn : btnGhost} style={due ? { background: VIOLET } : {}} onClick={() => setList(list.map(x => x.id === p.id ? { ...x, last: todayStr() } : x))}>{due ? 'পানি দিন!' : 'পানি দিলাম'}</button>
          <button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== p.id))}>✕</button>
        </div>) })}
    </div>
  )
}

/* 29 ── গাড়ির কাগজের মেয়াদ ── */
export function VehicleLog() {
  type E = { id: string; name: string; expiry: string }
  const defaults: E[] = [
    { id: 'd1', name: 'ড্রাইভিং লাইসেন্স', expiry: '' }, { id: 'd2', name: 'ফিটনেস সার্টিফিকেট', expiry: '' },
    { id: 'd3', name: 'ট্যাক্স টোকেন', expiry: '' }, { id: 'd4', name: 'রুট পারমিট', expiry: '' }, { id: 'd5', name: 'বীমা', expiry: '' },
  ]
  const [list, setList] = useLS<E[]>('mt6-vehicle', defaults)
  const daysLeft = (e: string) => e ? Math.round((new Date(e + 'T00:00').getTime() - new Date(todayStr() + 'T00:00').getTime()) / 86400000) : null
  return (
    <div className={card}>
      {list.map(e => { const d = daysLeft(e.expiry); return (
        <div key={e.id} className="flex gap-2 items-center border-b border-slate-50 py-2">
          <span className="w-36 text-sm font-bold shrink-0">{e.name}</span>
          <input className={inp} type="date" value={e.expiry} onChange={ev => setList(list.map(x => x.id === e.id ? { ...x, expiry: ev.target.value } : x))} />
          <span className={'text-xs font-extrabold w-20 text-right ' + (d === null ? 'text-gray-300' : d < 0 ? 'text-red-500' : d <= 30 ? 'text-amber-500' : 'text-emerald-600')}>{d === null ? '—' : d < 0 ? 'মেয়াদ শেষ' : bn(d) + ' দিন বাকি'}</span>
        </div>) })}
      <p className="text-xs text-gray-400">মেয়াদ শেষ হওয়ার আগেই নবায়ন করুন — জরিমানা এড়ানো যাবে।</p>
    </div>
  )
}

/* ════════ খেলা ও মজা ════════ */

/* 30 ── সুডোকু ৬×৬ ── */
export function Sudoku6() {
  const solved = () => {
    // প্যাটার্ন গ্রিড বানিয়ে ব্যান্ডের ভেতরে সারি, স্ট্যাকের ভেতরে কলাম ও সংখ্যা অদলবদল — বাক্স ঠিক থাকে
    const pat = [0, 1, 2, 3, 4, 5].map(r => [0, 1, 2, 3, 4, 5].map(c => (Math.floor(r / 2) + (r % 2) * 3 + c) % 6 + 1))
    const shuffle = (a: number[]) => [...a].sort(() => 0.5 - Math.random())
    const numMap = shuffle([1, 2, 3, 4, 5, 6])
    const rowOrder: number[] = []
    shuffle([0, 1, 2]).forEach(b => shuffle([0, 1]).forEach(x => rowOrder.push(b * 2 + x)))
    const colOrder: number[] = []
    shuffle([0, 1]).forEach(s => shuffle([0, 1, 2]).forEach(x => colOrder.push(s * 3 + x)))
    return rowOrder.map(r => colOrder.map(c => numMap[pat[r][c] - 1]))
  }
  const newGame = () => {
    const sol = solved()
    const puzzle = sol.map(row => [...row])
    let removed = 0
    while (removed < 18) { const r = Math.floor(Math.random() * 6), c = Math.floor(Math.random() * 6); if (puzzle[r][c] !== 0) { puzzle[r][c] = 0; removed++ } }
    return { sol, puzzle }
  }
  const [game, setGame] = useState(newGame)
  const [board, setBoard] = useState(game.puzzle.map(r => [...r]))
  const [sel, setSel] = useState<[number, number]>([0, 0])
  const start = (g = newGame()) => { setGame(g); setBoard(g.puzzle.map(r => [...r])) }
  const done = board.every((row, r) => row.every((v, c) => v === game.sol[r][c]))
  return (
    <div className={card}>
      <div className="grid grid-cols-6 gap-1 max-w-[300px] mx-auto">
        {board.map((row, r) => row.map((v, c) => {
          const given = game.puzzle[r][c] !== 0
          const wrong = v !== 0 && v !== game.sol[r][c]
          return <button key={r + '-' + c} onClick={() => setSel([r, c])}
            className={'aspect-square rounded-lg font-extrabold text-lg border ' + (sel[0] === r && sel[1] === c ? 'border-violet-500 bg-violet-50' : 'border-slate-200') + (given ? ' bg-slate-100 text-slate-800' : wrong ? ' text-red-500' : ' text-violet-700')}>
            {v || ''}</button>
        }))}
      </div>
      <div className="flex gap-1.5 justify-center">
        {[1, 2, 3, 4, 5, 6].map(n => <button key={n} className={btnGhost + ' !px-3.5'} onClick={() => { if (game.puzzle[sel[0]][sel[1]] !== 0) return; const b = board.map(r => [...r]); b[sel[0]][sel[1]] = n; setBoard(b) }}>{bn(n)}</button>)}
        <button className={btnGhost + ' !px-3'} onClick={() => { if (game.puzzle[sel[0]][sel[1]] !== 0) return; const b = board.map(r => [...r]); b[sel[0]][sel[1]] = 0; setBoard(b) }}>মুছুন</button>
      </div>
      {done ? <Result><Big>অভিনন্দন! সুডোকু সম্পূর্ণ ✓</Big></Result> : <p className="text-xs text-gray-400 text-center">প্রতি সারি, কলাম ও ২×৩ বাক্সে ১–৬ সংখ্যা একবার করে বসান। লাল সংখ্যা = ভুল।</p>}
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => start()}>নতুন খেলা</button>
    </div>
  )
}

/* 31 ── স্লাইডিং পাজল ── */
export function SlidePuzzle() {
  const shuffled = () => {
    let b = [1, 2, 3, 4, 5, 6, 7, 8, 0]
    for (let i = 0; i < 80; i++) {
      const z = b.indexOf(0), r = Math.floor(z / 3), c = z % 3
      const opts: number[] = []
      if (r > 0) opts.push(z - 3); if (r < 2) opts.push(z + 3); if (c > 0) opts.push(z - 1); if (c < 2) opts.push(z + 1)
      const t = pick(opts); [b[z], b[t]] = [b[t], b[z]]
    }
    return b
  }
  const [board, setBoard] = useState(shuffled); const [moves, setMoves] = useState(0)
  const won = board.every((v, i) => v === (i + 1) % 9)
  const tap = (i: number) => {
    const z = board.indexOf(0)
    if (Math.abs(Math.floor(i / 3) - Math.floor(z / 3)) + Math.abs(i % 3 - z % 3) !== 1) return
    const b = [...board]; [b[z], b[i]] = [b[i], b[z]]; setBoard(b); setMoves(moves + 1)
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-1.5 max-w-[260px] mx-auto">
        {board.map((v, i) => <button key={i} onClick={() => tap(i)} className={'aspect-square rounded-xl font-extrabold text-2xl ' + (v === 0 ? 'bg-transparent' : 'text-white shadow')} style={v !== 0 ? { background: VIOLET } : {}}>{v || ''}</button>)}
      </div>
      <p className="text-center text-sm font-bold">চাল: {bn(moves)} {won && '· সম্পূর্ণ! ✓'}</p>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setBoard(shuffled()); setMoves(0) }}>নতুন খেলা</button>
    </div>
  )
}

/* 32 ── সাইমন স্মৃতি খেলা (শব্দ ছাড়া) ── */
export function SimonGame() {
  const colors = ['#ef4444', '#22c55e', '#3b82f6', '#eab308']
  const names = ['লাল', 'সবুজ', 'নীল', 'হলুদ']
  const [seq, setSeq] = useState<number[]>([])
  const [showIdx, setShowIdx] = useState(-1)
  const [phase, setPhase] = useState<'idle' | 'show' | 'input' | 'over'>('idle')
  const [pos, setPos] = useState(0); const [best, setBest] = useLS('mt6-simon-best', 0)
  const timers = useRef<number[]>([])
  const playSeq = (s: number[]) => {
    setPhase('show')
    s.forEach((_, i) => { timers.current.push(window.setTimeout(() => setShowIdx(i), 600 * (i + 1))) })
    timers.current.push(window.setTimeout(() => { setShowIdx(-1); setPhase('input'); setPos(0) }, 600 * (s.length + 1)))
  }
  const start = () => { timers.current.forEach(clearTimeout); timers.current = []; const s = [Math.floor(Math.random() * 4)]; setSeq(s); playSeq(s) }
  const tap = (c: number) => {
    if (phase !== 'input') return
    if (c !== seq[pos]) { setPhase('over'); if (seq.length - 1 > best) setBest(seq.length - 1); return }
    if (pos + 1 === seq.length) { const s = [...seq, Math.floor(Math.random() * 4)]; setSeq(s); setTimeout(() => playSeq(s), 700) }
    else setPos(pos + 1)
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2 max-w-[260px] mx-auto">
        {colors.map((col, i) => (
          <button key={i} onClick={() => tap(i)} className="aspect-square rounded-2xl transition-all duration-150"
            style={{ background: col, opacity: phase === 'show' && showIdx >= 0 && seq[showIdx] === i ? 1 : 0.45, transform: phase === 'show' && showIdx >= 0 && seq[showIdx] === i ? 'scale(1.06)' : 'scale(1)' }} aria-label={names[i]} />
        ))}
      </div>
      <p className="text-center text-sm font-bold">
        {phase === 'idle' && 'রঙের ক্রম মনে রাখুন, তারপর একই ক্রমে চাপ দিন'}
        {phase === 'show' && 'ভালো করে দেখুন...'}
        {phase === 'input' && 'আপনার পালা — ধাপ ' + bn(pos + 1) + '/' + bn(seq.length)}
        {phase === 'over' && 'ভুল হয়েছে! পৌঁছেছিলেন ' + bn(seq.length - 1) + ' ধাপে'}
      </p>
      <p className="text-center text-xs text-gray-400">সর্বোচ্চ: {bn(best)} ধাপ · এই খেলায় কোনো শব্দ নেই, শুধু রঙের ঝলক</p>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={start}>{phase === 'idle' ? 'খেলা শুরু' : 'আবার শুরু'}</button>
    </div>
  )
}

/* 33 ── রঙ মেলানো (স্ট্রুপ) খেলা ── */
export function ColorMatch() {
  const cols = [{ n: 'লাল', c: '#ef4444' }, { n: 'সবুজ', c: '#22c55e' }, { n: 'নীল', c: '#3b82f6' }, { n: 'হলুদ', c: '#eab308' }, { n: 'বেগুনি', c: '#8b5cf6' }]
  const [cur, setCur] = useState(() => ({ w: pick(cols), c: pick(cols) }))
  const [score, setScore] = useState(0); const [time, setTime] = useState(30); const [run, setRun] = useState(false)
  useEffect(() => { if (!run) return; if (time <= 0) { setRun(false); return } const t = setTimeout(() => setTime(time - 1), 1000); return () => clearTimeout(t) }, [run, time])
  const answer = (match: boolean) => {
    if (!run) return
    if (match === (cur.w.n === cur.c.n)) setScore(score + 1); else setScore(Math.max(0, score - 1))
    setCur({ w: pick(cols), c: pick(cols) })
  }
  return (
    <div className={card}>
      <p className="text-sm text-gray-500 text-center">শব্দের অর্থ আর রঙ কি এক? দ্রুত উত্তর দিন (৩০ সেকেন্ড)</p>
      <p className="text-center text-5xl font-extrabold py-3" style={{ color: cur.c.c }}>{cur.w.n}</p>
      <div className="flex gap-2">
        <button className={btn + ' flex-1'} style={{ background: '#22c55e' }} onClick={() => answer(true)}>মিলেছে ✓</button>
        <button className={btn + ' flex-1'} style={{ background: '#ef4444' }} onClick={() => answer(false)}>মেলেনি ✗</button>
      </div>
      <p className="text-center text-sm font-bold">স্কোর: {bn(score)} · সময়: {bn(time)} সে.</p>
      {!run && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setScore(0); setTime(30); setRun(true) }}>{time === 30 && score === 0 ? 'শুরু করুন' : 'আবার খেলুন'}</button>}
    </div>
  )
}

/* 34 ── কোড ভাঙা খেলা ── */
export function Mastermind() {
  const cols = ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#8b5cf6', '#f97316']
  const names = ['লাল', 'সবুজ', 'নীল', 'হলুদ', 'বেগুনি', 'কমলা']
  const [secret, setSecret] = useState<number[]>(() => Array.from({ length: 4 }, () => Math.floor(Math.random() * 6)))
  const [guess, setGuess] = useState<number[]>([0, 1, 2, 3])
  const [history, setHistory] = useState<{ g: number[]; hit: number; near: number }[]>([])
  const [won, setWon] = useState(false)
  const submit = () => {
    let hit = 0; const s = [...secret], g = [...guess]
    g.forEach((v, i) => { if (v === s[i]) { hit++; s[i] = -1; g[i] = -2 } })
    let near = 0; g.forEach(v => { if (v >= 0) { const j = s.indexOf(v); if (j >= 0) { near++; s[j] = -1 } } })
    setHistory([{ g: [...guess], hit, near }, ...history])
    if (hit === 4) setWon(true)
  }
  const restart = () => { setSecret(Array.from({ length: 4 }, () => Math.floor(Math.random() * 6))); setHistory([]); setWon(false) }
  return (
    <div className={card}>
      <p className="text-sm text-gray-500 text-center">গোপন ৪টি রঙের ক্রম অনুমান করুন। প্রতিটি ঘর চাপ দিলে রঙ বদলায়।</p>
      <div className="flex gap-2 justify-center">
        {guess.map((v, i) => <button key={i} className="w-12 h-12 rounded-full border-4 border-white shadow" style={{ background: cols[v] }} aria-label={names[v]} onClick={() => { const g = [...guess]; g[i] = (g[i] + 1) % 6; setGuess(g) }} />)}
      </div>
      {!won ? <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={submit}>অনুমান জমা দিন ({bn(history.length + 1)}ম চেষ্টা)</button>
      : <Result><Big>অভিনন্দন! {bn(history.length)} চেষ্টায় কোড ভেঙেছেন ✓</Big></Result>}
      {history.map((h, i) => (
        <div key={i} className="flex items-center gap-2 border-b border-slate-50 py-1.5">
          <span className="flex gap-1">{h.g.map((v, j) => <span key={j} className="w-6 h-6 rounded-full inline-block" style={{ background: cols[v] }} />)}</span>
          <span className="text-sm font-bold">সঠিক জায়গায়: {bn(h.hit)} · রঙ আছে তবে জায়গা ভুল: {bn(h.near)}</span>
        </div>
      ))}
      <button className={btnGhost + ' w-full'} onClick={restart}>নতুন কোড</button>
    </div>
  )
}

/* 35 ── শব্দ-শিকার (অ্যানাগ্রাম) ── */
export function WordHunt() {
  const WORDS: [string, string][] = [['বই', 'পড়ার জিনিস'], ['নদী', 'পানি বয়ে যায়'], ['আকাশ', 'মাথার উপরে'], ['স্কুল', 'পড়াশোনার জায়গা'], ['বন্ধু', 'খুব কাছের মানুষ'], ['সূর্য', 'দিনে আলো দেয়'], ['বৃষ্টি', 'আকাশ থেকে পড়ে'], ['মোবাইল', 'কথা বলার যন্ত্র'], ['কলম', 'লেখার জিনিস'], ['বাগান', 'ফুল-গাছের জায়গা']]
  const [qi, setQi] = useState(0); const [ans, setAns] = useState(''); const [score, setScore] = useState(0); const [fb, setFb] = useState('')
  const [word, hint] = WORDS[qi % WORDS.length]
  const shuffled = word.split('').sort(() => 0.5 - Math.random()).join(' ')
  const [shuf, setShuf] = useState(shuffled)
  useEffect(() => { setShuf(word.split('').sort(() => 0.5 - Math.random()).join(' ')) }, [qi])
  const check = () => { const ok = ans.trim() === word; setFb(ok ? 'সঠিক! ✓' : 'ভুল — সঠিক শব্দ: ' + word); if (ok) setScore(score + 1) }
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">এলোমেলো অক্ষর সাজিয়ে শব্দ বানান:</p>
      <p className="text-center text-3xl font-extrabold tracking-widest" style={{ color: VIOLET }}>{shuf}</p>
      <p className="text-center text-sm">ইঙ্গিত: {hint}</p>
      <input className={inp + ' text-center'} value={ans} onChange={e => setAns(e.target.value)} placeholder="শব্দটি লিখুন" />
      {fb ? <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQi(qi + 1); setAns(''); setFb('') }}>পরের শব্দ</button></>
      : <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={check}>যাচাই করুন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}</p>
    </div>
  )
}

/* 36 ── গণিত দৌড় ── */
export function MathRace() {
  const mk = () => { const a = Math.floor(Math.random() * 20) + 2, b = Math.floor(Math.random() * 20) + 2, op = pick(['+', '−', '×']); return { a, b, op, ans: op === '+' ? a + b : op === '−' ? a - b : a * b } }
  const [q, setQ] = useState(mk); const [val, setVal] = useState(''); const [score, setScore] = useState(0); const [time, setTime] = useState(60); const [run, setRun] = useState(false)
  useEffect(() => { if (!run) return; if (time <= 0) { setRun(false); return } const t = setTimeout(() => setTime(time - 1), 1000); return () => clearTimeout(t) }, [run, time])
  const submit = () => {
    if (Number(val) === q.ans) setScore(score + 1)
    setVal(''); setQ(mk())
  }
  return (
    <div className={card}>
      <p className="text-center text-4xl font-extrabold" dir="ltr" style={{ color: VIOLET }}>{q.a} {q.op} {q.b} = ?</p>
      <input className={inp + ' text-center text-xl'} type="number" value={val} onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && run && submit()} placeholder="উত্তর" />
      {run && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={submit}>জমা দিন</button>}
      <p className="text-center text-sm font-bold">স্কোর: {bn(score)} · সময় বাকি: {bn(time)} সে.</p>
      {!run && <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setScore(0); setTime(60); setRun(true); setQ(mk()) }}>৬০ সেকেন্ডের দৌড় শুরু</button>}
    </div>
  )
}

/* 37 ── স্মৃতি গ্রিড ── */
export function MemoryGrid() {
  const [cells, setCells] = useState<number[]>([])
  const [phase, setPhase] = useState<'idle' | 'show' | 'input' | 'done'>('idle')
  const [pickedCells, setPickedCells] = useState<number[]>([])
  const [level, setLevel] = useState(3); const [msg, setMsg] = useState('')
  const start = (lv = level) => {
    const s = new Set<number>(); while (s.size < lv + 2) s.add(Math.floor(Math.random() * 16))
    setCells([...s]); setPickedCells([]); setPhase('show')
    setTimeout(() => setPhase('input'), 1600)
  }
  const tap = (i: number) => {
    if (phase !== 'input' || pickedCells.includes(i)) return
    const p = [...pickedCells, i]; setPickedCells(p)
    if (p.length === cells.length) {
      const correct = p.filter(x => cells.includes(x)).length
      if (correct === cells.length) { setMsg('সব ঠিক! পরের ধাপে যাচ্ছেন'); setLevel(level + 1); setPhase('done'); setTimeout(() => start(level + 1), 1200) }
      else { setMsg(correct + '/' + cells.length + 'টি ঠিক — আবার চেষ্টা করুন'); setPhase('done') }
    }
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-4 gap-1.5 max-w-[260px] mx-auto">
        {Array.from({ length: 16 }, (_, i) => {
          const lit = phase === 'show' && cells.includes(i)
          const sel = pickedCells.includes(i)
          const right = phase === 'done' && sel && cells.includes(i)
          const wrong = phase === 'done' && sel && !cells.includes(i)
          return <button key={i} onClick={() => tap(i)} className="aspect-square rounded-lg transition-opacity" style={{ background: lit ? VIOLET : right ? '#22c55e' : wrong ? '#ef4444' : sel ? '#c4b5fd' : '#e2e8f0' }} />
        })}
      </div>
      <p className="text-center text-sm font-bold">{phase === 'idle' ? 'ঝলক দেখানো ঘরগুলো মনে রেখে চাপ দিন' : phase === 'show' ? 'মনে রাখুন...' : phase === 'input' ? 'এবার সেই ঘরগুলোতে চাপ দিন' : msg}</p>
      <p className="text-center text-xs text-gray-400">ধাপ: {bn(level)} ({bn(level + 2)}টি ঘর)</p>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setLevel(3); start(3) }}>নতুন খেলা</button>
    </div>
  )
}

/* 38 ── খনি খেলা ── */
export function Mines() {
  const SIZE = 5, MINES = 5
  const newBoard = () => {
    const mines = new Set<number>(); while (mines.size < MINES) mines.add(Math.floor(Math.random() * SIZE * SIZE))
    return { mines, open: new Set<number>(), over: false, win: false }
  }
  const [g, setG] = useState(newBoard)
  const count = (i: number) => {
    const r = Math.floor(i / SIZE), c = i % SIZE; let n = 0
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE && g.mines.has(rr * SIZE + cc)) n++ }
    return n
  }
  const tap = (i: number) => {
    if (g.over || g.win || g.open.has(i)) return
    if (g.mines.has(i)) { setG({ ...g, over: true }); return }
    const open = new Set(g.open); open.add(i)
    setG({ ...g, open, win: open.size === SIZE * SIZE - MINES })
  }
  return (
    <div className={card}>
      <div className="grid grid-cols-5 gap-1.5 max-w-[280px] mx-auto">
        {Array.from({ length: SIZE * SIZE }, (_, i) => {
          const isOpen = g.open.has(i), isMine = g.mines.has(i)
          return <button key={i} onClick={() => tap(i)} className={'aspect-square rounded-lg font-extrabold ' + (isOpen ? 'bg-violet-100 text-violet-800' : g.over && isMine ? 'bg-red-500 text-white' : 'bg-slate-300')}>
            {isOpen ? (count(i) || '') : g.over && isMine ? '✸' : ''}</button>
        })}
      </div>
      <p className="text-center text-sm font-bold">{g.over ? 'খনিতে পা পড়েছে! খেলা শেষ' : g.win ? 'সব নিরাপদ ঘর খুলেছেন — জিতলেন! ✓' : 'নিরাপদ ঘর খুলুন — মোট ' + bn(MINES) + 'টি খনি লুকানো আছে। সংখ্যা বলছে পাশে কয়টি খনি।'}</p>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => setG(newBoard())}>নতুন খেলা</button>
    </div>
  )
}

/* 39 ── শব্দ অনুমান খেলা (হ্যাংম্যান) ── */
export function Hangman() {
  const WORDS: [string, string][] = [['banana', 'একটি ফল'], ['school', 'পড়ার জায়গা'], ['garden', 'ফুলের জায়গা'], ['market', 'কেনাকাটার জায়গা'], ['winter', 'একটি ঋতু'], ['family', 'আত্মীয়স্বজন'], ['mosque', 'নামাজের জায়গা'], ['village', 'গ্রাম']]
  const [wi, setWi] = useState(0)
  const [guessed, setGuessed] = useState<string[]>([])
  const [word, hint] = WORDS[wi % WORDS.length]
  const wrong = guessed.filter(l => !word.includes(l)).length
  const won = word.split('').every(l => guessed.includes(l))
  const lost = wrong >= 6
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">ইঙ্গিত: {hint} · ভুল সুযোগ বাকি: {bn(6 - wrong)}</p>
      <p className="text-center text-3xl font-extrabold tracking-[0.3em] py-2" dir="ltr">{word.split('').map(l => guessed.includes(l) || lost ? l : '_').join(' ')}</p>
      {won && <Result><Big>জিতলেন! শব্দটি: {word}</Big></Result>}
      {lost && <Result><Big>হেরে গেলেন — শব্দটি ছিল: {word}</Big></Result>}
      <div className="flex flex-wrap gap-1 justify-center" dir="ltr">
        {'abcdefghijklmnopqrstuvwxyz'.split('').map(l => (
          <button key={l} disabled={guessed.includes(l) || won || lost} onClick={() => setGuessed([...guessed, l])}
            className={'w-8 h-9 rounded-lg font-bold text-sm ' + (guessed.includes(l) ? (word.includes(l) ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-400') : 'bg-white border')}>{l}</button>
        ))}
      </div>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setWi(wi + 1); setGuessed([]) }}>নতুন শব্দ</button>
    </div>
  )
}

/* 40 ── সত্য-মিথ্যা খেলা ── */
export function TfGame() {
  const FACTS: [string, boolean][] = [
    ['বাংলাদেশের জাতীয় ফল কাঁঠাল।', true], ['সূর্য পূর্ব দিকে ওঠে।', true], ['মানুষের শরীরে ৩০০টি হাড় থাকে।', false],
    ['ইলিশ বাংলাদেশের জাতীয় মাছ।', true], ['চাঁদ নিজে আলো তৈরি করে।', false], ['পানি ১০০°C তাপমাত্রায় ফোটে।', true],
    ['বাংলা সনের প্রথম মাস বৈশাখ।', true], ['হাতির কান খুব ছোট।', false], ['মধু কখনো নষ্ট হয় না (প্রায়)।', true],
    ['পৃথিবীর সবচেয়ে বড় প্রাণী নীল তিমি।', true], ['বাংলাদেশে ৮টি বিভাগ আছে।', true], ['মাছ পানি ছাড়া বাঁচতে পারে।', false],
  ]
  const [qi, setQi] = useState(0); const [score, setScore] = useState(0); const [fb, setFb] = useState('')
  const [fact, truth] = FACTS[qi % FACTS.length]
  const answer = (v: boolean) => { const ok = v === truth; setFb(ok ? 'সঠিক! ✓' : 'ভুল — এটি ' + (truth ? 'সত্য' : 'মিথ্যা')); if (ok) setScore(score + 1) }
  return (
    <div className={card}>
      <p className="font-bold text-center text-lg py-2">{fact}</p>
      {fb ? <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQi(qi + 1); setFb('') }}>পরেরটি</button></>
      : <div className="flex gap-2">
          <button className={btn + ' flex-1'} style={{ background: '#22c55e' }} onClick={() => answer(true)}>সত্য</button>
          <button className={btn + ' flex-1'} style={{ background: '#ef4444' }} onClick={() => answer(false)}>মিথ্যা</button>
        </div>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}</p>
    </div>
  )
}

/* 41 ── ধারাবাহিকতা খেলা ── */
export function SeqGame() {
  const mk = () => {
    const type = Math.floor(Math.random() * 3)
    const a = Math.floor(Math.random() * 10) + 1
    if (type === 0) { const d = Math.floor(Math.random() * 8) + 2; return { seq: [a, a + d, a + 2 * d, a + 3 * d], ans: a + 4 * d, rule: 'প্রতিবার +' + d } }
    if (type === 1) { const r = 2; return { seq: [a, a * r, a * r * r, a * r * r * r], ans: a * r * r * r * r, rule: 'প্রতিবার ×২' } }
    const sq = Math.floor(Math.random() * 4) + 1; return { seq: [sq * sq, (sq + 1) ** 2, (sq + 2) ** 2, (sq + 3) ** 2], ans: (sq + 4) ** 2, rule: 'বর্গ সংখ্যা' }
  }
  const [q, setQ] = useState(mk); const [val, setVal] = useState(''); const [score, setScore] = useState(0); const [fb, setFb] = useState('')
  const check = () => { const ok = Number(val) === q.ans; setFb(ok ? 'সঠিক! ✓ (' + q.rule + ')' : 'ভুল — উত্তর ' + q.ans + ' (' + q.rule + ')'); if (ok) setScore(score + 1) }
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">পরের সংখ্যাটি কত?</p>
      <p className="text-center text-3xl font-extrabold" dir="ltr" style={{ color: VIOLET }}>{q.seq.join(', ')}, ?</p>
      <input className={inp + ' text-center'} type="number" value={val} onChange={e => setVal(e.target.value)} placeholder="উত্তর" />
      {fb ? <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQ(mk()); setVal(''); setFb('') }}>পরের ধারা</button></>
      : <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={check}>যাচাই করুন</button>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)}</p>
    </div>
  )
}

/* 42 ── নিম খেলা ── */
export function NimGame() {
  const [sticks, setSticks] = useState(15); const [turn, setTurn] = useState<'you' | 'cpu'>('you'); const [msg, setMsg] = useState('আপনার পালা — ১ থেকে ৩টি কাঠি নিন। শেষ কাঠি নেওয়াই জিতবে।')
  const take = (n: number) => {
    if (turn !== 'you' || sticks <= 0) return
    const left = sticks - n
    if (left <= 0) { setSticks(0); setMsg('আপনি শেষ কাঠি নিলেন — জিতলেন! ✓'); setTurn('cpu'); return }
    setSticks(left); setTurn('cpu'); setMsg('কম্পিউটার ভাবছে...')
    setTimeout(() => {
      const cpuTake = left % 4 === 0 ? Math.floor(Math.random() * 3) + 1 : left % 4
      const after = left - Math.min(cpuTake, left)
      setSticks(after)
      if (after <= 0) { setMsg('কম্পিউটার শেষ কাঠি নিল — আপনি হারলেন'); return }
      setTurn('you'); setMsg('কম্পিউটার ' + bn(cpuTake) + 'টি নিল। আপনার পালা।')
    }, 700)
  }
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-1 justify-center min-h-[44px]">
        {Array.from({ length: sticks }, (_, i) => <span key={i} className="w-2.5 h-11 rounded" style={{ background: VIOLET }} />)}
      </div>
      <p className="text-center font-bold text-sm">{msg}</p>
      <p className="text-center text-sm text-gray-500">বাকি: {bn(sticks)}টি</p>
      <div className="flex gap-2">
        {[1, 2, 3].map(n => <button key={n} disabled={turn !== 'you' || sticks < n} className={btn + ' flex-1 disabled:opacity-40'} style={{ background: VIOLET }} onClick={() => take(n)}>{bn(n)}টি নিন</button>)}
      </div>
      <button className={btnGhost + ' w-full'} onClick={() => { setSticks(15); setTurn('you'); setMsg('আপনার পালা — ১ থেকে ৩টি কাঠি নিন। শেষ কাঠি নেওয়াই জিতবে।') }}>নতুন খেলা</button>
    </div>
  )
}

/* 43 ── রঙ অনুমান খেলা ── */
export function ColorGuess() {
  const mk = () => {
    const target = { r: Math.floor(Math.random() * 200) + 30, g: Math.floor(Math.random() * 200) + 30, b: Math.floor(Math.random() * 200) + 30 }
    const near = (f: number) => ({ r: Math.max(0, Math.min(255, target.r + Math.floor((Math.random() - 0.5) * f))), g: Math.max(0, Math.min(255, target.g + Math.floor((Math.random() - 0.5) * f))), b: Math.max(0, Math.min(255, target.b + Math.floor((Math.random() - 0.5) * f))) })
    const opts = [target, near(120), near(160)].sort(() => 0.5 - Math.random())
    return { target, opts }
  }
  const [q, setQ] = useState(mk); const [score, setScore] = useState(0); const [fb, setFb] = useState('')
  const css = (c: { r: number; g: number; b: number }) => `rgb(${c.r},${c.g},${c.b})`
  return (
    <div className={card}>
      <p className="text-center text-sm text-gray-500">এই RGB মানের রঙ কোনটি?</p>
      <p className="text-center font-mono font-extrabold text-xl" dir="ltr">RGB({q.target.r}, {q.target.g}, {q.target.b})</p>
      <div className="flex gap-2 justify-center">
        {q.opts.map((o, i) => <button key={i} className="w-20 h-20 rounded-2xl border-2 border-white shadow" style={{ background: css(o) }} onClick={() => { if (fb) return; const ok = o === q.target; setFb(ok ? 'সঠিক! ✓' : 'ভুল — মাঝের বড় রঙটাই ছিল সঠিক'); if (ok) setScore(score + 1) }} />)}
      </div>
      <div className="h-10 rounded-xl" style={{ background: css(q.target) }} />
      {fb && <><Result><Big>{fb}</Big></Result><button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => { setQ(mk()); setFb('') }}>পরের রঙ</button></>}
      <p className="text-center text-sm text-gray-500">স্কোর: {bn(score)} · R=লাল, G=সবুজ, B=নীল — মান যত বেশি, রঙ তত উজ্জ্বল</p>
    </div>
  )
}

/* ════════ ইসলামিক টুলস ════════ */

/* 44 ── দোয়া মুখস্থ খাতা ── */
export function DuaMemo() {
  const defaults = ['ঘুমানোর আগের দোয়া', 'ঘুম থেকে ওঠার দোয়া', 'খাবার শুরুর দোয়া', 'খাবার শেষের দোয়া', 'বাসা থেকে বের হওয়ার দোয়া', 'মসজিদে প্রবেশের দোয়া', 'মসজিদ থেকে বের হওয়ার দোয়া', 'বাথরুমে যাওয়ার দোয়া', 'আয়াতুল কুরসি', 'সূরা ইখলাস', 'সূরা ফালাক', 'সূরা নাস', 'বিপদে পড়ার দোয়া (ইন্না লিল্লাহি...)', 'মা-বাবার জন্য দোয়া (রাব্বির হামহুমা...)', 'জ্ঞান বৃদ্ধির দোয়া (রাব্বি যিদনি ইলমা)']
  const [list, setList] = useLS<string[]>('mt6-dua-list', defaults)
  const [done, setDone] = useLS<Record<string, boolean>>('mt6-dua-done', {})
  const [newDua, setNewDua] = useState('')
  const doneCount = list.filter(d => done[d]).length
  return (
    <div className={card}>
      <Result><Big>মুখস্থ হয়েছে: {bn(doneCount)}/{bn(list.length)}</Big>
        <div className="h-2.5 bg-white rounded-full overflow-hidden mt-1"><div className="h-full rounded-full transition-all" style={{ width: (list.length ? doneCount / list.length * 100 : 0) + '%', background: VIOLET }} /></div></Result>
      {list.map(d => (
        <label key={d} className="flex items-center gap-2.5 border-b border-slate-50 py-2 cursor-pointer">
          <input type="checkbox" checked={!!done[d]} onChange={e => setDone({ ...done, [d]: e.target.checked })} className="w-5 h-5 accent-violet-600" />
          <span className={'text-sm font-semibold flex-1 ' + (done[d] ? 'line-through text-gray-400' : '')}>{d}</span>
        </label>
      ))}
      <div className="flex gap-2"><input className={inp} placeholder="নতুন দোয়ার নাম যোগ করুন" value={newDua} onChange={e => setNewDua(e.target.value)} />
        <button className={btn} style={{ background: VIOLET }} onClick={() => { if (newDua.trim()) { setList([...list, newDua.trim()]); setNewDua('') } }}>যোগ</button></div>
      <p className="text-xs text-gray-400">দোয়ার আরবি ও অর্থ ইসলামিক কর্নারের "দোয়া" অংশে পাবেন — এখানে শুধু মুখস্থের হিসাব রাখুন।</p>
    </div>
  )
}

/* 45 ── কুরআন খতম পরিকল্পনা ── */
export function KhatamPlan() {
  const [days, setDays] = useState('30')
  const [cur, setCur] = useLS('mt6-khatam-page', 0)
  const TOTAL = 604
  const perDay = Math.ceil(TOTAL / Math.max(1, Number(days) || 30))
  const pct = Math.round(cur / TOTAL * 100)
  const daysLeft = perDay > 0 ? Math.ceil((TOTAL - cur) / perDay) : 0
  return (
    <div className={card}>
      <Num label="কত দিনে খতম করতে চান?" v={days} set={setDays} />
      <Result><Big>প্রতিদিন পড়ুন: {bn(perDay)} পৃষ্ঠা</Big>
        <Row k="এখন আছেন" v={bn(cur) + ' পৃষ্ঠায় (' + bn(pct) + '%)'} />
        <Row k="এই গতিতে শেষ হতে বাকি" v={bn(daysLeft) + ' দিন'} bold /></Result>
      <div><label className={lbl}>আজ পর্যন্ত পড়া পৃষ্ঠা: {bn(cur)}</label>
        <input type="range" min={0} max={TOTAL} value={cur} onChange={e => setCur(Number(e.target.value))} className="w-full accent-violet-600" /></div>
      <div className="flex gap-2">
        <button className={btnGhost + ' flex-1'} onClick={() => setCur(Math.min(TOTAL, cur + perDay))}>+ আজকের অংশ পড়লাম</button>
        <button className={btnGhost} onClick={() => setCur(0)}>নতুন খতম</button>
      </div>
      <p className="text-xs text-gray-400">মোট ৬০৪ পৃষ্ঠা (মদিনা মুসহাফ অনুযায়ী আনুমানিক)।</p>
    </div>
  )
}

/* 46 ── সাপ্তাহিক আমল রিপোর্ট ── */
export function WeeklyAmal() {
  const items = ['পাঁচ ওয়াক্ত নামাজ', 'কুরআন তিলাওয়াত', 'সকাল-সন্ধ্যার যিকির', 'সদকা/দান', 'সুন্নত নামাজ']
  const dayNames = ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র']
  const weekKey = () => { const d = new Date(); const day = (d.getDay() + 1) % 7; const sat = new Date(d); sat.setDate(d.getDate() - day); return sat.toLocaleDateString('en-CA') }
  const [data, setData] = useLS<Record<string, Record<string, boolean>>>('mt6-amal', {})
  const wk = weekKey()
  const cur = data[wk] || {}
  const toggle = (day: number, item: string) => { const k = day + ':' + item; setData({ ...data, [wk]: { ...cur, [k]: !cur[k] } }) }
  const total = items.length * 7
  const doneCount = Object.values(cur).filter(Boolean).length
  return (
    <div className={card}>
      <Result><Big>এই সপ্তাহের আমল: {bn(Math.round(doneCount / total * 100))}%</Big>
        <Row k="সম্পন্ন" v={bn(doneCount) + '/' + bn(total)} /></Result>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr><th className="text-left py-1">আমল</th>{dayNames.map(d => <th key={d} className="px-1">{d}</th>)}</tr></thead>
          <tbody>{items.map(it => (
            <tr key={it} className="border-t border-slate-50">
              <td className="py-1.5 font-semibold pr-1">{it}</td>
              {dayNames.map((_, di) => <td key={di} className="text-center"><input type="checkbox" checked={!!cur[di + ':' + it]} onChange={() => toggle(di, it)} className="w-4.5 h-4.5 w-5 h-5 accent-violet-600" /></td>)}
            </tr>))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-400">প্রতি শনিবার নতুন সপ্তাহ শুরু হয়। আমল গোপন রাখুন — এটি শুধু নিজের পর্যালোচনার জন্য।</p>
    </div>
  )
}

/* 47 ── যাকাতের সম্পদ তালিকা ── */
export function ZakatList() {
  type A = { id: string; name: string; value: string }
  const [list, setList] = useLS<A[]>('mt6-zakat-assets', [
    { id: uid(), name: 'নগদ টাকা ও ব্যাংক জমা', value: '' }, { id: uid(), name: 'স্বর্ণ (বাজারমূল্য)', value: '' },
    { id: uid(), name: 'রৌপ্য (বাজারমূল্য)', value: '' }, { id: uid(), name: 'ব্যবসার পণ্য', value: '' },
  ])
  const [nisab, setNisab] = useState('85000')
  const total = list.reduce((s, a) => s + (Number(a.value) || 0), 0)
  const due = total >= (Number(nisab) || 0) && total > 0 ? total * 0.025 : 0
  return (
    <div className={card}>
      {list.map(a => (
        <div key={a.id} className="flex gap-1.5 items-center">
          <input className={inp} value={a.name} onChange={e => setList(list.map(x => x.id === a.id ? { ...x, name: e.target.value } : x))} />
          <input className={inp} type="number" placeholder="৳ মূল্য" value={a.value} onChange={e => setList(list.map(x => x.id === a.id ? { ...x, value: e.target.value } : x))} />
          <button className="text-red-400 font-bold px-1" onClick={() => setList(list.filter(x => x.id !== a.id))}>✕</button>
        </div>
      ))}
      <button className={btnGhost + ' w-full'} onClick={() => setList([...list, { id: uid(), name: '', value: '' }])}>+ সম্পদ যোগ করুন</button>
      <Num label="নিসাবের পরিমাণ (৳)" v={nisab} set={setNisab} />
      <Result><Big>মোট সম্পদ: {money(total)}</Big>
        {total >= (Number(nisab) || Infinity) ? <Row k="যাকাত (২.৫%)" v={money(due)} bold /> : <p className="text-sm text-gray-600">নিসাব পূর্ণ হয়নি — যাকাত ফরজ নয় (তবে সদকা করা যায়)</p>}</Result>
      <p className="text-xs text-gray-400">ঋণ থাকলে তা বাদ দিয়ে হিসাব করুন। বিস্তারিত মাসআলার জন্য আলেমের পরামর্শ নিন। মূল যাকাত ক্যালকুলেটরও টুলসে আছে।</p>
    </div>
  )
}

/* 48 ── সাপ্তাহিক তাসবীহ লক্ষ্য ── */
export function TasbihWeek() {
  const dayNames = ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র']
  const [counts, setCounts] = useLS<Record<string, number>>('mt6-tasbih-week', {})
  const [goal, setGoal] = useLS('mt6-tasbih-goal', '1000')
  const [dhikr, setDhikr] = useLS('mt6-tasbih-dhikr', 'সুবহানাল্লাহ')
  const todayIdx = (new Date().getDay() + 1) % 7
  const weekTotal = dayNames.reduce((s, _, i) => s + (counts['d' + i] || 0), 0)
  const add = (n: number) => setCounts({ ...counts, ['d' + todayIdx]: Math.max(0, (counts['d' + todayIdx] || 0) + n) })
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>যিকির</label><input className={inp} value={dhikr} onChange={e => setDhikr(e.target.value)} /></div>
        <Num label="সাপ্তাহিক লক্ষ্য" v={goal} set={setGoal} />
      </div>
      <div className="flex gap-2">
        {[33, 99, 100].map(n => <button key={n} className={btn + ' flex-1'} style={{ background: VIOLET }} onClick={() => add(n)}>+ {bn(n)}</button>)}
        <button className={btnGhost} onClick={() => add(-33)}>−৩৩</button>
      </div>
      <Result><Big>এই সপ্তাহে: {bn(weekTotal.toLocaleString('en-US'))} / {bn(Number(goal).toLocaleString('en-US'))}</Big>
        <div className="h-2.5 bg-white rounded-full overflow-hidden mt-1"><div className="h-full rounded-full transition-all" style={{ width: Math.min(100, weekTotal / (Number(goal) || 1) * 100) + '%', background: VIOLET }} /></div></Result>
      {dayNames.map((d, i) => <Row key={d} k={d + (i === todayIdx ? ' (আজ)' : '')} v={bn(counts['d' + i] || 0) + ' বার'} bold={i === todayIdx} />)}
      <button className="text-xs text-red-400 font-bold" onClick={() => setCounts({})}>নতুন সপ্তাহ শুরু করুন (রিসেট)</button>
    </div>
  )
}

/* 49 ── কাজা নামাজের পরিকল্পনা ── */
export function QazaPlan() {
  const [years, setYears] = useState('2'); const [perDay, setPerDay] = useState('1')
  const Y = Number(years), total = Math.round(Y * 365)
  const daysNeeded = Math.ceil(total / Math.max(1, Number(perDay) || 1))
  const prayers: [string, number][] = [['ফজর', total], ['যোহর', total], ['আসর', total], ['মাগরিব', total], ['ইশা', total], ['বিতর', total]]
  return (
    <div className={card}>
      <div className="grid grid-cols-2 gap-2"><Num label="আনুমানিক কাজা (বছর)" v={years} set={setYears} /><Num label="প্রতিদিন কয় ওয়াক্ত করে পড়বেন" v={perDay} set={setPerDay} /></div>
      {total > 0 && <Result><Big>মোট কাজা প্রায় {bn(total.toLocaleString('en-US'))} দিনের</Big>
        {prayers.map(([n, c]) => <Row key={n} k={n} v={bn(c.toLocaleString('en-US')) + ' ওয়াক্ত'} />)}
        <Row k="প্রতিদিনের পরিকল্পনায় শেষ হতে লাগবে" v={bn(daysNeeded.toLocaleString('en-US')) + ' দিন (~' + num2(daysNeeded / 365) + ' বছর)'} bold />
        <p className="text-xs text-gray-400 pt-1">আনুমানিক হিসাব — প্রকৃত সংখ্যা নিজের ধারণা অনুযায়ী ঠিক করুন। কাজা আদায়ের নিয়মে আলেমের পরামর্শ নিন। দৈনিক কাজার খাতা টুলসেই আছে।</p></Result>}
    </div>
  )
}

/* 50 ── নফল রোযার খাতা ── */
export function FastLog() {
  const [ym, setYm] = useState(todayStr().slice(0, 7))
  const [marked, setMarked] = useLS<Record<string, boolean>>('mt6-fastlog', {})
  const [y, m] = ym.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const firstDay = new Date(y, m - 1, 1).getDay()
  const monthName = new Date(y, m - 1, 1).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })
  const key = (d: number) => ym + '-' + String(d).padStart(2, '0')
  const count = Object.keys(marked).filter(k => k.startsWith(ym) && marked[k]).length
  return (
    <div className={card}>
      <div className="flex gap-2 items-center">
        <input className={inp} type="month" value={ym} onChange={e => setYm(e.target.value)} />
      </div>
      <p className="text-center font-bold">{monthName} · এই মাসে নফল রোযা: {bn(count)}টি</p>
      <div className="grid grid-cols-7 gap-1">
        {['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'].map(d => <div key={d} className="text-center text-[10px] font-bold text-gray-400 py-1">{d}</div>)}
        {Array.from({ length: firstDay }, (_, i) => <div key={'e' + i} />)}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => {
          const k = key(d), on = !!marked[k]
          const isToday = k === todayStr()
          return <button key={d} onClick={() => setMarked({ ...marked, [k]: !on })} className={'aspect-square rounded-lg text-sm font-bold ' + (on ? 'text-white' : 'bg-slate-50') + (isToday ? ' ring-2 ring-violet-400' : '')} style={on ? { background: VIOLET } : {}}>{bn(d)}</button>
        })}
      </div>
      <p className="text-xs text-gray-400">সোম ও বৃহস্পতিবার এবং আইয়ামুল বিজ (চান্দ্র মাসের ১৩, ১৪, ১৫) রোযা রাখা সুন্নত। দিনে চাপ দিয়ে রোযা চিহ্নিত করুন।</p>
    </div>
  )
}

/* 51 ── ওজুর ধাপসমূহ ── */
export function WuduSteps() {
  const farz = ['সমস্ত মুখ ধোয়া', 'কনুইসহ দুই হাত ধোয়া', 'মাথার এক-চতুর্থাংশ মাসেহ করা', 'টাখনুসহ দুই পা ধোয়া']
  const steps = ['নিয়ত করা ও বিসমিল্লাহ বলা', 'দুই হাতের কব্জি পর্যন্ত ৩ বার ধোয়া', '৩ বার কুলি করা', '৩ বার নাকে পানি দেওয়া', 'সমস্ত মুখ ৩ বার ধোয়া', 'দুই হাত কনুইসহ ৩ বার ধোয়া (ডান আগে)', 'সমস্ত মাথা ১ বার মাসেহ করা', 'কান মাসেহ করা', 'দুই পা টাখনুসহ ৩ বার ধোয়া (ডান আগে)', 'শেষে কালেমা শাহাদাত পড়া']
  const [done, setDone] = useState<Record<number, boolean>>({})
  return (
    <div className={card}>
      <p className="font-bold text-sm" style={{ color: VIOLET }}>ওজুর ফরজ (৪টি):</p>
      <div className="flex flex-wrap gap-1.5">{farz.map((f, i) => <span key={i} className="text-xs font-bold bg-violet-50 text-violet-700 rounded-full px-2.5 py-1">{bn(i + 1)}. {f}</span>)}</div>
      <p className="font-bold text-sm pt-1" style={{ color: VIOLET }}>সুন্নত পদ্ধতিতে ধাপে ধাপে:</p>
      {steps.map((s, i) => (
        <label key={i} className="flex items-center gap-2.5 border-b border-slate-50 py-2 cursor-pointer">
          <input type="checkbox" checked={!!done[i]} onChange={e => setDone({ ...done, [i]: e.target.checked })} className="w-5 h-5 accent-violet-600" />
          <span className={'text-sm font-semibold ' + (done[i] ? 'line-through text-gray-400' : '')}>{bn(i + 1)}. {s}</span>
        </label>
      ))}
      <p className="text-xs text-gray-400">মাযহাবভেদে কিছু পার্থক্য থাকতে পারে — নিজের মাযহাব অনুযায়ী শিখুন।</p>
    </div>
  )
}

/* 52 ── জানাজার নামাজের নিয়ম ── */
export function JanazaGuide() {
  const steps = [
    { t: 'শর্ত ও প্রস্তুতি', d: 'মৃত ব্যক্তিকে গোসল ও কাফন সম্পন্ন করে সামনে রাখা হয়। জামাতে দাঁড়ানো সবার ওজু থাকতে হবে। জানাজার নামাজে রুকু-সিজদা নেই — দাঁড়িয়ে ৪ তাকবীরে আদায় হয়।' },
    { t: 'নিয়ত ও প্রথম তাকবীর', d: 'নিয়ত করে "আল্লাহু আকবার" বলে হাত বাঁধুন (নাভির নিচে বা বুকে, মাযহাব অনুযায়ী)। তারপর সানা পড়ুন।' },
    { t: 'দ্বিতীয় তাকবীর ও দরুদ', d: 'হাত না উঠিয়ে (কেউ কেউ ওঠান) দ্বিতীয় তাকবীর বলুন, তারপর দরুদে ইব্রাহিম পড়ুন।' },
    { t: 'তৃতীয় তাকবীর ও দোয়া', d: 'তৃতীয় তাকবীরের পর মৃতের জন্য দোয়া করুন: "আল্লাহুম্মাগফির লিহাইয়্যিনা ওয়া মাইয়্যিতিনা..." — প্রাপ্তবয়স্ক/শিশুর দোয়া আলাদা হতে পারে।' },
    { t: 'চতুর্থ তাকবীর ও সালাম', d: 'চতুর্থ তাকবীরের পর ডানে-বামে সালাম ফিরিয়ে নামাজ শেষ করুন।' },
  ]
  const [open, setOpen] = useState(0)
  return (
    <div className={card}>
      {steps.map((s, i) => (
        <div key={i} className="border border-slate-100 rounded-xl overflow-hidden">
          <button className="w-full text-left px-3 py-2.5 font-bold text-sm bg-slate-50" onClick={() => setOpen(open === i ? -1 : i)}>{bn(i + 1)}. {s.t}</button>
          {open === i && <p className="px-3 py-2 text-sm text-gray-600">{s.d}</p>}
        </div>
      ))}
      <p className="text-xs text-gray-400">জানাজা ফরজে কিফায়া। বিস্তারিত ও মাযহাবি পার্থক্যের জন্য আলেমের কাছ থেকে শিখুন।</p>
    </div>
  )
}

/* 53 ── উমরা সফরের চেকলিস্ট ── */
export function UmrahList() {
  const defaults = ['পাসপোর্ট (কমপক্ষে ৬ মাস মেয়াদ)', 'উমরা ভিসা ও টিকিট', 'টিকার কার্ড', 'ইহরামের কাপড় (২ সেট)', 'সাধারণ পোশাক', 'আরামদায়ক স্যান্ডেল', 'ওষুধপত্র ও প্রেসক্রিপশন', 'ছোট ব্যাগ (কাঁধের)', 'তাসবীহ', 'দোয়ার বই', 'মোবাইল চার্জার ও অ্যাডাপ্টার', 'নগদ রিয়াল/ডলার', 'জরুরি যোগাযোগের নম্বর']
  const [checked, setChecked] = useLS<Record<string, boolean>>('mt6-umrah', {})
  const doneCount = defaults.filter(d => checked[d]).length
  return (
    <div className={card}>
      <Result><Big>প্রস্তুত: {bn(doneCount)}/{bn(defaults.length)}</Big></Result>
      {defaults.map(d => (
        <label key={d} className="flex items-center gap-2.5 border-b border-slate-50 py-2 cursor-pointer">
          <input type="checkbox" checked={!!checked[d]} onChange={e => setChecked({ ...checked, [d]: e.target.checked })} className="w-5 h-5 accent-violet-600" />
          <span className={'text-sm font-semibold ' + (checked[d] ? 'line-through text-gray-400' : '')}>{d}</span>
        </label>
      ))}
      <p className="text-xs text-gray-400">নিয়ম ও কাগজপত্র সময়ে সময়ে বদলায় — যাত্রার আগে এজেন্সি/কর্তৃপক্ষ থেকে যাচাই করুন।</p>
    </div>
  )
}

/* 54 ── ইস্তিখারার নিয়ম ── */
export function Istikharah() {
  const steps = [
    'যেকোনো হালাল বিষয়ে সিদ্ধান্তের আগে মনকে পক্ষপাতমুক্ত করুন',
    'ওজু করে ২ রাকাত নফল নামাজ পড়ুন (যেকোনো সময়, নিষিদ্ধ সময় ছাড়া)',
    'নামাজের পর ইস্তিখারার দোয়াটি পড়ুন — দোয়ার মাঝে নিজের প্রয়োজন/বিষয়টি মনে মনে উল্লেখ করুন',
    'দোয়া: اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ... (সম্পূর্ণ দোয়া সহীহ বুখারীতে বর্ণিত)',
    'এরপর মন যেদিকে ঝুঁকে সেদিকে এগিয়ে যান ও আল্লাহর উপর ভরসা রাখুন',
    'প্রয়োজনে ৭ দিন পর্যন্ত পুনরাবৃত্তি করা যায়; অভিজ্ঞ ও বিশ্বস্ত ব্যক্তির পরামর্শও নিন',
  ]
  const [done, setDone] = useState<Record<number, boolean>>({})
  return (
    <div className={card}>
      {steps.map((s, i) => (
        <label key={i} className="flex items-start gap-2.5 border-b border-slate-50 py-2 cursor-pointer">
          <input type="checkbox" checked={!!done[i]} onChange={e => setDone({ ...done, [i]: e.target.checked })} className="w-5 h-5 mt-0.5 accent-violet-600" />
          <span className={'text-sm font-semibold ' + (done[i] ? 'line-through text-gray-400' : '')}>{bn(i + 1)}. {s}</span>
        </label>
      ))}
      <p className="text-xs text-gray-400">স্বপ্ন দেখা শর্ত নয় — মনের ঝোঁক ও পরিস্থিতির সহজ হওয়াই প্রধান ইঙ্গিত। (সূত্র: সহীহ বুখারী ১১৬২)</p>
    </div>
  )
}

/* 55 ── রমজান পরিকল্পনা ── */
export function RamadanPlan() {
  const [data, setData] = useLS<Record<string, boolean>>('mt6-ramadan', {})
  const kinds = ['রোযা', 'তারাবীহ', 'কুরআন']
  const toggle = (d: number, k: string) => { const key = d + ':' + k; setData({ ...data, [key]: !data[key] }) }
  const count = (k: string) => Array.from({ length: 30 }, (_, i) => data[(i + 1) + ':' + k]).filter(Boolean).length
  return (
    <div className={card}>
      <Result>{kinds.map(k => <Row key={k} k={k} v={bn(count(k)) + '/৩০'} bold={k === 'রোযা'} />)}</Result>
      <div className="grid grid-cols-6 gap-1.5">
        {Array.from({ length: 30 }, (_, i) => i + 1).map(d => (
          <div key={d} className="bg-slate-50 rounded-xl p-1.5 text-center">
            <p className="text-xs font-extrabold">{bn(d)}</p>
            {kinds.map(k => (
              <button key={k} onClick={() => toggle(d, k)} className={'block w-full text-[10px] font-bold rounded-md py-0.5 mt-1 ' + (data[d + ':' + k] ? 'text-white' : 'bg-white text-gray-400')} style={data[d + ':' + k] ? { background: VIOLET } : {}}>{k}</button>
            ))}
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-400">প্রতিদিনের রোযা, তারাবীহ ও কুরআন তিলাওয়াত শেষ হলে চাপ দিয়ে চিহ্নিত করুন।</p>
    </div>
  )
}

/* 56 ── আকীকার হিসাব ── */
export function Aqiqah() {
  const [gender, setGender] = useState<'boy' | 'girl'>('boy')
  const [price, setPrice] = useState('12000'); const [party, setParty] = useState('8000')
  const animals = gender === 'boy' ? 2 : 1
  const total = animals * (Number(price) || 0) + (Number(party) || 0)
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={gender === 'boy' ? btn : btnGhost} style={gender === 'boy' ? { background: VIOLET } : {}} onClick={() => setGender('boy')}>ছেলে সন্তান</button>
        <button className={gender === 'girl' ? btn : btnGhost} style={gender === 'girl' ? { background: VIOLET } : {}} onClick={() => setGender('girl')}>মেয়ে সন্তান</button>
      </div>
      <div className="grid grid-cols-2 gap-2"><Num label="প্রতি ছাগল/ভেড়ার দাম (৳)" v={price} set={setPrice} /><Num label="আপ্যায়ন ও অন্যান্য (৳)" v={party} set={setParty} /></div>
      <Result><Big>মোট আনুমানিক: {money(total)}</Big>
        <Row k="পশু লাগবে" v={bn(animals) + 'টি ছাগল/ভেড়া (বা সমমূল্যের অংশ)'} bold />
        <p className="text-xs text-gray-400 pt-1">সপ্তম দিনে আকীকা করা সুন্নত। গরুতে অংশ নেওয়ার বিধানে মতভেদ আছে — আলেমের পরামর্শ নিন।</p></Result>
    </div>
  )
}

/* 57 ── কাফফারার হিসাব ── */
export function Kaffara() {
  const [kind, setKind] = useState<'oath' | 'fast'>('oath')
  const [meal, setMeal] = useState('150')
  const people = kind === 'oath' ? 10 : 60
  return (
    <div className={card}>
      <div className="flex gap-2">
        <button className={kind === 'oath' ? btn : btnGhost} style={kind === 'oath' ? { background: VIOLET } : {}} onClick={() => setKind('oath')}>শপথ ভঙ্গের কাফফারা</button>
        <button className={kind === 'fast' ? btn : btnGhost} style={kind === 'fast' ? { background: VIOLET } : {}} onClick={() => setKind('fast')}>রোযার কাফফারা</button>
      </div>
      {kind === 'oath'
        ? <p className="text-sm text-gray-600">শপথ ভঙ্গের কাফফারা (সূরা মায়িদা ৫:৮৯): ১০ জন মিসকিনকে খাবার খাওয়ানো, অথবা তাদের পোশাক দেওয়া, অথবা একজন দাস মুক্ত করা। এগুলোর সামর্থ্য না থাকলে ৩ দিন রোযা।</p>
        : <p className="text-sm text-gray-600">ইচ্ছাকৃতভাবে রমজানের রোযা ভঙ্গের কাফফারা: ধারাবাহিক ২ মাস রোযা; সামর্থ্য না থাকলে ৬০ জন মিসকিনকে খাবার খাওয়ানো। (ক্রম অনুসরণ জরুরি — আলেমের পরামর্শ নিন।)</p>}
      <Num label="জনপ্রতি এক বেলা খাবারের খরচ (৳)" v={meal} set={setMeal} />
      <Result><Big>খাবার খাওয়ানোর খরচ: {money(people * (Number(meal) || 0) * (kind === 'fast' ? 2 : 1))}</Big>
        <Row k="মিসকিন সংখ্যা" v={bn(people) + ' জন'} />
        <p className="text-xs text-gray-400 pt-1">{kind === 'fast' ? 'রোযার কাফফারায় প্রতিজনকে দুই বেলা খাবার ধরা হয়েছে।' : ''} এটি শুধু খরচের ধারণা — বিধান যাচাইয়ে আলেমের পরামর্শ নিন।</p></Result>
    </div>
  )
}

/* ════════ ফোন ও সেন্সর ════════ */

/* 58 ── পর্দার মাপ ও PPI ── */
export function ScreenSize() {
  const [diag, setDiag] = useState('6.5'); const [w, setW] = useState('1080'); const [h, setH] = useState('2400')
  const D = Number(diag), W = Number(w), H = Number(h)
  const ppi = D > 0 ? Math.hypot(W, H) / D : 0
  const ratio = W > 0 && H > 0 ? H / W : 0
  const physW = D > 0 && ratio > 0 ? D / Math.sqrt(1 + ratio * ratio) * 2.54 : 0
  const physH = physW * ratio
  return (
    <div className={card}>
      <div className="grid grid-cols-3 gap-2"><Num label="স্ক্রিন (ইঞ্চি)" v={diag} set={setDiag} /><Num label="প্রস্থ (px)" v={w} set={setW} /><Num label="উচ্চতা (px)" v={h} set={setH} /></div>
      {ppi > 0 && <Result><Big>ঘনত্ব: {bn(Math.round(ppi))} PPI</Big>
        <Row k="আসল প্রস্থ" v={num2(physW) + ' সেমি'} /><Row k="আসল উচ্চতা" v={num2(physH) + ' সেমি'} />
        <Row k="অনুপাত" v={num2(ratio) + ' : ১'} /></Result>}
    </div>
  )
}

/* 59 ── দৃশ্যমান মেট্রোনোম (শব্দ ছাড়া) ── */
export function Metronome() {
  const [bpm, setBpm] = useState(60); const [on, setOn] = useState(false); const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => setBeat(b => b + 1), 60000 / bpm)
    return () => clearInterval(t)
  }, [on, bpm])
  return (
    <div className={card}>
      <div className="flex justify-center py-4">
        <div className="w-28 h-28 rounded-full transition-all duration-100" style={{ background: VIOLET, opacity: on ? (beat % 2 === 0 ? 1 : 0.35) : 0.25, transform: on && beat % 2 === 0 ? 'scale(1.08)' : 'scale(1)' }} />
      </div>
      <div><label className={lbl}>গতি: {bn(bpm)} BPM</label><input type="range" min={30} max={200} value={bpm} onChange={e => setBpm(Number(e.target.value))} className="w-full accent-violet-600" /></div>
      <button className={btn + ' w-full'} style={{ background: VIOLET }} onClick={() => setOn(!on)}>{on ? 'বন্ধ করুন' : 'চালু করুন'}</button>
      <p className="text-xs text-gray-400 text-center">কোনো শব্দ বাজে না — শুধু আলোর ঝলকানিতে তাল মেলান (তিলাওয়াত/গান অনুশীলনের জন্য)।</p>
    </div>
  )
}

/* 60 ── ডাটা খরচের খাতা ── */
export function DataUsageLog() {
  type E = { id: string; date: string; gb: number }
  const [list, setList] = useLS<E[]>('mt6-datausage', [])
  const [gb, setGb] = useState(''); const [pack, setPack] = useLS('mt6-datapack-size', '30')
  const add = () => { const v = Number(gb); if (!(v > 0)) return; const t = todayStr(); const ex = list.find(e => e.date === t); if (ex) setList(list.map(e => e.date === t ? { ...e, gb: e.gb + v } : e)); else setList([{ id: uid(), date: t, gb: v }, ...list]); setGb('') }
  const month = todayStr().slice(0, 7)
  const mTotal = list.filter(e => e.date.startsWith(month)).reduce((s, e) => s + e.gb, 0)
  return (
    <div className={card}>
      <div className="flex gap-2"><input className={inp} type="number" step="0.1" placeholder="আজ ব্যবহৃত ডাটা (GB)" value={gb} onChange={e => setGb(e.target.value)} /><button className={btn} style={{ background: VIOLET }} onClick={add}>যোগ</button></div>
      <Num label="মাসিক প্যাকের আকার (GB)" v={pack} set={setPack} />
      <Result><Big>এই মাসে ব্যবহার: {num2(mTotal)} GB</Big>
        <Row k="প্যাকের বাকি (আনুমানিক)" v={num2(Math.max(0, (Number(pack) || 0) - mTotal)) + ' GB'} bold /></Result>
      {list.slice(0, 7).map(e => <div key={e.id} className="flex justify-between text-sm border-b border-slate-50 py-1"><span>{bn(e.date)}</span><b>{num2(e.gb)} GB</b><button className="text-red-400" onClick={() => setList(list.filter(x => x.id !== e.id))}>✕</button></div>)}
      <p className="text-xs text-gray-400">ফোনের Settings → Data usage থেকে প্রতিদিনের ব্যবহার দেখে লিখুন।</p>
    </div>
  )
}

/* ════════ রেজিস্ট্রি (ষষ্ঠ ধাপ) ════════ */
export const MORE_TOOLS_6: MiniTool[] = [
  { key: 'probcalc', label: 'সম্ভাবনা হিসাব', section: 'ক্যালকুলেটর', Comp: ProbCalc },
  { key: 'lineareq', label: 'সরল সমীকরণ সমাধান', section: 'ক্যালকুলেটর', Comp: LinearEq },
  { key: 'chaptertrack', label: 'অধ্যায় ট্র্যাকার', section: 'পড়াশোনা', Comp: ChapterTrack },
  { key: 'mistakelog', label: 'ভুলের খাতা', section: 'পড়াশোনা', Comp: MistakeLog },
  { key: 'revisionplan', label: 'রিভিশন প্ল্যানার', section: 'পড়াশোনা', Comp: RevisionPlan },
  { key: 'pomolog', label: 'পোমোডোরো খাতা', section: 'পড়াশোনা', Comp: PomoLog },
  { key: 'readwpm', label: 'পড়ার গতি মাপা', section: 'পড়াশোনা', Comp: ReadWpm },
  { key: 'engvocab', label: 'ইংরেজি শব্দভাণ্ডার', section: 'পড়াশোনা', Comp: EngVocab },
  { key: 'bntyping', label: 'বাংলা টাইপিং অনুশীলন', section: 'পড়াশোনা', Comp: BnTyping },
  { key: 'arabictype', label: 'আরবি টাইপিং অনুশীলন', section: 'পড়াশোনা', Comp: ArabicType },
  { key: 'binaryquiz', label: 'বাইনারি অনুশীলন', section: 'পড়াশোনা', Comp: BinaryQuiz },
  { key: 'spelling', label: 'বানান অনুশীলন', section: 'পড়াশোনা', Comp: Spelling },
  { key: 'gkquiz', label: 'সাধারণ জ্ঞান কুইজ', section: 'পড়াশোনা', Comp: GkQuiz },
  { key: 'capquiz', label: 'দেশ-রাজধানী কুইজ', section: 'পড়াশোনা', Comp: CapQuiz },
  { key: 'formulas', label: 'গণিত সূত্রের তালিকা', section: 'পড়াশোনা', Comp: Formulas },
  { key: 'booklog', label: 'বই পড়ার অগ্রগতি', section: 'পড়াশোনা', Comp: BookLog },
  { key: 'tempfeel', label: 'তাপ অনুভূতি (হিট ইনডেক্স)', section: 'দৈনন্দিন', Comp: TempFeel },
  { key: 'uvguide', label: 'UV সূচক গাইড', section: 'দৈনন্দিন', Comp: UvGuide },
  { key: 'winddir', label: 'বাতাসের দিক বুঝুন', section: 'দৈনন্দিন', Comp: WindDir },
  { key: 'seasoninfo', label: 'ঋতুর তথ্য', section: 'দৈনন্দিন', Comp: SeasonInfo },
  { key: 'cropcal', label: 'ফসলের ক্যালেন্ডার', section: 'দৈনন্দিন', Comp: CropCal },
  { key: 'fishguide', label: 'মাছ ধরার ভালো সময়', section: 'দৈনন্দিন', Comp: FishGuide },
  { key: 'travelpack', label: 'ভ্রমণের প্যাকিং তালিকা', section: 'দৈনন্দিন', Comp: TravelPack },
  { key: 'menugen', label: 'সাপ্তাহিক খাবারের মেনু', section: 'দৈনন্দিন', Comp: MenuGen },
  { key: 'routineday', label: 'দৈনিক রুটিন তৈরি', section: 'দৈনন্দিন', Comp: RoutineDay },
  { key: 'guestfood', label: 'অতিথি আপ্যায়নের হিসাব', section: 'দৈনন্দিন', Comp: GuestFood },
  { key: 'expirylog', label: 'খাবারের মেয়াদ খাতা', section: 'দৈনন্দিন', Comp: ExpiryLog },
  { key: 'plantlog', label: 'গাছের যত্নের খাতা', section: 'দৈনন্দিন', Comp: PlantLog },
  { key: 'vehiclelog', label: 'গাড়ির কাগজের মেয়াদ', section: 'দৈনন্দিন', Comp: VehicleLog },
  { key: 'sudoku6', label: 'সুডোকু ৬×৬', section: 'খেলা ও মজা', Comp: Sudoku6 },
  { key: 'slidepuzzle', label: 'স্লাইডিং পাজল', section: 'খেলা ও মজা', Comp: SlidePuzzle },
  { key: 'simon', label: 'সাইমন স্মৃতি খেলা', section: 'খেলা ও মজা', Comp: SimonGame },
  { key: 'colormatch', label: 'রঙ মেলানো খেলা', section: 'খেলা ও মজা', Comp: ColorMatch },
  { key: 'mastermind', label: 'কোড ভাঙা খেলা', section: 'খেলা ও মজা', Comp: Mastermind },
  { key: 'wordhunt', label: 'শব্দ-শিকার', section: 'খেলা ও মজা', Comp: WordHunt },
  { key: 'mathrace', label: 'গণিত দৌড়', section: 'খেলা ও মজা', Comp: MathRace },
  { key: 'memorygrid', label: 'স্মৃতি গ্রিড', section: 'খেলা ও মজা', Comp: MemoryGrid },
  { key: 'mines', label: 'খনি খেলা', section: 'খেলা ও মজা', Comp: Mines },
  { key: 'hangman', label: 'শব্দ অনুমান (হ্যাংম্যান)', section: 'খেলা ও মজা', Comp: Hangman },
  { key: 'tfgame', label: 'সত্য-মিথ্যা খেলা', section: 'খেলা ও মজা', Comp: TfGame },
  { key: 'sequence', label: 'ধারাবাহিকতা খেলা', section: 'খেলা ও মজা', Comp: SeqGame },
  { key: 'nim', label: 'নিম খেলা', section: 'খেলা ও মজা', Comp: NimGame },
  { key: 'colorguess', label: 'রঙ অনুমান খেলা', section: 'খেলা ও মজা', Comp: ColorGuess },
  { key: 'duamemo', label: 'দোয়া মুখস্থ খাতা', section: 'ইসলামিক টুলস', Comp: DuaMemo },
  { key: 'khatamplan', label: 'কুরআন খতম পরিকল্পনা', section: 'ইসলামিক টুলস', Comp: KhatamPlan },
  { key: 'weeklyamol', label: 'সাপ্তাহিক আমল রিপোর্ট', section: 'ইসলামিক টুলস', Comp: WeeklyAmal },
  { key: 'zakatlist', label: 'যাকাতের সম্পদ তালিকা', section: 'ইসলামিক টুলস', Comp: ZakatList },
  { key: 'tasbihweek', label: 'সাপ্তাহিক তাসবীহ লক্ষ্য', section: 'ইসলামিক টুলস', Comp: TasbihWeek },
  { key: 'qazaplan', label: 'কাজা নামাজের পরিকল্পনা', section: 'ইসলামিক টুলস', Comp: QazaPlan },
  { key: 'fastlog', label: 'নফল রোযার খাতা', section: 'ইসলামিক টুলস', Comp: FastLog },
  { key: 'wudusteps', label: 'ওজুর ধাপসমূহ', section: 'ইসলামিক টুলস', Comp: WuduSteps },
  { key: 'janaza', label: 'জানাজার নামাজের নিয়ম', section: 'ইসলামিক টুলস', Comp: JanazaGuide },
  { key: 'umrahlist', label: 'উমরা সফরের চেকলিস্ট', section: 'ইসলামিক টুলস', Comp: UmrahList },
  { key: 'istikharah', label: 'ইস্তিখারার নিয়ম', section: 'ইসলামিক টুলস', Comp: Istikharah },
  { key: 'ramadanplan', label: 'রমজান পরিকল্পনা', section: 'ইসলামিক টুলস', Comp: RamadanPlan },
  { key: 'aqiqah', label: 'আকীকার হিসাব', section: 'ইসলামিক টুলস', Comp: Aqiqah },
  { key: 'kaffara', label: 'কাফফারার হিসাব', section: 'ইসলামিক টুলস', Comp: Kaffara },
  { key: 'screensize', label: 'পর্দার মাপ ও PPI', section: 'ফোন ও সেন্সর', Comp: ScreenSize },
  { key: 'metronome', label: 'দৃশ্যমান মেট্রোনোম', section: 'ফোন ও সেন্সর', Comp: Metronome },
  { key: 'datausagelog', label: 'ডাটা খরচের খাতা', section: 'ফোন ও সেন্সর', Comp: DataUsageLog },
]
