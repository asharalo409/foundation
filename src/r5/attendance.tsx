import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarPlus, CheckCircle2, ClipboardList, QrCode, ScanLine, Users, X, XCircle } from 'lucide-react'

type Member = { id: string; full_name: string; phone?: string | null; blood_group?: string | null; district?: string | null; upazila?: string | null; photo_url?: string | null; is_active?: boolean; role?: string }
type Mark = 'p' | 'a'
type Meeting = { id: string; title: string; date: string; marks: Record<string, Mark> }

const KEY = 'meetings-v1'
const uid = () => 'mt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)

function loadMeetings(): Meeting[] {
  try { const raw = localStorage.getItem(KEY); if (!raw) return []; const arr = JSON.parse(raw); return Array.isArray(arr) ? arr : [] } catch { return [] }
}
function saveMeetings(list: Meeting[]) { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch {} }

export function attendancePct(memberId: string): number | null {
  try {
    const list = loadMeetings()
    if (!list.length) return null
    let total = 0, present = 0
    for (const m of list) { const mark = m.marks?.[memberId]; if (mark) { total++; if (mark === 'p') present++ } }
    if (!total) return null
    return Math.round((present / total) * 100)
  } catch { return null }
}

function digits(s: string) { return (s || '').replace(/\D/g, '') }

