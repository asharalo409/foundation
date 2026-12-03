import { useEffect, useRef, useState } from 'react'
import { SURAHS } from './hafeziIndex'
import { bn } from './MiniTools'

/* কুরআন তেলাওয়াত — Islamic Network CDN-এর ফ্রি সূরা অডিও।
   যাচাই করা কারী সংস্করণ: husary/mahermuaiqly/ahmedajamy/hudhaify/saoodalshuraym
   এই CDN-এ 403 দিচ্ছে, তাই যাঁদের ফাইল সত্যিই পাওয়া যাচ্ছে তাঁদের দেওয়া হলো।
   ডাউনলোড: CDN সরাসরি CORS দেয় না — প্রথমে সরাসরি fetch, ব্যর্থ হলে
   নিজস্ব সার্ভারের /api/qaudio প্রক্সি দিয়ে আনা হয়। ডাউনলোড করা ফাইল
   Cache Storage ('quran-audio-v1')-এ থাকে, ফলে পরে ইন্টারনেট ছাড়াই বাজে। */

export type Qari = { edition: string; name: string; en: string }
export const QARIS: Qari[] = [
  { edition: 'ar.alafasy', name: 'মিশারি রাশিদ আল-আফাসি', en: 'Mishary Rashid Alafasy' },
  { edition: 'ar.abdulbasitmurattal', name: 'আব্দুল বাসিত আব্দুস সামাদ', en: 'Abdul Basit (Murattal)' },
  { edition: 'ar.abdullahawadaljuhani', name: 'আব্দুল্লাহ আওয়াদ আল-জুহানি', en: 'Abdullah Awad Al-Juhani' },
  { edition: 'ar.abdullahbasfar', name: 'আব্দুল্লাহ বাসফার', en: 'Abdullah Basfar' },
  { edition: 'ar.azizalili', name: 'আজিজ আলিলি', en: 'Aziz Alili' },
]
const CACHE_NAME = 'quran-audio-v1'
const META_KEY = 'tilawat-meta-v1'
const surahUrl = (edition: string, n: number) => `https://cdn.islamic.network/quran/audio-surah/128/${edition}/${n}.mp3`
const qariName = (ed: string) => QARIS.find(q => q.edition === ed)?.name || ed

type Meta = Record<string, { size: number; ts: number }>
const getMeta = (): Meta => { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') } catch { return {} } }
const setMeta = (m: Meta) => { try { localStorage.setItem(META_KEY, JSON.stringify(m)) } catch {} }
const fmtTime = (s: number) => { if (!isFinite(s) || s < 0) s = 0; const m = Math.floor(s / 60), ss = Math.floor(s % 60); return bn(String(m).padStart(2, '0')) + ':' + bn(String(ss).padStart(2, '0')) }
const fmtMB = (b: number) => bn((b / 1048576).toFixed(1)) + ' MB'

async function fetchAudio(edition: string, n: number, onPct: (p: number) => void): Promise<Blob> {
  const url = surahUrl(edition, n)
  let res: Response | null = null
  try { res = await fetch(url) ; if (!res.ok) res = null } catch { res = null }
  if (!res) {
    res = await fetch(`/api/qaudio?e=${encodeURIComponent(edition)}&s=${n}`)
    if (!res.ok) throw new Error('dl')
  }
  const total = Number(res.headers.get('Content-Length') || 0)
  if (!res.body || !total) return await res.blob()
  const reader = res.body.getReader(); const chunks: BlobPart[] = []; let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value as BlobPart); got += value.length
    onPct(Math.min(99, Math.round(got / total * 100)))
  }
  onPct(100)
  return new Blob(chunks, { type: 'audio/mpeg' })
}

