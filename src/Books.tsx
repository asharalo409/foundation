import { useEffect, useRef, useState } from 'react'
import { bn, card, VIOLET } from './MiniTools'
import type { MiniTool } from './MiniTools'
import { BOOKS } from './booksData'
import type { Book } from './booksData'

/* কিতাবখানা — archive.org-এর উন্মুক্ত সংগ্রহ থেকে যাচাই করা বই।
   ডাউনলোড: archive.org সরাসরি CORS দেয় না — প্রথমে সরাসরি fetch,
   ব্যর্থ হলে নিজস্ব সার্ভারের /api/book প্রক্সি। ফাইল IndexedDB-তে
   থাকে (বড় বাইনারির জন্য Cache Storage-এর চেয়ে নির্ভরযোগ্য) —
   একবার নামালে অফলাইনে অ্যাপের ভেতরেই পড়া যায়।
   রিডার: বান্ডল করা pdf.js (pdfjs-dist) — পেজ canvas-এ রেন্ডার হয়,
   তাই Android WebView-তেও কাজ করে, ইন্টারনেট ছাড়াই। */

const META_KEY = 'books-meta-v1'
type SavedMeta = Record<string, { size: number; savedAt: number; title: string }>
const getMeta = (): SavedMeta => { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') } catch { return {} } }
const setMeta = (m: SavedMeta) => { try { localStorage.setItem(META_KEY, JSON.stringify(m)) } catch {} }
const fmtMB = (b: number) => bn((b / 1048576).toFixed(1)) + ' MB'

/* ── IndexedDB (বইয়ের ব্লব) ── */
const DB_NAME = 'books-db', STORE = 'books'
function idbOpen(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1)
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE) }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function idbPut(id: string, blob: Blob) {
  const db = await idbOpen()
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(blob, id)
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error)
  })
}
async function idbGet(id: string): Promise<Blob | null> {
  const db = await idbOpen()
  return new Promise((res, rej) => {
    const rq = db.transaction(STORE, 'readonly').objectStore(STORE).get(id)
    rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error)
  })
}
async function idbDel(id: string) {
  const db = await idbOpen()
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error)
  })
}

async function fetchBook(book: Book, onPct: (p: number) => void): Promise<Blob> {
  let res: Response | null = null
  try { res = await fetch(book.url); if (!res.ok) res = null } catch { res = null }
  if (!res) {
    res = await fetch('/api/book?id=' + encodeURIComponent(book.id))
    if (!res.ok) throw new Error('dl')
  }
  const total = Number(res.headers.get('Content-Length') || 0) || book.size
  if (!res.body) return await res.blob()
  const reader = res.body.getReader()
  const chunks: BlobPart[] = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value); got += value.length
    if (total > 0) onPct(Math.min(99, Math.round(got / total * 100)))
  }
  onPct(100)
  return new Blob(chunks, { type: 'application/pdf' })
}

