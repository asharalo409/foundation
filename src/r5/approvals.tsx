import React, { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'

type Member = { id: string; full_name: string }
type Expense = { id: string; amount: number; description?: string | null; category?: string | null; spent_on?: string | null }
type Decision = { status: 'approved' | 'rejected'; by: string; at: number }

const DKEY = 'expense-approvals-v1'
const TKEY = 'expense-approval-threshold'
const HONEST_NOTE = 'এটি একটি অনুমোদন-লগ (ওভারলে)। Finance পেজের মোট হিসাবে এখনও সব খরচই ধরা হয় — ব্যাকএন্ডে status কলাম যোগ হলে মোট হিসাবের সঙ্গে যুক্ত হবে।'

function loadDecisions(): Record<string, Decision> { try { const o = JSON.parse(localStorage.getItem(DKEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch { return {} } }
function saveDecisions(d: Record<string, Decision>) { try { localStorage.setItem(DKEY, JSON.stringify(d)) } catch {} }
function loadThreshold(): number { try { const n = Number(localStorage.getItem(TKEY)); return n > 0 ? n : 5000 } catch { return 5000 } }
const fmt = (n: number) => '৳' + (Number(n) || 0).toLocaleString('bn-BD')

export default function ExpenseApprovals({ supabase, member, isAdmin }: { supabase: any; member: Member | null; isAdmin: boolean }) {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [failed, setFailed] = useState(false)
  const [decisions, setDecisions] = useState<Record<string, Decision>>(() => loadDecisions())
  const [threshold, setThreshold] = useState<number>(() => loadThreshold())
  const [thInput, setThInput] = useState(String(loadThreshold()))

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const { data, error } = await supabase.from('expenses').select('*').order('spent_on', { ascending: false }).limit(100)
        if (!live) return
        if (error) { setFailed(true); return }
        setExpenses(Array.isArray(data) ? data : [])
      } catch { if (live) setFailed(true) }
    })()
    return () => { live = false }
  }, [supabase])

  const big = useMemo(() => expenses.filter(e => (Number(e.amount) || 0) >= threshold), [expenses, threshold])
  const pending = useMemo(() => big.filter(e => !decisions[e.id]), [big, decisions])
  const decided = useMemo(() => big.filter(e => decisions[e.id]), [big, decisions])

  const decide = (e: Expense, status: 'approved' | 'rejected') => {
    const next = { ...decisions, [e.id]: { status, by: member?.full_name || 'অ্যাডমিন', at: Date.now() } }
    setDecisions(next); saveDecisions(next)
  }
  const saveThreshold = () => { const n = Number(thInput); if (n > 0) { setThreshold(n); try { localStorage.setItem(TKEY, String(n)) } catch {} } }

  const row = (e: Expense, withActions: boolean) => {
    const d = decisions[e.id]
    return (
      <div key={e.id} className="flex items-center gap-2 flex-wrap border-b border-black/5 pb-2">
        <span className="flex-1 min-w-[150px]"><span className="font-bold text-sm block">{e.description || e.category || 'খরচ'}</span><span className="text-xs opacity-60">{e.spent_on || ''} {e.category ? '• ' + e.category : ''}</span></span>
        <span className="font-extrabold">{fmt(e.amount)}</span>
        {d ? <span className={`pl-badge ${d.status === 'approved' ? 'pl-badge-green' : 'pl-badge-red'}`}>{d.status === 'approved' ? 'অনুমোদিত' : 'বাতিল'} — {d.by}</span>
          : <span className="pl-badge pl-badge-amber">অপেক্ষমাণ</span>}
        {withActions && isAdmin && !d && (
          <>
            <button className="pl-btn pl-btn-primary" onClick={() => decide(e, 'approved')}><CheckCircle2 size={15} /> অনুমোদন</button>
            <button className="pl-btn pl-btn-ghost" onClick={() => decide(e, 'rejected')}><XCircle size={15} /> বাতিল</button>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="pl-card p-4 space-y-3">
        <h3 className="font-extrabold flex items-center gap-2"><ShieldCheck size={18} /> বড় খরচের অনুমোদন</h3>
        <p className="text-sm pl-badge pl-badge-amber" style={{ whiteSpace: 'normal', lineHeight: 1.6 }}>{HONEST_NOTE}</p>
        {isAdmin && (
          <div className="flex items-end gap-2 flex-wrap">
            <label className="text-sm font-semibold">অনুমোদনের সীমা (টাকা)<input className="pl-input mt-1" type="number" value={thInput} onChange={e => setThInput(e.target.value)} /></label>
            <button className="pl-btn pl-btn-primary" onClick={saveThreshold}>সংরক্ষণ করুন</button>
          </div>
        )}
        <p className="text-xs opacity-70">বর্তমান সীমা: {fmt(threshold)} বা তার বেশি খরচে অনুমোদন লাগবে।</p>
        {failed && <p className="text-sm font-semibold text-red-600">খরচের তালিকা লোড করা যায়নি (সংযোগ/ডেমো মোড)। পরে আবার চেষ্টা করুন।</p>}
      </div>

      {isAdmin ? (
        <>
          <div className="pl-card p-4 space-y-2">
            <h4 className="font-extrabold">অপেক্ষমাণ অনুমোদন ({pending.length})</h4>
            {pending.length === 0 && <p className="text-sm opacity-70">অপেক্ষমাণ কোনো বড় খরচ নেই।</p>}
            {pending.map(e => row(e, true))}
          </div>
          <div className="pl-card p-4 space-y-2">
            <h4 className="font-extrabold">সিদ্ধান্তের ইতিহাস</h4>
            {decided.length === 0 && <p className="text-sm opacity-70">এখনো কোনো সিদ্ধান্ত হয়নি।</p>}
            {decided.map(e => row(e, false))}
          </div>
        </>
      ) : (
        <div className="pl-card p-4 space-y-2">
          <h4 className="font-extrabold">বড় খরচের অবস্থা</h4>
          {big.length === 0 && <p className="text-sm opacity-70">সীমার বেশি কোনো খরচ নেই।</p>}
          {big.map(e => row(e, false))}
        </div>
      )}
    </div>
  )
}
