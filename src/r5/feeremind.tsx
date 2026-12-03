import { useEffect, useMemo, useState } from 'react'
import { Phone, MessageCircle, CheckCircle2, BellRing } from 'lucide-react'
import { feeFor } from '../feeRate'

// monthly_fees convention (from Finance.tsx / feeRate.ts):
// rows are { member_id, year: number, month: number (1–12, i.e. January=1), amount, status:'paid', paid_on }.
// A member counts as paid for the month if ANY row exists for (member_id, year, month) — Finance's grid uses fees.some(...);
// paid-income filtering additionally checks status==='paid'. feeFor(settings, memberId, year, month1to12)
// returns the category fee from settings.fee_plan once active, otherwise settings.monthly_fee.
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: any) => '৳' + bn(n)
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const digits = (p: string) => String(p || '').replace(/\D/g, '').replace(/^880/, '0')

export default function FeeReminders({ supabase, settings, isAdmin }: any) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1 // 1–12, matches monthly_fees.month
  const [members, setMembers] = useState<any[]>([])
  const [fees, setFees] = useState<any[]>([])
  const [cfg, setCfg] = useState<any>(settings || {})
  const [loading, setLoading] = useState(true)
  const lsKey = `fee-reminded-${year}-${month}`
  const [reminded, setReminded] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(lsKey) || '[]') } catch { return [] } })

  useEffect(() => { if (settings) setCfg(settings) }, [settings])
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [p, f, s] = await Promise.all([
          supabase.from('public_members').select('*').eq('is_active', true).order('full_name'),
          supabase.from('monthly_fees').select('*').eq('year', year).eq('month', month),
          supabase.from('settings').select('monthly_fee, fee_plan').eq('id', 1).single(),
        ])
        if (!alive) return
        let mem = p.data || []
        if (!mem.length) {
          try { const r = await supabase.from('members').select('*').eq('is_active', true).order('full_name'); mem = r.data || [] } catch {}
        }
        setMembers(mem); setFees(f.data || [])
        if (s.data) setCfg((c: any) => ({ ...c, ...s.data }))
      } catch {}
      if (alive) setLoading(false)
    })()
    return () => { alive = false }
  }, [supabase])

  const due = useMemo(() => members
    .filter(m => !fees.some((f: any) => f.member_id === m.id))
    .map(m => ({ member: m, amount: feeFor(cfg, m.id, year, month) })), [members, fees, cfg])
  const total = due.reduce((t, x) => t + Number(x.amount || 0), 0)
  const org = settings?.org_name || cfg?.org_name || 'ফাউন্ডেশন'
  const monthName = MONTHS_BN[month - 1]

  function toggle(id: string) {
    const next = reminded.includes(id) ? reminded.filter(x => x !== id) : [...reminded, id]
    setReminded(next)
    try { localStorage.setItem(lsKey, JSON.stringify(next)) } catch {}
  }

  return (
    <div className="pl-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-50 text-amber-600"><BellRing size={18} /></span>
        <div className="flex-1">
          <h3 className="font-extrabold text-slate-900 leading-tight">ফি বকেয়া — {monthName} {bn(year)}</h3>
          <p className="text-[11px] text-slate-400">যাদের এই মাসের মাসিক ফি এখনো জমা হয়নি</p>
        </div>
        {isAdmin && <span className="pl-badge pl-badge-amber">অ্যাডমিন</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="pl-badge pl-badge-red">বকেয়া: {bn(due.length)} জন</span>
        <span className="pl-badge">মোট আনুমানিক বকেয়া: {taka(total)}</span>
      </div>
      {loading ? <p className="text-sm text-slate-400 text-center py-3">লোড হচ্ছে…</p>
        : due.length === 0 ? (
          <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2.5 text-center font-semibold">আলহামদুলিল্লাহ — এই মাসে কারো ফি বকেয়া নেই।</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {due.map(({ member: m, amount }) => {
              const done = reminded.includes(m.id)
              const phone = digits(m.phone)
              const text = encodeURIComponent(`আসসালামু আলাইকুম ${m.full_name}, ${org}-এর ${monthName} মাসের মাসিক ফি (${taka(amount)}) এখনো বকেয়া আছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন। জাযাকাল্লাহু খাইরান।`)
              return (
                <div key={m.id} className={`flex items-center gap-3 py-2.5 ${done ? 'opacity-50' : ''}`}>
                  {m.photo_url ? <img src={m.photo_url} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" /> :
                    <span className="w-9 h-9 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-sm shrink-0">{(m.full_name || '?').slice(0, 1)}</span>}
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-800 truncate">{m.full_name}</span>
                    <span className="block text-[11px] text-slate-400">{m.phone || 'নম্বর নেই'} • {taka(amount)}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {phone && <a className="pl-btn pl-btn-ghost !p-2" href={`tel:${phone}`} aria-label="কল"><Phone size={15} /></a>}
                    {phone && <a className="pl-btn pl-btn-ghost !p-2 !text-emerald-600" target="_blank" rel="noreferrer"
                      href={`https://wa.me/88${phone}?text=${text}`} aria-label="WhatsApp"><MessageCircle size={15} /></a>}
                    <button className={`pl-btn ${done ? 'pl-btn-primary' : 'pl-btn-ghost'} !px-2.5 !py-2 text-[11px]`}
                      onClick={() => toggle(m.id)}>
                      <CheckCircle2 size={14} /> {done ? 'মনে করানো হয়েছে' : 'মনে করানো হয়েছে?'}
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
        )}
    </div>
  )
}
