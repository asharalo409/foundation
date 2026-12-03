import React, { useEffect, useMemo, useState } from 'react'
import { Award, Star, Trophy } from 'lucide-react'

type Member = { id: string; full_name: string; phone?: string | null; photo_url?: string | null; is_active?: boolean; role?: string }
type Entry = { id: string; memberId: string; points: number; reason: string; at: number }

const KEY = 'volunteer-points-v1'
const uid = () => 'pt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
function load(): Entry[] { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
function save(list: Entry[]) { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch {} }
const MEDALS = ['🥇', '🥈', '🥉']

export default function VolunteerPoints({ supabase, member, isAdmin }: { supabase: any; member: Member | null; isAdmin: boolean }) {
  const [members, setMembers] = useState<Member[]>([])
  const [entries, setEntries] = useState<Entry[]>(() => load())
  const [target, setTarget] = useState('')
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')

  useEffect(() => { let live = true; (async () => { try { const { data } = await supabase.from('members').select('*'); if (live && Array.isArray(data)) setMembers(data) } catch {} })(); return () => { live = false } }, [supabase])

  const totals = useMemo(() => {
    const map = new Map<string, number>()
    entries.forEach(e => map.set(e.memberId, (map.get(e.memberId) || 0) + (Number(e.points) || 0)))
    return members.map(m => ({ m, total: map.get(m.id) || 0 })).sort((a, b) => b.total - a.total)
  }, [entries, members])

  const myTotal = useMemo(() => member ? entries.filter(e => e.memberId === member.id).reduce((s, e) => s + (Number(e.points) || 0), 0) : 0, [entries, member])
  const recent = useMemo(() => [...entries].sort((a, b) => b.at - a.at).slice(0, 10), [entries])
  const nameOf = (id: string) => members.find(m => m.id === id)?.full_name || 'অজানা সদস্য'

  const award = () => {
    const p = parseInt(points, 10)
    if (!target || !p) return
    const next = [...entries, { id: uid(), memberId: target, points: p, reason: reason.trim() || 'স্বেচ্ছাসেবী কাজ', at: Date.now() }]
    setEntries(next); save(next); setPoints(''); setReason('')
  }

  return (
    <div className="space-y-4">
      {member && (
        <div className="pl-card p-4 flex items-center gap-3">
          <span className="pl-avatar-ring inline-flex">{member.photo_url ? <img src={member.photo_url} alt="" className="w-11 h-11 object-cover" /> : <span className="w-11 h-11 bg-violet-100 flex items-center justify-center font-extrabold text-violet-700">{(member.full_name || '?').slice(0, 1)}</span>}</span>
          <div><p className="text-xs opacity-70">আমার মোট পয়েন্ট</p><p className="text-2xl font-extrabold flex items-center gap-1"><Star size={20} /> {myTotal}</p></div>
        </div>
      )}

      <div className="pl-card p-4">
        <h3 className="font-extrabold flex items-center gap-2 mb-3"><Trophy size={18} /> স্বেচ্ছাসেবী পয়েন্ট — লিডারবোর্ড</h3>
        <div className="space-y-2">
          {totals.length === 0 && <p className="text-sm opacity-70">সদস্য পাওয়া যায়নি।</p>}
          {totals.map(({ m, total }, i) => (
            <div key={m.id} className="flex items-center gap-2 border-b border-black/5 pb-2">
              <span className="w-8 text-center font-extrabold">{MEDALS[i] || (i + 1) + '.'}</span>
              {m.photo_url ? <img src={m.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center font-extrabold text-violet-700">{(m.full_name || '?').slice(0, 1)}</span>}
              <span className="flex-1 font-bold text-sm">{m.full_name}{member && m.id === member.id ? ' (আপনি)' : ''}</span>
              <span className="pl-badge">{total} পয়েন্ট</span>
            </div>
          ))}
        </div>
        <p className="text-xs opacity-60 mt-3">নোট: পয়েন্ট এই ডিভাইসেই সংরক্ষিত থাকে; ক্লাউড সিঙ্ক চালু করতে SQL ফাইলটি (supabase-features-round.sql) চালাতে হবে।</p>
      </div>

      {isAdmin && (
        <div className="pl-card p-4 space-y-2">
          <h4 className="font-extrabold flex items-center gap-2"><Award size={17} /> পয়েন্ট দিন (অ্যাডমিন)</h4>
          <select className="pl-input" value={target} onChange={e => setTarget(e.target.value)}>
            <option value="">সদস্য বেছে নিন</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
          <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
            <input className="pl-input" type="number" placeholder="পয়েন্ট" value={points} onChange={e => setPoints(e.target.value)} />
            <input className="pl-input" placeholder="কারণ লিখুন" value={reason} onChange={e => setReason(e.target.value)} />
          </div>
          <button className="pl-btn pl-btn-primary" onClick={award}>পয়েন্ট যোগ করুন</button>
        </div>
      )}

      <div className="pl-card p-4">
        <h4 className="font-extrabold mb-2">সাম্প্রতিক কার্যকলাপ</h4>
        {recent.length === 0 && <p className="text-sm opacity-70">এখনো কোনো পয়েন্ট দেওয়া হয়নি।</p>}
        <div className="space-y-1.5">
          {recent.map(e => <p key={e.id} className="text-sm border-b border-black/5 pb-1.5"><span className="font-bold">{nameOf(e.memberId)}</span> — +{e.points} পয়েন্ট • {e.reason} <span className="opacity-50">({new Date(e.at).toLocaleDateString('bn-BD')})</span></p>)}
        </div>
      </div>
    </div>
  )
}
