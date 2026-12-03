import React, { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Images, Trash2, X } from 'lucide-react'

type Member = { id: string; full_name: string }
type Album = { id: string; title: string; date: string; createdAt: number }
type Photo = { id: string; albumId: string; blob: Blob; addedAt: number }

const uid = (p: string) => p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('albums-db', 1)
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('albums')) db.createObjectStore('albums', { keyPath: 'id' }); if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error)
  })
}
async function all<T>(store: string): Promise<T[]> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction(store, 'readonly').objectStore(store).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error) }) }
async function put(store: string, v: any): Promise<void> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction(store, 'readwrite').objectStore(store).put(v); r.onsuccess = () => res(); r.onerror = () => rej(r.error) }) }
async function del(store: string, id: string): Promise<void> { const db = await openDb(); return new Promise((res, rej) => { const r = db.transaction(store, 'readwrite').objectStore(store).delete(id); r.onsuccess = () => res(); r.onerror = () => rej(r.error) }) }

function downscale(file: File): Promise<Blob> {
  return new Promise(resolve => {
    try {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        try {
          const max = 1600; const scale = Math.min(1, max / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale)); const h = Math.max(1, Math.round(img.height * scale))
          const c = document.createElement('canvas'); c.width = w; c.height = h
          const ctx = c.getContext('2d'); if (!ctx) { URL.revokeObjectURL(url); resolve(file); return }
          ctx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url)
          c.toBlob(b => resolve(b || file), 'image/jpeg', 0.82)
        } catch { resolve(file) }
      }
      img.onerror = () => { try { URL.revokeObjectURL(url) } catch {}; resolve(file) }
      img.src = url
    } catch { resolve(file) }
  })
}

