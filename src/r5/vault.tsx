import React, { useEffect, useRef, useState } from 'react'
import { Download, Eye, FileText, Lock, Trash2, Upload, X } from 'lucide-react'
import { getAppLockConfig, verifyAppLockPin } from '../appLock'

type Member = { id: string; full_name: string }
type Doc = { id: string; title: string; category: string; blob: Blob; type: string; size: number; addedAt: number }

const CATEGORIES = ['জাতীয় পরিচয়পত্র', 'সার্টিফিকেট', 'জমির কাগজ', 'রসিদ', 'অন্যান্য']
const uid = () => 'doc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('vault-db', 1)
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function idbAll(): Promise<Doc[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => { const r = db.transaction('docs', 'readonly').objectStore('docs').getAll(); r.onsuccess = () => resolve(r.result || []); r.onerror = () => reject(r.error) })
}
async function idbPut(doc: Doc): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => { const r = db.transaction('docs', 'readwrite').objectStore('docs').put(doc); r.onsuccess = () => resolve(); r.onerror = () => reject(r.error) })
}
async function idbDel(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => { const r = db.transaction('docs', 'readwrite').objectStore('docs').delete(id); r.onsuccess = () => resolve(); r.onerror = () => reject(r.error) })
}
const fmtSize = (n: number) => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'

export default function DocVault({ member }: { member: Member | null }) {
  const [locked, setLocked] = useState<boolean>(() => { try { return !!getAppLockConfig().enabled } catch { return false } })
  const [pin, setPin] = useState('')
  const [pinErr, setPinErr] = useState('')
  const [docs, setDocs] = useState<Doc[]>([])
  const [category, setCategory] = useState(CATEGORIES[0])
  const [title, setTitle] = useState('')
  const [viewUrl, setViewUrl] = useState<string | null>(null)
  const [viewType, setViewType] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const load = async () => { try { const all = await idbAll(); setDocs(all.sort((a, b) => b.addedAt - a.addedAt)) } catch { setDocs([]) } }
  useEffect(() => { if (!locked) load() }, [locked])
  useEffect(() => () => { if (viewUrl) try { URL.revokeObjectURL(viewUrl) } catch {} }, [viewUrl])

  const unlock = async () => {
    setPinErr('')
    try { const ok = await verifyAppLockPin(pin); if (ok) { setLocked(false); setPin('') } else setPinErr('পিন সঠিক নয়। আবার চেষ্টা করুন।') }
    catch { setPinErr('যাচাই করা যায়নি। আবার চেষ্টা করুন।') }
  }

  const onFile = async (f: File | null) => {
    if (!f) return
    const doc: Doc = { id: uid(), title: title.trim() || f.name, category, blob: f, type: f.type, size: f.size, addedAt: Date.now() }
    try { await idbPut(doc); setTitle(''); await load() } catch {}
    if (fileRef.current) fileRef.current.value = ''
  }

  const view = (d: Doc) => { try { setViewType(d.type); setViewUrl(URL.createObjectURL(d.blob)) } catch {} }
  const download = (d: Doc) => { try { const u = URL.createObjectURL(d.blob); const a = document.createElement('a'); a.href = u; a.download = d.title; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000) } catch {} }
  const remove = async (d: Doc) => { try { await idbDel(d.id); await load() } catch {} }

  if (locked) {
    return (
      <div className="pl-card p-5 max-w-sm mx-auto text-center space-y-3">
        <Lock size={30} className="mx-auto" />
        <h3 className="font-extrabold">নথি ভল্ট লক করা আছে</h3>
        <p className="text-sm opacity-70">নথি দেখতে অ্যাপ লকের পিন দিন।</p>
        <input className="pl-input text-center" type="password" inputMode="numeric" placeholder="পিন" value={pin} onChange={e => setPin(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') unlock() }} />
        {pinErr && <p className="text-sm text-red-600 font-semibold">{pinErr}</p>}
        <button className="pl-btn pl-btn-primary w-full" onClick={unlock}>যাচাই করুন</button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="pl-card p-4 space-y-3">
        <h3 className="font-extrabold flex items-center gap-2"><FileText size={18} /> আমার নথি ভল্ট {member ? <span className="pl-badge">{member.full_name}</span> : null}</h3>
        <p className="text-xs opacity-70">সতর্কতা: নথিগুলো শুধু এই ডিভাইসের ব্রাউজার স্টোরেজে (IndexedDB) থাকে — অন্য ডিভাইসে দেখা যাবে না, ব্রাউজারের ডেটা মুছলে নথিও মুছে যাবে। গুরুত্বপূর্ণ নথির আলাদা কপি রাখুন।</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <input className="pl-input" placeholder="নথির নাম (ঐচ্ছিক)" value={title} onChange={e => setTitle(e.target.value)} />
          <select className="pl-input" value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select>
        </div>
        <label className="pl-btn pl-btn-primary cursor-pointer"><Upload size={16} /> নথি আপলোড করুন
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={e => onFile(e.target.files?.[0] || null)} />
        </label>
      </div>

      <div className="space-y-2">
        {docs.length === 0 && <div className="pl-card p-4 text-sm opacity-70">এখনো কোনো নথি যোগ করা হয়নি।</div>}
        {docs.map(d => (
          <div key={d.id} className="pl-card p-3 flex items-center gap-2 flex-wrap">
            <span className="flex-1 min-w-[140px]"><span className="font-bold text-sm block">{d.title}</span><span className="text-xs opacity-60">{d.category} • {fmtSize(d.size)} • {new Date(d.addedAt).toLocaleDateString('bn-BD')}</span></span>
            <span className="pl-badge">{d.category}</span>
            <button className="pl-btn pl-btn-ghost" onClick={() => view(d)}><Eye size={15} /> দেখুন</button>
            <button className="pl-btn pl-btn-ghost" onClick={() => download(d)}><Download size={15} /> ডাউনলোড</button>
            <button className="pl-btn pl-btn-ghost" onClick={() => remove(d)}><Trash2 size={15} /> মুছুন</button>
          </div>
        ))}
      </div>

      {viewUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3" onClick={() => setViewUrl(null)}>
          <div className="pl-card w-full max-w-3xl h-[85vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex justify-end p-2"><button className="pl-btn pl-btn-ghost" onClick={() => setViewUrl(null)}><X size={16} /> বন্ধ করুন</button></div>
            {viewType === 'application/pdf' ? <iframe src={viewUrl} title="নথি" className="flex-1 w-full" /> : <img src={viewUrl} alt="নথি" className="flex-1 w-full object-contain" />}
          </div>
        </div>
      )}
    </div>
  )
}
