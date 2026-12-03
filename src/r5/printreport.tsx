import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'

// monthly_fees convention (Finance.tsx): { year: number, month: number 1–12, status:'paid', amount, paid_on }.
// Report income counts only status==='paid' fee rows for the selected year+month (Finance does the same when
// folding fees into income). Donations filter by donated_on, expenses by spent_on, both as 'YYYY-MM-DD' ranges.
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: any) => '৳' + bn(n)
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const sum = (a: any[]) => a.reduce((t, x) => t + Number(x.amount || 0), 0)

export default function PrintReport({ supabase, settings }: any) {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [don, setDon] = useState<any[]>([])
  const [exp, setExp] = useState<any[]>([])
  const [fees, setFees] = useState<any[]>([])
  const [funds, setFunds] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      const from = `${year}-${String(month).padStart(2, '0')}-01`
      const next = new Date(year, month, 1)
      const to = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`
      try {
        const [d, e, f, fu] = await Promise.all([
          supabase.from('donations').select('*').gte('donated_on', from).lt('donated_on', to),
          supabase.from('expenses').select('*').gte('spent_on', from).lt('spent_on', to),
          supabase.from('monthly_fees').select('*').eq('year', year).eq('month', month),
          supabase.from('funds').select('id, name').order('name'),
        ])
        if (!alive) return
        setDon(d.data || []); setExp(e.data || []); setFees(f.data || []); setFunds(fu.data || [])
      } catch { if (alive) { setDon([]); setExp([]); setFees([]); setFunds([]) } }
      if (alive) setLoading(false)
    })()
    return () => { alive = false }
  }, [supabase, month, year])

  const paidFees = fees.filter(f => f.status === 'paid')
  const feeTotal = sum(paidFees)
  const donTotal = sum(don)
  const expTotal = sum(exp)
  const income = donTotal + feeTotal
  const balance = income - expTotal
  const fundName = (id: string) => funds.find(f => f.id === id)?.name || 'অন্যান্য'
  const byFund = new Map<string, number>()
  for (const d of don) byFund.set(fundName(d.fund_id), (byFund.get(fundName(d.fund_id)) || 0) + Number(d.amount || 0))
  if (feeTotal) byFund.set('মাসিক ফি', (byFund.get('মাসিক ফি') || 0) + feeTotal)
  const byCat = new Map<string, number>()
  for (const e of exp) { const c = e.category || 'খরচ'; byCat.set(c, (byCat.get(c) || 0) + Number(e.amount || 0)) }
  const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() + 1 - i)

  const tableCls = 'w-full text-sm border-collapse'
  const thCls = 'text-left border-b border-slate-200 py-1.5 pr-2 font-bold text-slate-600'
  const tdCls = 'border-b border-slate-100 py-1.5 pr-2'

  return (
    <div className="space-y-3">
      <div className="print-hide flex flex-wrap gap-2 items-center">
        <select className="pl-input !w-auto" value={month} onChange={e => setMonth(Number(e.target.value))}>
          {MONTHS_BN.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select className="pl-input !w-auto" value={year} onChange={e => setYear(Number(e.target.value))}>
          {years.map(y => <option key={y} value={y}>{bn(y)}</option>)}
        </select>
        <span className="text-xs text-slate-400">{loading ? 'লোড হচ্ছে…' : 'মাস বদলালেই প্রতিবেদন হালনাগাদ হয়'}</span>
      </div>

      <div className="print-area pl-card p-5 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          {settings?.logo_url && <img src={settings.logo_url} alt="" className="w-12 h-12 rounded-xl object-contain" />}
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 leading-tight">{settings?.org_name || 'মানবসেবা ফাউন্ডেশন'}</h2>
            <p className="text-xs text-slate-500">{settings?.address || settings?.slogan || ''}</p>
          </div>
        </div>
        <h3 className="text-center font-extrabold text-slate-800">মাসিক আয়-ব্যয় প্রতিবেদন — {MONTHS_BN[month - 1]} {bn(year)}</h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[
            ['মোট আয়', taka(income)],
            ['মোট ব্যয়', taka(expTotal)],
            ['ফি আদায়', taka(feeTotal)],
            [balance >= 0 ? 'উদ্বৃত্ত' : 'ঘাটতি', taka(Math.abs(balance))],
          ].map(([label, v]) => (
            <div key={label} className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <p className="text-[11px] font-bold text-slate-500">{label}</p>
              <p className="text-lg font-extrabold text-slate-900 mt-0.5">{v}</p>
            </div>
          ))}
        </div>

        <div>
          <p className="font-bold text-sm mb-1">আয় — খাত অনুযায়ী</p>
          <table className={tableCls}>
            <thead><tr><th className={thCls}>খাত</th><th className={thCls + ' text-right'}>পরিমাণ</th></tr></thead>
            <tbody>
              {[...byFund.entries()].length === 0 && <tr><td className={tdCls} colSpan={2}>এই মাসে কোনো আয় নেই</td></tr>}
              {[...byFund.entries()].map(([k, v]) => (
                <tr key={k}><td className={tdCls}>{k}</td><td className={tdCls + ' text-right font-semibold'}>{taka(v)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <p className="font-bold text-sm mb-1">ব্যয় — ক্যাটাগরি অনুযায়ী</p>
          <table className={tableCls}>
            <thead><tr><th className={thCls}>ক্যাটাগরি</th><th className={thCls + ' text-right'}>পরিমাণ</th></tr></thead>
            <tbody>
              {[...byCat.entries()].length === 0 && <tr><td className={tdCls} colSpan={2}>এই মাসে কোনো ব্যয় নেই</td></tr>}
              {[...byCat.entries()].map(([k, v]) => (
                <tr key={k}><td className={tdCls}>{k}</td><td className={tdCls + ' text-right font-semibold'}>{taka(v)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-sm text-slate-700">ফি আদায়: এই মাসে <b>{bn(paidFees.length)} জন</b> সদস্য মাসিক ফি দিয়েছেন (মোট {taka(feeTotal)})।</p>

        <div className="flex justify-between pt-10 text-sm text-slate-600">
          <div className="text-center"><p className="border-t border-slate-400 pt-1 px-6">সভাপতি</p></div>
          <div className="text-center"><p className="border-t border-slate-400 pt-1 px-6">কোষাধ্যক্ষ</p></div>
        </div>
      </div>

      <button className="print-hide pl-btn pl-btn-primary w-full" onClick={() => window.print()}>
        <Printer size={16} /> প্রিন্ট / PDF করুন
      </button>
    </div>
  )
}
