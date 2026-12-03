import React, { useEffect, useRef, useState } from 'react'
import { Archive, Download, RefreshCw, Trash2, Upload } from 'lucide-react'

type Snapshot = { id: string; at: number; data: Record<string, string> }

const uid = () => 'snap-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)

function collectLocal(): Record<string, string> {
  const out: Record<string, string> = {}
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) out[k] = localStorage.getItem(k) || '' } } catch {}
  return out
}
function downloadJson(name: string, obj: any) {
  try { const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000) } catch {}
}
function applyData(data: Record<string, string>) { try { Object.entries(data || {}).forEach(([k, v]) => { try { localStorage.setItem(k, String(v)) } catch {} }) } catch {} }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('backup-db', 1)
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error)
  })
}
async function snapAll(): Promise<Snapshot[]> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction('snapshots', 'readonly').objectStore('snapshots').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error) }) }
async function snapPut(s: Snapshot): Promise<void> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction('snapshots', 'readwrite').objectStore('snapshots').put(s); r.onsuccess = () => res(); r.onerror = () => rej(r.error) }) }
async function snapDel(id: string): Promise<void> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction('snapshots', 'readwrite').objectStore('snapshots').delete(id); r.onsuccess = () => res(); r.onerror = () => rej(r.error) }) }

export function BackupPanel() {
  const [msg, setMsg] = useState('')
  const [restored, setRestored] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const doDownload = () => {
    const d = new Date(); const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    downloadJson(`foundation-backup-${stamp}.json`, { app: 'foundation-backup', version: 1, exportedAt: new Date().toISOString(), data: { localStorage: collectLocal() } })
    setMsg('ব্যাকআপ ফাইল ডাউনলোড শুরু হয়েছে।')
  }

  const onRestoreFile = async (f: File | null) => {
    if (!f) return
    try {
      const parsed = JSON.parse(await f.text())
      const ls = parsed?.data?.localStorage
      if (!ls || typeof ls !== 'object') { setMsg('ফাইলটি সঠিক ব্যাকআপ ফাইল নয়।'); return }
      applyData(ls); setRestored(true); setMsg('ব্যাকআপ সফলভাবে ফিরিয়ে আনা হয়েছে।')
    } catch { setMsg('ফাইল পড়া যায়নি। সঠিক ব্যাকআপ ফাইল বেছে নিন।') }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="pl-card p-4 space-y-3">
      <h3 className="font-extrabold flex items-center gap-2"><Archive size={18} /> ডেটা ব্যাকআপ</h3>
      <p className="text-sm opacity-70">অ্যাপের এই ডিভাইসে থাকা সব লোকাল ডেটা (localStorage) একটি JSON ফাইলে ডাউনলোড করুন, অথবা আগের ব্যাকআপ ফিরিয়ে আনুন।</p>
      <div className="flex gap-2 flex-wrap">
        <button className="pl-btn pl-btn-primary" onClick={doDownload}><Download size={16} /> ব্যাকআপ ডাউনলোড</button>
        <label className="pl-btn pl-btn-ghost cursor-pointer"><Upload size={16} /> ব্যাকআপ ফিরিয়ে আনুন<input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={e => onRestoreFile(e.target.files?.[0] || null)} /></label>
        {restored && <button className="pl-btn pl-btn-primary" onClick={() => { try { location.reload() } catch {} }}><RefreshCw size={16} /> অ্যাপ রিলোড করুন</button>}
      </div>
      {msg && <p className="text-sm font-semibold">{msg}</p>}
    </div>
  )
}

export function AutoBackup() {
  const [snaps, setSnaps] = useState<Snapshot[]>([])
  const [msg, setMsg] = useState('')

  const load = async () => { try { const all = await snapAll(); setSnaps(all.sort((a, b) => b.at - a.at)) } catch { setSnaps([]) } }

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const last = Number(localStorage.getItem('auto-backup-last') || 0)
        if (!last || Date.now() - last > 7 * 86400000) {
          await snapPut({ id: uid(), at: Date.now(), data: collectLocal() })
          try { localStorage.setItem('auto-backup-last', String(Date.now())) } catch {}
          if (live) setMsg('স্বয়ংক্রিয় স্ন্যাপশট তৈরি হয়েছে।')
        }
      } catch {}
      if (live) load()
    })()
    return () => { live = false }
  }, [])

  const restore = (s: Snapshot) => { applyData(s.data); setMsg('স্ন্যাপশট ফিরিয়ে আনা হয়েছে। পরিবর্তন দেখতে অ্যাপ রিলোড করুন।') }
  const remove = async (s: Snapshot) => { try { await snapDel(s.id); await load() } catch {} }

  return (
    <div className="pl-card p-4 space-y-3">
      <h3 className="font-extrabold">স্বয়ংক্রিয় ব্যাকআপ (স্ন্যাপশট)</h3>
      <p className="text-xs opacity-70">সততার নোট: ব্রাউজার নিজে থেকে Downloads ফোল্ডারে ফাইল লিখতে পারে না — তাই স্ন্যাপশটগুলো অ্যাপের ভেতরেই (IndexedDB) থাকে; প্রয়োজনে এখান থেকে ডাউনলোড করে নিন। প্রতি ৭ দিনে একবার স্বয়ংক্রিয় স্ন্যাপশট তৈরি হয়।</p>
      {msg && <p className="text-sm font-semibold">{msg}</p>}
      <div className="space-y-2">
        {snaps.length === 0 && <p className="text-sm opacity-70">এখনো কোনো স্ন্যাপশট নেই।</p>}
        {snaps.map(s => (
          <div key={s.id} className="flex items-center gap-2 flex-wrap border-b border-black/5 pb-2">
            <span className="flex-1 min-w-[150px] text-sm"><span className="font-bold block">{new Date(s.at).toLocaleString('bn-BD')}</span><span className="opacity-60">আকার প্রায় {(JSON.stringify(s.data).length / 1024).toFixed(1)} KB • {Object.keys(s.data).length}টি কী</span></span>
            <button className="pl-btn pl-btn-ghost" onClick={() => downloadJson(`foundation-snapshot-${new Date(s.at).toISOString().slice(0, 10)}.json`, { app: 'foundation-backup', version: 1, exportedAt: new Date(s.at).toISOString(), data: { localStorage: s.data } })}><Download size={15} /> ডাউনলোড</button>
            <button className="pl-btn pl-btn-ghost" onClick={() => restore(s)}><RefreshCw size={15} /> ফিরিয়ে আনুন</button>
            <button className="pl-btn pl-btn-ghost" onClick={() => remove(s)}><Trash2 size={15} /> মুছুন</button>
          </div>
        ))}
      </div>
    </div>
  )
}