export default function Tilawat() {
  const [qari, setQari] = useState(QARIS[0].edition)
  const [q, setQ] = useState('')
  const [cur, setCur] = useState<number | null>(null) // চলমান সূরা নম্বর
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0); const [dur, setDur] = useState(0)
  const [msg, setMsg] = useState('')
  const [dlProg, setDlProg] = useState<Record<string, number>>({})
  const [cached, setCached] = useState<{ edition: string; n: number; size: number }[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objUrl = useRef<string>('')
  const wantPlay = useRef(false)

  async function refreshCached() {
    try {
      const c = await caches.open(CACHE_NAME)
      const keys = await c.keys()
      const meta = getMeta()
      const list: { edition: string; n: number; size: number }[] = []
      for (const req of keys) {
        const m = /audio-surah\/128\/([^/]+)\/(\d+)\.mp3/.exec(req.url)
        if (m) list.push({ edition: m[1], n: Number(m[2]), size: meta[`${m[1]}/${m[2]}`]?.size || 0 })
      }
      list.sort((a, b) => a.edition.localeCompare(b.edition) || a.n - b.n)
      setCached(list)
    } catch { setCached([]) }
  }
  useEffect(() => { refreshCached() }, [])
  useEffect(() => () => { if (objUrl.current) URL.revokeObjectURL(objUrl.current) }, [])

  const isCached = (edition: string, n: number) => cached.some(c => c.edition === edition && c.n === n)

  async function playSurah(n: number, edition: string, autoplay = true) {
    const a = audioRef.current; if (!a) return
    setMsg('')
    wantPlay.current = autoplay
    setCur(n)
    if (objUrl.current) { URL.revokeObjectURL(objUrl.current); objUrl.current = '' }
    const url = surahUrl(edition, n)
    let src = url
    try {
      const c = await caches.open(CACHE_NAME)
      const hit = await c.match(url)
      if (hit) { const blob = await hit.blob(); objUrl.current = URL.createObjectURL(blob); src = objUrl.current }
    } catch {}
    if (src === url && !navigator.onLine) {
      setMsg('আপনি এখন অফলাইনে আছেন আর এই সূরাটি ডাউনলোড করা নেই — ইন্টারনেট চালু করে আবার চেষ্টা করুন, অথবা নিচের "ডাউনলোড করা তেলাওয়াত" থেকে শুনুন।')
      setPlaying(false)
      return
    }
    a.src = src
    a.load()
    if (autoplay) { try { await a.play() } catch { setPlaying(false) } }
  }

  function toggle() {
    const a = audioRef.current; if (!a || cur == null) return
    if (a.paused) { a.play().catch(() => {}) } else a.pause()
  }
  function step(d: number) {
    if (cur == null) return
    const n = Math.min(114, Math.max(1, cur + d))
    if (n !== cur) playSurah(n, qari)
  }
  function switchQari(ed: string) {
    setQari(ed)
    if (cur != null) {
      const a = audioRef.current
      const t = a ? a.currentTime : 0
      const wasPlaying = a ? !a.paused : false
      playSurah(cur, ed, wasPlaying).then(() => { const aa = audioRef.current; if (aa && t > 0) { try { aa.currentTime = t } catch {} } })
    }
  }

  async function download(n: number) {
    const key = `${qari}/${n}`
    if (dlProg[key] != null || isCached(qari, n)) return
    setMsg(''); setDlProg(p => ({ ...p, [key]: 0 }))
    try {
      const blob = await fetchAudio(qari, n, p => setDlProg(prev => ({ ...prev, [key]: p })))
      const a = document.createElement('a')
      const obj = URL.createObjectURL(blob)
      a.href = obj; a.download = `tilawat-${qari}-${n}.mp3`; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(obj), 5000)
      try {
        const c = await caches.open(CACHE_NAME)
        await c.put(surahUrl(qari, n), new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }))
        const meta = getMeta(); meta[key] = { size: blob.size, ts: Date.now() }; setMeta(meta)
      } catch {}
      await refreshCached()
    } catch {
      setMsg(!navigator.onLine ? 'ডাউনলোড হয়নি — ইন্টারনেট সংযোগ নেই।' : 'ডাউনলোড ব্যর্থ হয়েছে — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')
    } finally {
      setDlProg(p => { const x = { ...p }; delete x[key]; return x })
    }
  }

  async function removeCached(edition: string, n: number) {
    try { const c = await caches.open(CACHE_NAME); await c.delete(surahUrl(edition, n)) } catch {}
    const meta = getMeta(); delete meta[`${edition}/${n}`]; setMeta(meta)
    refreshCached()
  }

  const list = q.trim() ? SURAHS.filter(s => s.name.includes(q.trim()) || s.mean.includes(q.trim()) || String(s.n) === q.trim()) : SURAHS
  const totalSize = cached.reduce((s, c) => s + c.size, 0)
  const curSurah = cur != null ? SURAHS[cur - 1] : null

  return (
    <div className="space-y-4">
      <audio ref={audioRef}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={e => setPos(e.currentTarget.currentTime)}
        onLoadedMetadata={e => setDur(e.currentTarget.duration)}
        onEnded={() => { if (cur != null && cur < 114) playSurah(cur + 1, qari) }}
        onError={() => { if (cur != null && !isCached(qari, cur)) { setPlaying(false); setMsg(!navigator.onLine ? 'অফলাইনে এই সূরাটি চালানো যাচ্ছে না — এটি ডাউনলোড করা নেই।' : 'অডিও লোড হয়নি — সংযোগ দেখে আবার চেষ্টা করুন।') } }}
      />

      {/* কারী বাছাই */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <label className="block text-xs font-bold text-gray-500">কারী (কণ্ঠ) বাছুন</label>
        <div className="flex gap-2 flex-wrap">
          {QARIS.map(x => (
            <button key={x.edition} type="button" onClick={() => switchQari(x.edition)}
              className="px-3 py-2 rounded-full text-[13px] font-bold border"
              style={qari === x.edition ? { background: '#059669', color: '#fff', borderColor: '#059669' } : { color: '#059669' }}>
              {x.name}
            </button>))}
        </div>
        <p className="text-[11px] text-gray-400">হুসারি, মাহের আল-মুয়াইকলি ও আজামির ফাইল এই ফ্রি CDN-এ এখন পাওয়া যাচ্ছে না (সার্ভার 403 দিচ্ছে) — তাই যাঁদের তেলাওয়াত যাচাই করে পাওয়া গেছে তাঁদেরই দেওয়া হলো।</p>
      </div>

      {/* প্লেয়ার — স্ক্রলে আটকে থাকে, বাজনা থামে না */}
      {cur != null && curSurah && (
        <div className="sticky top-2 z-20 rounded-2xl p-4 text-white shadow-lg" style={{ background: 'linear-gradient(140deg,#047857,#059669 55%,#0d9488)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-extrabold truncate">{bn(cur)}．{curSurah.name}</p>
              <p className="text-xs opacity-85 truncate">{qariName(qari)} · {curSurah.mean} · {bn(curSurah.ayahs)} আয়াত</p>
            </div>
            {isCached(qari, cur) && <span className="text-[10px] font-bold bg-white/20 rounded-full px-2 py-1 shrink-0">অফলাইনে সংরক্ষিত</span>}
          </div>
          <input type="range" min={0} max={dur || 0} step={0.5} value={Math.min(pos, dur || 0)}
            onChange={e => { const a = audioRef.current; if (a) a.currentTime = Number(e.target.value) }}
            className="w-full accent-white mt-2" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono">{fmtTime(pos)} / {fmtTime(dur)}</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => step(-1)} className="w-10 h-10 rounded-full bg-white/15 text-lg" aria-label="আগের সূরা">⏮</button>
              <button type="button" onClick={toggle} className="w-12 h-12 rounded-full bg-white text-emerald-700 text-xl shadow" aria-label="চালান/থামান">{playing ? '⏸' : '▶'}</button>
              <button type="button" onClick={() => step(1)} className="w-10 h-10 rounded-full bg-white/15 text-lg" aria-label="পরের সূরা">⏭</button>
            </div>
            <button type="button" onClick={() => download(cur)} disabled={isCached(qari, cur)}
              className="text-xs font-bold bg-white/15 rounded-full px-3 py-2 disabled:opacity-50">
              {dlProg[`${qari}/${cur}`] != null ? `⬇ ${bn(dlProg[`${qari}/${cur}`])}%` : isCached(qari, cur) ? '✓ আছে' : '⬇ ডাউনলোড'}
            </button>
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{msg}</p>}

      <p className="text-[12px] text-gray-500 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
        প্রতিটি সূরার ফাইল কয়েক MB হতে পারে। ডাউনলোডে একবার ইন্টারনেট লাগে — এরপর সেই সূরা ইন্টারনেট ছাড়াই ফোন থেকে বাজবে, আর ফাইলটি ফোনের ডাউনলোডেও সেভ হবে।
      </p>

      {/* সূরার তালিকা */}
      <input className="w-full border border-slate-300 rounded-full px-4 py-3 bg-white outline-none focus:border-emerald-500 text-sm shadow-sm"
        value={q} onChange={e => setQ(e.target.value)} placeholder="সূরা খুঁজুন — নাম বা নম্বর" />
      <div className="space-y-1.5">
        {list.map(s => {
          const isCur = cur === s.n
          const dl = dlProg[`${qari}/${s.n}`]
          const has = isCached(qari, s.n)
          return (
            <div key={s.n} className={'flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 shadow-sm border ' + (isCur ? 'border-emerald-400' : 'border-transparent')}>
              <button type="button" className="flex-1 flex items-center gap-3 text-left min-w-0" onClick={() => isCur ? toggle() : playSurah(s.n, qari)}>
                <span className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-extrabold shrink-0" style={{ background: isCur ? '#059669' : '#94a3b8' }}>
                  {isCur && playing ? '⏸' : bn(s.n)}
                </span>
                <span className="min-w-0">
                  <b className="block text-sm truncate">{s.name}</b>
                  <span className="block text-[11px] text-gray-400 truncate">{s.mean} · {bn(s.ayahs)} আয়াত · {s.madani ? 'মাদানী' : 'মাক্কী'}</span>
                </span>
              </button>
              {has && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 rounded-full px-2 py-1 shrink-0">অফলাইন ✓</span>}
              <button type="button" disabled={has || dl != null} onClick={() => download(s.n)}
                className="shrink-0 text-xs font-bold px-3 py-2 rounded-full border disabled:opacity-50" style={{ color: '#059669', borderColor: '#05966955' }}>
                {dl != null ? bn(dl) + '%' : has ? 'আছে' : '⬇'}
              </button>
            </div>
          )
        })}
        {!list.length && <p className="text-center text-sm text-gray-400 py-4">এই নামে কোনো সূরা পাওয়া যায়নি।</p>}
      </div>

      {/* ডাউনলোড করা তেলাওয়াত */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <h3 className="font-extrabold text-[15px]">ডাউনলোড করা তেলাওয়াত {cached.length > 0 && <span className="text-xs text-gray-400 font-bold">· মোট প্রায় {fmtMB(totalSize)}</span>}</h3>
        {!cached.length && <p className="text-sm text-gray-400">এখনো কিছু ডাউনলোড হয়নি — সূরার পাশের ⬇ বোতামে চাপ দিন।</p>}
        {QARIS.filter(x => cached.some(c => c.edition === x.edition)).map(x => (
          <div key={x.edition} className="space-y-1">
            <p className="text-xs font-bold text-gray-400 pt-1">{x.name}</p>
            {cached.filter(c => c.edition === x.edition).map(c => (
              <div key={c.n} className="flex items-center gap-2 border-b border-slate-50 py-1.5">
                <button type="button" className="flex-1 text-left text-sm font-semibold" onClick={() => { if (qari !== c.edition) setQari(c.edition); playSurah(c.n, c.edition) }}>
                  ▶ {bn(c.n)}．{SURAHS[c.n - 1]?.name} {c.size ? <span className="text-[11px] text-gray-400">({fmtMB(c.size)})</span> : null}
                </button>
                <button type="button" className="text-red-500 text-xs font-bold px-2 py-1" onClick={() => removeCached(c.edition, c.n)}>মুছুন</button>
              </div>))}
          </div>))}
      </div>
    </div>
  )
}