/* ── PDF রিডার (pdf.js, বান্ডল করা) ── */
function Reader({ book, blob, onClose }: { book: Book; blob: Blob; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const docRef = useRef<any>(null)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)
  const [zoom, setZoom] = useState(1.4)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    let dead = false
    ;(async () => {
      try {
        const pdfjs: any = await import('pdfjs-dist')
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
        const buf = await blob.arrayBuffer()
        const doc = await pdfjs.getDocument({ data: buf }).promise
        if (dead) { doc.destroy(); return }
        docRef.current = doc
        setPages(doc.numPages)
        setBusy(false)
      } catch { if (!dead) { setErr('বইটি খোলা যায়নি — ফাইলটি মুছে আবার ডাউনলোড করে দেখুন।'); setBusy(false) } }
    })()
    return () => { dead = true; try { docRef.current?.destroy() } catch {} }
  }, [blob])

  useEffect(() => {
    const doc = docRef.current, cv = canvasRef.current
    if (!doc || !cv || pages === 0) return
    let dead = false
    ;(async () => {
      setBusy(true)
      try {
        const pg = await doc.getPage(page)
        const vp = pg.getViewport({ scale: zoom })
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr)
        cv.style.width = Math.floor(vp.width) + 'px'; cv.style.height = Math.floor(vp.height) + 'px'
        const cx = cv.getContext('2d')
        if (cx) await pg.render({ canvasContext: cx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined }).promise
      } catch {}
      if (!dead) setBusy(false)
    })()
    return () => { dead = true }
  }, [page, zoom, pages])

  const goto = (p: number) => setPage(Math.max(1, Math.min(pages || 1, p)))
  return (
    <div className="fixed inset-0 z-[70] flex flex-col" style={{ background: '#17102b' }}>
      <div className="flex items-center gap-2 px-3 py-2.5 text-white">
        <button onClick={onClose} className="w-9 h-9 rounded-full bg-white/15 text-lg shrink-0" aria-label="বন্ধ">✕</button>
        <p className="flex-1 min-w-0 font-bold text-sm truncate">{book.title}</p>
        <span className="text-xs bg-white/15 rounded-full px-2.5 py-1 shrink-0">{bn(page)} / {bn(pages)}</span>
      </div>
      <div className="flex-1 overflow-auto flex items-start justify-center py-3 px-2">
        {err ? <p className="text-red-300 text-sm p-6 text-center">{err}</p>
          : busy && pages === 0 ? <p className="text-white/70 text-sm p-6">বই খোলা হচ্ছে…</p>
            : <canvas ref={canvasRef} className="rounded-lg shadow-2xl bg-white max-w-full" style={{ height: 'auto' }} />}
      </div>
      <div className="flex items-center justify-center gap-2 px-3 py-3 text-white">
        <button className="px-4 py-2.5 rounded-xl bg-white/15 font-bold text-sm disabled:opacity-40" disabled={page <= 1} onClick={() => goto(page - 1)}>‹ আগের পৃষ্ঠা</button>
        <button className="w-10 h-10 rounded-xl bg-white/15 font-extrabold" onClick={() => setZoom(z => Math.max(0.8, +(z - 0.3).toFixed(2)))}>−</button>
        <span className="text-xs w-12 text-center">{bn(Math.round(zoom / 1.4 * 100))}%</span>
        <button className="w-10 h-10 rounded-xl bg-white/15 font-extrabold" onClick={() => setZoom(z => Math.min(3, +(z + 0.3).toFixed(2)))}>+</button>
        <button className="px-4 py-2.5 rounded-xl bg-white/15 font-bold text-sm disabled:opacity-40" disabled={page >= pages} onClick={() => goto(page + 1)}>পরের পৃষ্ঠা ›</button>
      </div>
    </div>
  )
}