export default function Attendance({ supabase, member, isAdmin }: { supabase: any; member: Member | null; isAdmin: boolean }) {
  const [members, setMembers] = useState<Member[]>([])
  const [meetings, setMeetings] = useState<Meeting[]>(() => loadMeetings())
  const [openId, setOpenId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [toast, setToast] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => { let live = true; (async () => { try { const { data } = await supabase.from('members').select('*'); if (live && Array.isArray(data)) setMembers(data) } catch {} })(); return () => { live = false } }, [supabase])

  const active = useMemo(() => members.filter(m => m.is_active !== false), [members])
  const open = meetings.find(m => m.id === openId) || null

  const persist = useCallback((next: Meeting[]) => { setMeetings(next); saveMeetings(next) }, [])

  const createMeeting = () => {
    if (!title.trim()) return
    const m: Meeting = { id: uid(), title: title.trim(), date, marks: {} }
    persist([m, ...meetings]); setTitle(''); setOpenId(m.id)
  }

  const setMark = (meetingId: string, memberId: string, mark: Mark) => {
    persist(meetings.map(m => m.id === meetingId ? { ...m, marks: { ...m.marks, [memberId]: mark } } : m))
  }

  const stopScan = useCallback(() => {
    setScanning(false)
    try { cancelAnimationFrame(rafRef.current) } catch {}
    try { streamRef.current?.getTracks().forEach(t => t.stop()) } catch {}
    streamRef.current = null
  }, [])

  useEffect(() => () => stopScan(), [stopScan])

  const startScan = async () => {
    setScanMsg('')
    const BD = (window as any).BarcodeDetector
    if (!BD) { setScanMsg('দুঃখিত — এই ব্রাউজারে QR স্ক্যান (BarcodeDetector) সমর্থিত নয়। অনুগ্রহ করে Chrome (Android) ব্যবহার করুন, অথবা নিচের তালিকা থেকে হাতে হাজিরা দিন।'); return }
    if (!navigator.mediaDevices?.getUserMedia) { setScanMsg('এই ডিভাইসে ক্যামেরা ব্যবহার করা যাচ্ছে না। নিচের তালিকা থেকে হাতে হাজিরা দিন।'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setScanning(true)
      requestAnimationFrame(() => {
        const v = videoRef.current
        if (v) { v.srcObject = stream; v.play().catch(() => {}) }
        let detector: any
        try { detector = new BD({ formats: ['qr_code'] }) } catch { detector = new BD() }
        const tick = async () => {
          if (!streamRef.current) return
          try {
            const v2 = videoRef.current
            if (v2 && v2.readyState >= 2) {
              const codes = await detector.detect(v2)
              if (codes && codes.length) {
                const raw = String(codes[0].rawValue || '')
                handleScanText(raw)
                stopScan(); return
              }
            }
          } catch {}
          rafRef.current = requestAnimationFrame(tick)
        }
        rafRef.current = requestAnimationFrame(tick)
      })
    } catch { setScanMsg('ক্যামেরার অনুমতি পাওয়া যায়নি। অনুমতি দিয়ে আবার চেষ্টা করুন, অথবা হাতে হাজিরা দিন।') }
  }

  const handleScanText = (raw: string) => {
    if (!open) return
    const text = raw.trim(); const d = digits(text)
    const found = active.find(m => text.includes(m.id))
      || active.find(m => d.length >= 6 && m.phone && digits(m.phone).length >= 6 && (d.includes(digits(m.phone)) || digits(m.phone).includes(d)))
      || active.find(m => m.full_name && text.includes(m.full_name))
    if (found) { setMark(open.id, found.id, 'p'); setToast(`✅ ${found.full_name} — উপস্থিত চিহ্নিত হয়েছে`); setTimeout(() => setToast(''), 3500) }
    else { setToast('⚠️ QR-এ কোনো সদস্য মেলেনি। আবার চেষ্টা করুন।'); setTimeout(() => setToast(''), 3500) }
  }

  const summary = useMemo(() => active.map(m => ({ m, pct: attendancePct(m.id) })).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1)), [active, meetings])

  return (
    <div className="space-y-4">
      <div className="pl-card p-4">
        <h3 className="font-extrabold flex items-center gap-2"><ClipboardList size={18} /> সভার হাজিরা</h3>
        <p className="text-xs opacity-70 mt-1">হাজিরার তথ্য এই ডিভাইসে সংরক্ষিত থাকে (localStorage)।{member ? ` আপনি: ${member.full_name}` : ''}</p>
        {isAdmin && (
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <input className="pl-input" placeholder="সভার শিরোনাম লিখুন" value={title} onChange={e => setTitle(e.target.value)} />
            <input className="pl-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
            <button className="pl-btn pl-btn-primary" onClick={createMeeting}><CalendarPlus size={16} /> নতুন সভা</button>
          </div>
        )}
      </div>

      {toast && <div className="pl-card p-3 text-sm font-bold">{toast}</div>}

      {!open && (
        <div className="space-y-2">
          {meetings.length === 0 && <div className="pl-card p-4 text-sm opacity-70">এখনো কোনো সভা তৈরি হয়নি।</div>}
          {meetings.map(m => {
            const p = Object.values(m.marks).filter(v => v === 'p').length
            const t = Object.keys(m.marks).length
            return (
              <button key={m.id} className="pl-card p-4 w-full text-left flex items-center justify-between" onClick={() => setOpenId(m.id)}>
                <span><span className="font-bold block">{m.title}</span><span className="text-xs opacity-70">{m.date}</span></span>
                <span className="pl-badge pl-badge-green">উপস্থিত {p} / {t}</span>
              </button>
            )
          })}
        </div>
      )}

      {open && (
        <div className="pl-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div><h4 className="font-extrabold">{open.title}</h4><p className="text-xs opacity-70">{open.date}</p></div>
            <button className="pl-btn pl-btn-ghost" onClick={() => { stopScan(); setOpenId(null) }}><X size={15} /> বন্ধ করুন</button>
          </div>
          {(() => { const p = Object.values(open.marks).filter(v => v === 'p').length; const total = active.length; const pct = total ? Math.round((p / total) * 100) : 0; return <p className="text-sm font-bold">উপস্থিত: {p} জন ({pct}%)</p> })()}

          <button className="pl-btn pl-btn-primary" onClick={scanning ? stopScan : startScan}><QrCode size={16} /> {scanning ? 'স্ক্যান বন্ধ করুন' : 'QR স্ক্যানে হাজিরা'}</button>
          {scanMsg && <p className="text-sm pl-badge pl-badge-amber" style={{ whiteSpace: 'normal', lineHeight: 1.5 }}>{scanMsg}</p>}
          {scanning && <div className="relative"><video ref={videoRef} className="w-full rounded-xl" playsInline muted /><p className="text-xs mt-1 flex items-center gap-1"><ScanLine size={13} /> সদস্যের QR কোড ক্যামেরার সামনে ধরুন…</p></div>}

          <div className="space-y-2">
            {active.map(m => {
              const mark = open.marks[m.id]
              return (
                <div key={m.id} className="flex items-center gap-2 flex-wrap border-b border-black/5 pb-2">
                  {m.photo_url ? <img src={m.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center font-extrabold text-violet-700">{(m.full_name || '?').slice(0, 1)}</span>}
                  <span className="flex-1 min-w-[120px]"><span className="font-bold text-sm block">{m.full_name}</span><span className="text-xs opacity-60">{m.phone || ''} {m.blood_group ? '• ' + m.blood_group : ''}</span></span>
                  <button className={`pl-btn ${mark === 'p' ? 'pl-btn-primary' : 'pl-btn-ghost'}`} onClick={() => setMark(open.id, m.id, 'p')}><CheckCircle2 size={15} /> উপস্থিত</button>
                  <button className={`pl-btn ${mark === 'a' ? '' : 'pl-btn-ghost'}`} style={mark === 'a' ? { background: '#fee2e2', color: '#b91c1c' } : undefined} onClick={() => setMark(open.id, m.id, 'a')}><XCircle size={15} /> অনুপস্থিত</button>
                </div>
              )
            })}
            {active.length === 0 && <p className="text-sm opacity-70">সক্রিয় সদস্য পাওয়া যায়নি।</p>}
          </div>
        </div>
      )}

      <div className="pl-card p-4 overflow-x-auto">
        <h4 className="font-extrabold flex items-center gap-2 mb-2"><Users size={17} /> সদস্যভিত্তিক হাজিরার হার</h4>
        <table className="w-full text-sm">
          <thead><tr className="text-left opacity-70"><th className="py-1">সদস্য</th><th>হাজিরা %</th></tr></thead>
          <tbody>{summary.map(({ m, pct }) => (<tr key={m.id} className="border-t border-black/5"><td className="py-1.5 font-semibold">{m.full_name}</td><td>{pct === null ? '—' : pct + '%'}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  )
}