export default function EventAlbums({ member, isAdmin }: { member: Member | null; isAdmin: boolean }) {
  const [albums, setAlbums] = useState<Album[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [covers, setCovers] = useState<Record<string, string>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [lightIdx, setLightIdx] = useState<number | null>(null)
  const [lightUrl, setLightUrl] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const urlsRef = useRef<string[]>([])
  const track = (u: string) => { urlsRef.current.push(u); return u }
  const revokeAll = () => { urlsRef.current.forEach(u => { try { URL.revokeObjectURL(u) } catch {} }); urlsRef.current = [] }

  const load = async () => {
    try {
      const [a, p] = await Promise.all([all<Album>('albums'), all<Photo>('photos')])
      const sortedA = a.sort((x, y) => y.createdAt - x.createdAt); const sortedP = p.sort((x, y) => x.addedAt - y.addedAt)
      revokeAll()
      const cov: Record<string, string> = {}
      sortedA.forEach(al => { const first = sortedP.find(ph => ph.albumId === al.id); if (first) { try { cov[al.id] = track(URL.createObjectURL(first.blob)) } catch {} } })
      setAlbums(sortedA); setPhotos(sortedP); setCovers(cov)
    } catch {}
  }
  useEffect(() => { load(); return () => revokeAll() }, [])

  const albumPhotos = photos.filter(p => p.albumId === openId)

  useEffect(() => {
    if (lightIdx === null || !albumPhotos[lightIdx]) { setLightUrl(null); return }
    let u: string | null = null
    try { u = URL.createObjectURL(albumPhotos[lightIdx].blob); setLightUrl(u) } catch {}
    return () => { if (u) try { URL.revokeObjectURL(u) } catch {} }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightIdx, openId, photos])

  const createAlbum = async () => {
    if (!title.trim()) return
    try { await put('albums', { id: uid('alb'), title: title.trim(), date, createdAt: Date.now() } as Album); setTitle(''); await load() } catch {}
  }

  const addPhotos = async (files: FileList | null) => {
    if (!files || !openId) return
    for (const f of Array.from(files)) { try { const blob = await downscale(f); await put('photos', { id: uid('ph'), albumId: openId, blob, addedAt: Date.now() } as Photo) } catch {} }
    if (fileRef.current) fileRef.current.value = ''
    await load()
  }

  const deletePhoto = async (p: Photo) => { try { await del('photos', p.id); setLightIdx(null); await load() } catch {} }
  const deleteAlbum = async (a: Album) => {
    try { for (const p of photos.filter(x => x.albumId === a.id)) await del('photos', p.id); await del('albums', a.id); setOpenId(null); await load() } catch {}
  }

  const openAlbum = albums.find(a => a.id === openId) || null

  if (!openAlbum) {
    return (
      <div className="space-y-4">
        <div className="pl-card p-4 space-y-2">
          <h3 className="font-extrabold flex items-center gap-2"><Images size={18} /> অনুষ্ঠানের ছবির অ্যালবাম</h3>
          <p className="text-xs opacity-70">ছবি এই ডিভাইসেই (IndexedDB) থাকে; আপলোডের আগে ছবি ছোট (সর্বোচ্চ ১৬০০px) করে রাখা হয়।{member ? ` — ${member.full_name}` : ''}</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <input className="pl-input" placeholder="অ্যালবামের নাম" value={title} onChange={e => setTitle(e.target.value)} />
            <input className="pl-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
            <button className="pl-btn pl-btn-primary" onClick={createAlbum}>অ্যালবাম তৈরি করুন</button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {albums.length === 0 && <p className="text-sm opacity-70">এখনো কোনো অ্যালবাম নেই।</p>}
          {albums.map(a => (
            <button key={a.id} className="pl-card overflow-hidden text-left" onClick={() => setOpenId(a.id)}>
              {covers[a.id] ? <img src={covers[a.id]} alt="" className="w-full h-28 object-cover" /> : <span className="w-full h-28 flex items-center justify-center bg-violet-50"><Images size={26} /></span>}
              <span className="block p-3"><span className="font-bold text-sm block">{a.title}</span><span className="text-xs opacity-60">{a.date} • {photos.filter(p => p.albumId === a.id).length}টি ছবি</span></span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="pl-card p-4 flex items-center gap-2 flex-wrap">
        <button className="pl-btn pl-btn-ghost" onClick={() => { setOpenId(null); setLightIdx(null) }}><ChevronLeft size={16} /> সব অ্যালবাম</button>
        <span className="flex-1"><span className="font-extrabold block">{openAlbum.title}</span><span className="text-xs opacity-60">{openAlbum.date}</span></span>
        <label className="pl-btn pl-btn-primary cursor-pointer"><ImagePlus size={16} /> ছবি যোগ করুন<input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => addPhotos(e.target.files)} /></label>
        {isAdmin && <button className="pl-btn pl-btn-ghost" onClick={() => deleteAlbum(openAlbum)}><Trash2 size={15} /> অ্যালবাম মুছুন</button>}
      </div>

      <PhotoGrid photos={albumPhotos} onOpen={i => setLightIdx(i)} />

      {lightIdx !== null && albumPhotos[lightIdx] && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3" onClick={() => setLightIdx(null)}>
          <button className="pl-btn pl-btn-ghost absolute top-3 right-3" onClick={() => setLightIdx(null)}><X size={16} /></button>
          <button className="pl-btn pl-btn-ghost absolute left-3" onClick={e => { e.stopPropagation(); setLightIdx((lightIdx - 1 + albumPhotos.length) % albumPhotos.length) }}><ChevronLeft size={18} /></button>
          {lightUrl && <img src={lightUrl} alt="" className="max-h-[85vh] max-w-full rounded-xl object-contain" onClick={e => e.stopPropagation()} />}
          <button className="pl-btn pl-btn-ghost absolute right-3" onClick={e => { e.stopPropagation(); setLightIdx((lightIdx + 1) % albumPhotos.length) }}><ChevronRight size={18} /></button>
          {(isAdmin || member) && <button className="pl-btn absolute bottom-4" style={{ background: '#fee2e2', color: '#b91c1c' }} onClick={e => { e.stopPropagation(); deletePhoto(albumPhotos[lightIdx]) }}><Trash2 size={15} /> ছবি মুছুন</button>}
          <p className="absolute bottom-4 left-4 text-white text-sm font-bold">{lightIdx + 1} / {albumPhotos.length}</p>
        </div>
      )}
    </div>
  )
}

function PhotoGrid({ photos, onOpen }: { photos: Photo[]; onOpen: (i: number) => void }) {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const us = photos.map(p => { try { return URL.createObjectURL(p.blob) } catch { return '' } })
    setUrls(us)
    return () => { us.forEach(u => { if (u) try { URL.revokeObjectURL(u) } catch {} }) }
  }, [photos])
  if (!photos.length) return <div className="pl-card p-4 text-sm opacity-70">এই অ্যালবামে এখনো ছবি নেই।</div>
  return (
    <div className="grid grid-cols-3 gap-2">
      {photos.map((p, i) => urls[i] ? <button key={p.id} onClick={() => onOpen(i)} className="rounded-xl overflow-hidden"><img src={urls[i]} alt="" className="w-full h-24 object-cover" /></button> : <span key={p.id} />)}
    </div>
  )
}
