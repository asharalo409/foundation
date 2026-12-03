import React, { useState } from 'react'
import { CheckCircle2, Inbox, Send, Trash2 } from 'lucide-react'

type Member = { id: string; full_name: string }
type Status = 'new' | 'seen' | 'done'
type Entry = { id: string; name: string | null; category: string; text: string; at: number; status: Status }

const KEY = 'suggestions-v1'
const CATEGORIES = ['পরামর্শ', 'অভিযোগ', 'অনুরোধ', 'অন্যান্য']
const uid = () => 'sg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
function load(): Entry[] { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
function save(list: Entry[]) { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch {} }
const STATUS_LABEL: Record<Status, string> = { new: 'নতুন', seen: 'দেখা হয়েছে', done: 'সম্পন্ন' }
const NEXT: Record<Status, Status> = { new: 'seen', seen: 'done', done: 'new' }
const BADGE: Record<Status, string> = { new: 'pl-badge-amber', seen: 'pl-badge', done: 'pl-badge-green' }

export default function SuggestBox({ member, isAdmin }: { member: Member | null; isAdmin: boolean }) {
  const [category, setCategory] = useState(CATEGORIES[0])
  const [text, setText] = useState('')
  const [anon, setAnon] = useState(false)
  const [sent, setSent] = useState(false)
  const [entries, setEntries] = useState<Entry[]>(() => load())

  const submit = () => {
    if (!text.trim()) return
    const e: Entry = { id: uid(), name: anon ? null : (member?.full_name || null), category, text: text.trim(), at: Date.now(), status: 'new' }
    const next = [e, ...entries]; setEntries(next); save(next); setText(''); setSent(true)
    setTimeout(() => setSent(false), 4000)
  }

  const cycle = (e: Entry) => { const next = entries.map(x => x.id === e.id ? { ...x, status: NEXT[x.status] } : x); setEntries(next); save(next) }
  const remove = (e: Entry) => { const next = entries.filter(x => x.id !== e.id); setEntries(next); save(next) }

  return (
    <div className="space-y-4">
      <div className="pl-card p-4 space-y-3">
        <h3 className="font-extrabold flex items-center gap-2"><Send size={18} /> পরামর্শ / মতামত বাক্স</h3>
        <p className="text-sm opacity-70">আপনার পরামর্শ, অভিযোগ বা অনুরোধ লিখুন। চাইলে নাম গোপন রেখেও পাঠাতে পারেন।</p>
        <select className="pl-input" value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select>
        <textarea className="pl-input" rows={4} placeholder="এখানে লিখুন…" value={text} onChange={e => setText(e.target.value)} />
        <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} /> নাম গোপন রাখুন (বেনামে পাঠান)</label>
        {!anon && member && <p className="text-xs opacity-60">নাম হিসেবে যাবে: {member.full_name}</p>}
        <button className="pl-btn pl-btn-primary" onClick={submit}><Send size={15} /> পাঠান</button>
        {sent && <p className="text-sm font-bold flex items-center gap-1 text-green-700"><CheckCircle2 size={16} /> ধন্যবাদ! আপনার মতামত পৌঁছেছে।</p>}
      </div>

      {isAdmin && (
        <div className="pl-card p-4 space-y-3">
          <h4 className="font-extrabold flex items-center gap-2"><Inbox size={17} /> ইনবক্স (অ্যাডমিন)</h4>
          <p className="text-xs opacity-60">নোট: এগুলো এই ডিভাইসেই সংরক্ষিত থাকে — ক্লাউড টেবিল চালু না হওয়া পর্যন্ত অন্য ডিভাইস থেকে দেখা যাবে না।</p>
          {entries.length === 0 && <p className="text-sm opacity-70">এখনো কোনো মতামত আসেনি।</p>}
          {entries.map(e => (
            <div key={e.id} className="border-b border-black/5 pb-3 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="pl-badge">{e.category}</span>
                <span className={`pl-badge ${BADGE[e.status]}`}>{STATUS_LABEL[e.status]}</span>
                <span className="text-xs opacity-60">{new Date(e.at).toLocaleString('bn-BD')}</span>
              </div>
              <p className="text-sm font-semibold">{e.name || 'বেনামি'}</p>
              <p className="text-sm whitespace-pre-wrap">{e.text}</p>
              <div className="flex gap-2">
                <button className="pl-btn pl-btn-ghost" onClick={() => cycle(e)}>অবস্থা বদলান: {STATUS_LABEL[NEXT[e.status]]}</button>
                <button className="pl-btn pl-btn-ghost" onClick={() => remove(e)}><Trash2 size={14} /> মুছুন</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