/* ── মূল ভিউ ── */
export default function Books() {
  const [saved, setSaved] = useState<SavedMeta>(() => getMeta())
  const [prog, setProg] = useState<Record<string, number>>({})
  const [reading, setReading] = useState<{ book: Book; blob: Blob } | null>(null)
  const [note, setNote] = useState('')
  const totalSaved = Object.values(saved).reduce((t, x) => t + x.size, 0)

  const download = async (book: Book) => {
    if (prog[book.id] != null) return
    setProg(p => ({ ...p, [book.id]: 0 })); setNote('')
    try {
      const blob = await fetchBook(book, pct => setProg(p => ({ ...p, [book.id]: pct })))
      await idbPut(book.id, blob)
      const m = { ...getMeta(), [book.id]: { size: blob.size, savedAt: Date.now(), title: book.title } }
      setMeta(m); setSaved(m)
    } catch {
      setNote('"' + book.title + '" ডাউনলোড হয়নি — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')
    }
    setProg(p => { const n = { ...p }; delete n[book.id]; return n })
  }
  const remove = async (book: Book) => {
    await idbDel(book.id).catch(() => {})
    const m = { ...getMeta() }; delete m[book.id]
    setMeta(m); setSaved(m)
  }
  const read = async (book: Book) => {
    setNote('')
    const blob = await idbGet(book.id).catch(() => null)
    if (blob) setReading({ book, blob })
    else setNote('ফাইলটি পাওয়া যাচ্ছে না — মুছে আবার ডাউনলোড করুন।')
  }

  const savedBooks = BOOKS.filter(b => saved[b.id])
  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="font-extrabold">📚 কিতাবখানা</p>
        <p className="text-sm text-gray-500">বিখ্যাত ইসলামি বই — সবই উন্মুক্ত সংগ্রহ (archive.org) থেকে যাচাই করে দেওয়া। বইয়ের ফাইল বড় ({bn('5')}–{bn('31')} MB), তাই <b>প্রথমবার ডাউনলোডে ইন্টারনেট লাগবে</b>; একবার নামলে বইটি এই ফোনে থেকে যাবে এবং <b>ইন্টারনেট ছাড়াই অ্যাপের ভেতরে পড়া যাবে</b>।</p>
        {note && <p className="text-sm font-semibold text-red-500">{note}</p>}
      </div>

      {savedBooks.length > 0 && (
        <div className={card}>
          <div className="flex items-center justify-between">
            <p className="font-extrabold">ডাউনলোড করা বই</p>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: '#6349EB14', color: VIOLET }}>{bn(savedBooks.length)}টি · মোট {fmtMB(totalSaved)}</span>
          </div>
          {savedBooks.map(b => (
            <div key={b.id} className="flex items-center gap-3 border border-slate-100 rounded-2xl px-3 py-2.5">
              <span className="text-2xl">📖</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm truncate">{b.title}</p>
                <p className="text-xs text-gray-500">{fmtMB(saved[b.id].size)} · {new Date(saved[b.id].savedAt).toLocaleDateString('bn-BD')} এ নামানো</p>
              </div>
              <button className="px-3.5 py-2 rounded-xl text-white text-sm font-bold shrink-0" style={{ background: VIOLET }} onClick={() => read(b)}>পড়ুন</button>
              <button className="px-3 py-2 rounded-xl border text-sm font-bold text-red-500 shrink-0" onClick={() => remove(b)}>মুছুন</button>
            </div>
          ))}
        </div>
      )}

      <div className={card}>
        <p className="font-extrabold">সব বই</p>
        {BOOKS.map(b => {
          const isSaved = !!saved[b.id]
          const p = prog[b.id]
          return (
            <div key={b.id} className="flex items-center gap-3 border border-slate-100 rounded-2xl px-3 py-3">
              <span className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-xl" style={{ background: '#05966914' }}>📕</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm leading-snug">{b.title}</p>
                <p className="text-xs text-gray-500 truncate">{b.author}</p>
                <p className="text-[11px] text-gray-400">{b.cat} · {b.lang} · {fmtMB(b.size)}</p>
                {p != null && (
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden max-w-[220px]">
                    <div className="h-full rounded-full" style={{ width: p + '%', background: VIOLET }} />
                  </div>
                )}
              </div>
              {p != null
                ? <span className="text-sm font-extrabold shrink-0" style={{ color: VIOLET }}>{bn(p)}%</span>
                : isSaved
                  ? <button className="px-3.5 py-2 rounded-xl text-white text-sm font-bold shrink-0" style={{ background: VIOLET }} onClick={() => read(b)}>পড়ুন</button>
                  : <button className="px-3.5 py-2 rounded-xl text-white text-sm font-bold shrink-0" style={{ background: '#059669' }} onClick={() => download(b)}>⬇ নামান</button>}
            </div>
          )
        })}
        <p className="text-[11px] text-gray-400">সূত্র: archive.org উন্মুক্ত সংগ্রহ — প্রতিটি ফাইল যাচাই করে তালিকায় দেওয়া হয়েছে। জায়গা বাঁচাতে যেকোনো বই "ডাউনলোড করা বই" থেকে মুছে ফেলা যায়।</p>
      </div>

      {reading && <Reader book={reading.book} blob={reading.blob} onClose={() => setReading(null)} />}
    </div>
  )
}

export const BOOK_TOOL: MiniTool = { key: 'books', label: 'কিতাবখানা', section: 'ইসলামিক টুলস', Comp: Books }
