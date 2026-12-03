import { useMemo, useState } from 'react'
import { MapPin, Plus, Trash2 } from 'lucide-react'

const KEY = 'activities-map-v1'
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
type Act = { id: string; title: string; desc: string; lat: number; lng: number; date: string }
const PRESETS: [string, number, number][] = [
  ['ঢাকা', 23.8103, 90.4125], ['কুষ্টিয়া', 23.9011, 89.1206], ['খুলনা', 22.8456, 89.5403],
  ['সাতক্ষীরা', 22.7185, 89.0705], ['চট্টগ্রাম', 22.3569, 91.7832], ['রাজশাহী', 24.3745, 88.6042],
  ['সিলেট', 24.9045, 91.8611], ['বরিশাল', 22.7010, 90.3535], ['রংপুর', 25.7439, 89.2752], ['ময়মনসিংহ', 24.7471, 90.4203],
]
function load(): Act[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || [] } catch { return [] } }
function save(a: Act[]) { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch {} }

export default function ActivitiesMap({ member, isAdmin }: any) {
  const [acts, setActs] = useState<Act[]>(load)
  const [selId, setSelId] = useState<string>('')
  const [f, setF] = useState({ title: '', desc: '', date: '', lat: '', lng: '' })
  const set = (k: string, v: string) => setF(s => ({ ...s, [k]: v }))
  const sel = acts.find(a => a.id === selId) || acts[0] || null

  const mapSrc = useMemo(() => {
    if (sel) return `https://www.openstreetmap.org/export/embed.html?bbox=${sel.lng - 0.06},${sel.lat - 0.04},${sel.lng + 0.06},${sel.lat + 0.04}&layer=mapnik&marker=${sel.lat},${sel.lng}`
    // Default: Bangladesh view centred on কুষ্টিয়া, no marker
    return `https://www.openstreetmap.org/export/embed.html?bbox=${89.1206 - 0.6},${23.9011 - 0.4},${89.1206 + 0.6},${23.9011 + 0.4}&layer=mapnik`
  }, [sel])

  function add() {
    const lat = Number(f.lat), lng = Number(f.lng)
    if (!f.title.trim() || !lat || !lng) return
    const a: Act = { id: 'act-' + Date.now().toString(36), title: f.title.trim(), desc: f.desc.trim(), lat, lng, date: f.date }
    const next = [a, ...acts]; setActs(next); save(next); setSelId(a.id)
    setF({ title: '', desc: '', date: '', lat: '', lng: '' })
  }
  function remove(id: string) { const next = acts.filter(a => a.id !== id); setActs(next); save(next); if (selId === id) setSelId('') }

  return (
    <div className="pl-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600"><MapPin size={18} /></span>
        <div>
          <h3 className="font-extrabold text-slate-900 leading-tight">কার্যক্রমের মানচিত্র</h3>
          <p className="text-[11px] text-slate-400">{bn(acts.length)}টি কার্যক্রম পিন করা আছে</p>
        </div>
      </div>

      <iframe title="map" src={mapSrc} className="w-full h-64 rounded-2xl border" loading="lazy" />

      {acts.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-2">এখনো কোনো কার্যক্রম পিন করা হয়নি।{isAdmin ? ' নিচের ফর্মে প্রথম কার্যক্রম যোগ করুন।' : ''} মানচিত্রে আপাতত কুষ্টিয়া দেখানো হচ্ছে।</p>
      ) : (
        <div className="space-y-1.5">
          {acts.map(a => (
            <div key={a.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 cursor-pointer border ${sel?.id === a.id ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-slate-50/60'}`}
              onClick={() => setSelId(a.id)}>
              <MapPin size={15} className={sel?.id === a.id ? 'text-violet-600' : 'text-slate-400'} />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-800 truncate">{a.title}</span>
                <span className="block text-[11px] text-slate-400 truncate">
                  {a.desc ? a.desc + ' • ' : ''}{a.date ? new Date(a.date + 'T12:00:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }) + ' • ' : ''}{bn(a.lat.toFixed(4))}, {bn(a.lng.toFixed(4))}
                </span>
              </span>
              {isAdmin && <button className="pl-btn pl-btn-ghost !p-1.5 !text-red-600 shrink-0" onClick={e => { e.stopPropagation(); remove(a.id) }} aria-label="মুছুন"><Trash2 size={14} /></button>}
            </div>
          ))}
        </div>
      )}

      {isAdmin && (
        <div className="space-y-2 pt-1 border-t border-slate-100">
          <p className="text-xs font-bold text-slate-600 flex items-center gap-1 pt-2"><Plus size={13} /> নতুন কার্যক্রম পিন করুন</p>
          <input className="pl-input" placeholder="কার্যক্রমের শিরোনাম *" value={f.title} onChange={e => set('title', e.target.value)} />
          <input className="pl-input" placeholder="সংক্ষিপ্ত বিবরণ" value={f.desc} onChange={e => set('desc', e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <input className="pl-input" type="date" value={f.date} onChange={e => set('date', e.target.value)} />
            <input className="pl-input" placeholder="অক্ষাংশ (lat)" value={f.lat} onChange={e => set('lat', e.target.value)} />
            <input className="pl-input" placeholder="দ্রাঘিমাংশ (lng)" value={f.lng} onChange={e => set('lng', e.target.value)} />
          </div>
          <select className="pl-input" defaultValue="" onChange={e => {
            const p = PRESETS.find(x => x[0] === e.target.value)
            if (p) setF(s => ({ ...s, lat: String(p[1]), lng: String(p[2]) }))
          }}>
            <option value="">জেলা প্রিসেট বাছাই করুন (lat/lng বসে যাবে)</option>
            {PRESETS.map(([name]) => <option key={name}>{name}</option>)}
          </select>
          <button className="pl-btn pl-btn-primary w-full" onClick={add}>পিন যোগ করুন</button>
        </div>
      )}
      <p className="text-[11px] text-slate-400">দ্রষ্টব্য: কার্যক্রমের পিন এই ডিভাইসে সংরক্ষিত থাকে; সব ডিভাইসে দেখাতে SQL সিঙ্ক লাগবে।</p>
    </div>
  )
}
