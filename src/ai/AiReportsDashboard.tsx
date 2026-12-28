import { useEffect, useState } from 'react'
import { Download, Loader2, Printer, BarChart3 } from 'lucide-react'
import { feeFor } from '../feeRate'
import { can } from '../roles'
import { buildFoundationAiContext } from './aiContext'
import { isSupabaseConfigured, sendAiChat } from './aiService'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './types'

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const taka = (n: number) => '৳' + Math.round(Number(n || 0)).toLocaleString('bn-BD')
const sum = (a: any[], k = 'amount') => a.reduce((s, x) => s + Number(x?.[k] || 0), 0)

export default function AiReportsDashboard({ supabase, settings, member, user }: any) {
  const now = new Date()
  const cy = now.getFullYear()
  const cm = now.getMonth() + 1
  const [year, setYear] = useState(cy)
  const [data, setData] = useState<any>(null)
  const [aiSummary, setAiSummary] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiErr, setAiErr] = useState('')

  const isMember = !!member && member.is_active !== false
  const canViewDetails =
    isMember &&
    (can(member, '*') ||
      can(member, 'edit_finance') ||
      ['admin', 'president', 'general_secretary', 'cashier'].includes(member.role))

  async function load() {
    const [f, d, e, fe, pr, p] = await Promise.all([
      supabase.from('funds').select('*').order('name'),
      supabase.from('donations').select('*'),
      supabase.from('expenses').select('*'),
      supabase.from('monthly_fees').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('public_members').select('id, full_name, member_code, role, joined_at').order('full_name'),
    ])

    let extraContribs: any[] = []
    let openingBalances: any[] = []
    try {
      const [mc, ob] = await Promise.all([
        supabase.from('monthly_member_contributions').select('*'),
        supabase.from('member_opening_balances').select('*'),
      ])
      if (!mc.error) extraContribs = mc.data || []
      if (!ob.error) openingBalances = ob.data || []
    } catch {}

    setData({
      funds: f.data || [],
      donations: d.data || [],
      expenses: e.data || [],
      fees: (fe.data || []).filter((x: any) => x.status === 'paid'),
      projects: pr.data || [],
      people: p.data || [],
      extraContribs,
      openingBalances,
    })
  }

  useEffect(() => {
    load()
  }, [])

  if (!data) {
    return <p className="text-center text-sm text-gray-500 py-8">আর্থিক রিপোর্ট লোড হচ্ছে...</p>
  }

  const { funds, donations, expenses, fees, projects, people, extraContribs, openingBalances } = data

  const donYear = donations.filter((d: any) =>
    String(d.donated_on || d.created_at || '').startsWith(String(year))
  )
  const expYear = expenses.filter((e: any) =>
    String(e.spent_on || e.created_at || '').startsWith(String(year))
  )
  const feeYear = fees.filter((f: any) => Number(f.year) === year)
  const extraYear = extraContribs.filter((c: any) => Number(c.contribution_year) === year)

  const totalHistoricalOpen = sum(openingBalances, 'total_historical_paid')
  const totalInAll = sum(donations) + sum(fees) + sum(extraContribs, 'paid_amount')
  const totalOutAll = sum(expenses)
  const netBalanceAll = totalInAll - totalOutAll

  const totalInYear = sum(donYear) + sum(feeYear) + sum(extraYear, 'paid_amount')
  const totalOutYear = sum(expYear)

  // Income by 7 categories (selected year)
  const incomeCatMap: Record<string, number> = {}
  INCOME_CATEGORIES.forEach(c => {
    incomeCatMap[c] = 0
  })
  donYear.forEach((d: any) => {
    const k = d.category && INCOME_CATEGORIES.includes(d.category) ? d.category : 'সাধারণ অনুদান'
    incomeCatMap[k] = (incomeCatMap[k] || 0) + Number(d.amount || 0)
  })
  incomeCatMap['সদস্যদের মাসিক চাঁদা'] += sum(feeYear) + sum(extraYear, 'paid_amount')

  // Expense by 9 categories (selected year)
  const expenseCatMap: Record<string, number> = {}
  EXPENSE_CATEGORIES.forEach(c => {
    expenseCatMap[c] = 0
  })
  expYear.forEach((e: any) => {
    const k = e.category && EXPENSE_CATEGORIES.includes(e.category) ? e.category : 'অন্যান্য ব্যয়'
    expenseCatMap[k] = (expenseCatMap[k] || 0) + Number(e.amount || 0)
  })

  // Monthly chart arrays (12 months for selected year)
  const monthlyIn = MONTHS.map((_, i) => {
    const m = i + 1
    const ym = `${year}-${String(m).padStart(2, '0')}`
    const dAmt = sum(donYear.filter((d: any) => String(d.donated_on || d.created_at || '').startsWith(ym)))
    const fAmt = sum(feeYear.filter((f: any) => Number(f.month) === m))
    const eAmt = sum(extraYear.filter((c: any) => Number(c.contribution_month) === m), 'paid_amount')
    return dAmt + fAmt + eAmt
  })
  const monthlyOut = MONTHS.map((_, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, '0')}`
    return sum(expYear.filter((e: any) => String(e.spent_on || e.created_at || '').startsWith(ym)))
  })
  const maxMonthVal = Math.max(1, ...monthlyIn, ...monthlyOut)

  // Member-wise monthly summary (supports partial & multi-payment!)
  const visibleMembers = canViewDetails
    ? people
    : people.filter((p: any) => member && p.id === member.id)

  const memberMatrix = visibleMembers.map((p: any) => {
    const joined = p.joined_at ? new Date(p.joined_at) : null
    const jy = joined ? joined.getFullYear() : 0
    const jm = joined ? joined.getMonth() + 1 : 0
    const maxMonth = year < cy ? 12 : year === cy ? cm : 0

    let expectedTotal = 0
    let paidTotal = 0
    let dueTotal = 0

    for (let m = 1; m <= maxMonth; m++) {
      if (joined && (year < jy || (year === jy && m < jm))) continue
      const expAmt = feeFor(settings, p.id, year, m)
      const fPaid = sum(feeYear.filter((f: any) => f.member_id === p.id && Number(f.month) === m))
      const cPaid = sum(
        extraYear.filter((c: any) => c.member_id === p.id && Number(c.contribution_month) === m),
        'paid_amount'
      )
      const paidM = fPaid + cPaid
      expectedTotal += expAmt
      paidTotal += paidM
      dueTotal += Math.max(0, expAmt - paidM)
    }

    const extraDon = sum(donYear.filter((d: any) => d.member_id === p.id))
    return {
      id: p.id,
      full_name: p.full_name,
      member_code: p.member_code || '-',
      expectedTotal,
      paidTotal,
      dueTotal,
      extraDon,
    }
  })

  function downloadCsv() {
    const lines: string[] = [
      ['সাল', 'ধরন', 'নাম / ক্যাটাগরি', 'নির্ধারিত / বিবরণ', 'জমা / পরিমাণ', 'বকেয়া'].join(','),
    ]
    Object.entries(incomeCatMap).forEach(([cat, val]) => {
      lines.push([year, 'আয়', `"${cat}"`, '""', val, 0].join(','))
    })
    Object.entries(expenseCatMap).forEach(([cat, val]) => {
      lines.push([year, 'ব্যয়', `"${cat}"`, '""', val, 0].join(','))
    })
    memberMatrix.forEach((m: any) => {
      lines.push(
        [year, 'সদস্য চাঁদা', `"${m.full_name} (${m.member_code})"`, m.expectedTotal, m.paidTotal, m.dueTotal].join(',')
      )
    })
    const csv = '\uFEFF' + lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `manobseba-report-${year}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function generateAiReport() {
    setAiBusy(true)
    setAiErr('')
    try {
      const ctx = await buildFoundationAiContext({
        supabase,
        member,
        user,
        settings,
        activeTab: 'ai',
      })
      const res = await sendAiChat({
        supabase,
        messages: [
          {
            role: 'user',
            content: `${year} সালের ফাউন্ডেশনের প্রকৃত আয়, ব্যয়, উদ্বৃত্ত, শীর্ষ বকেয়া ও প্রকল্পের অবস্থা বিশ্লেষণ করে একটি সংক্ষিপ্ত ও পেশাদার বাংলা আর্থিক সারসংক্ষেপ রিপোর্ট তৈরি করে দাও। শুধু প্রকৃত তথ্য ব্যবহার করবে।`,
          },
        ],
        systemContext: ctx,
        member,
        lang: 'bn',
      })
      setAiSummary(res.reply || '')
    } catch (err: any) {
      setAiErr(err?.message || 'AI রিপোর্ট তৈরি করা যায়নি।')
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <style>{`@media print { header, nav, button.no-print { display: none !important; } }`}</style>

      {/* Top Controls */}
      <div className="bg-white rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-base">স্বচ্ছ আর্থিক রিপোর্ট ও বিশ্লেষণ</h3>
          <p className="text-[11px] text-gray-500">
            {isSupabaseConfigured() ? 'লাইভ Supabase ডাটাবেজ হতে প্রাপ্ত প্রকৃত হিসাব' : 'স্থানীয় প্রিভিউ ডাটা'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <select
            className="border rounded-xl px-2.5 py-1.5 text-sm bg-white font-semibold"
            value={year}
            onChange={e => setYear(Number(e.target.value))}
          >
            {[cy + 1, cy, cy - 1, cy - 2, cy - 3].map(y => (
              <option key={y} value={y}>
                {y} সাল
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold"
          >
            <Download size={14} />
            <span>CSV / Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold"
          >
            <Printer size={14} />
            <span>PDF / প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-white rounded-2xl p-3.5 shadow-sm border-l-4 border-[var(--prem-primary)]">
          <p className="text-[11px] text-gray-500">সর্বমোট আয়</p>
          <p className="font-bold text-base text-[var(--prem-primary)] tabular-nums">{taka(totalInAll)}</p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 shadow-sm border-l-4 border-rose-600">
          <p className="text-[11px] text-gray-500">সর্বমোট ব্যয়</p>
          <p className="font-bold text-base text-rose-600 tabular-nums">{taka(totalOutAll)}</p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 shadow-sm border-l-4 border-sky-600">
          <p className="text-[11px] text-gray-500">বর্তমান নিট তহবিল</p>
          <p className="font-bold text-base tabular-nums">{taka(netBalanceAll)}</p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 shadow-sm border-l-4 border-amber-500">
          <p className="text-[11px] text-gray-500">{year} সালের আয় / ব্যয়</p>
          <p className="font-bold text-xs tabular-nums">
            +{taka(totalInYear)} / −{taka(totalOutYear)}
          </p>
          {totalHistoricalOpen > 0 && (
            <p className="text-[10px] text-gray-400">পূর্ব জের: {taka(totalHistoricalOpen)}</p>
          )}
        </div>
      </div>

      {/* AI Narrative Summary Button */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2 border border-slate-200">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="font-bold text-sm flex items-center gap-1.5">
            <BarChart3 size={16} className="text-[var(--prem-primary)]" />
            <span>মানবসেবা AI আর্থিক বিশ্লেষণ</span>
          </h4>
          <button
            type="button"
            disabled={aiBusy}
            onClick={generateAiReport}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--prem-primary)] text-white text-xs font-bold disabled:opacity-50"
          >
            {aiBusy ? <Loader2 size={14} className="animate-spin" /> : <BarChart3 size={14} />}
            <span>{aiBusy ? 'বিশ্লেষণ চলছে...' : 'AI সারসংক্ষেপ তৈরি করুন'}</span>
          </button>
        </div>
        {aiErr && <p className="text-xs text-rose-600">{aiErr}</p>}
        {aiSummary && (
          <div className="rounded-xl bg-slate-50/70 p-3 text-xs leading-relaxed whitespace-pre-wrap">
            {aiSummary}
          </div>
        )}
      </div>

      {/* Monthly Chart */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm">{year} সালের মাসিক আয় বনাম ব্যয়</h4>
          <div className="flex gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--prem-primary)]" /> আয়
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> ব্যয়
            </span>
          </div>
        </div>
        <div className="grid grid-cols-12 gap-1 items-end pt-3" style={{ height: 140 }}>
          {MONTHS.map((m, i) => (
            <div key={m} className="h-full flex flex-col justify-end items-center gap-1">
              <div className="w-full flex items-end justify-center gap-0.5 flex-1">
                <div
                  className="w-1/2 rounded-t bg-[var(--prem-primary)]"
                  title={`${m} আয়: ${taka(monthlyIn[i])}`}
                  style={{ height: `${(monthlyIn[i] / maxMonthVal) * 100}%`, minHeight: monthlyIn[i] > 0 ? 4 : 0 }}
                />
                <div
                  className="w-1/2 rounded-t bg-rose-500"
                  title={`${m} ব্যয়: ${taka(monthlyOut[i])}`}
                  style={{ height: `${(monthlyOut[i] / maxMonthVal) * 100}%`, minHeight: monthlyOut[i] > 0 ? 4 : 0 }}
                />
              </div>
              <span className="text-[9px] text-gray-500">{m}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 7 Income Categories & 9 Expense Categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
          <h4 className="font-bold text-sm text-[var(--prem-primary)]">৭টি খাত অনুযায়ী আয় ({year})</h4>
          <div className="space-y-1.5 text-xs">
            {INCOME_CATEGORIES.map(cat => {
              const val = incomeCatMap[cat] || 0
              const pct = totalInYear > 0 ? Math.round((val / totalInYear) * 100) : 0
              return (
                <div key={cat} className="space-y-0.5">
                  <div className="flex justify-between">
                    <span>{cat}</span>
                    <b className="tabular-nums">{taka(val)}</b>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-[var(--prem-primary)]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
          <h4 className="font-bold text-sm text-rose-600">৯টি খাত অনুযায়ী ব্যয় ({year})</h4>
          <div className="space-y-1.5 text-xs">
            {EXPENSE_CATEGORIES.map(cat => {
              const val = expenseCatMap[cat] || 0
              const pct = totalOutYear > 0 ? Math.round((val / totalOutYear) * 100) : 0
              return (
                <div key={cat} className="space-y-0.5">
                  <div className="flex justify-between">
                    <span>{cat}</span>
                    <b className="tabular-nums">{taka(val)}</b>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Fund & Project Status */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <h4 className="font-bold text-sm">তহবিল ও প্রকল্পভিত্তিক হিসাব</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-2">তহবিল / প্রকল্প</th>
                <th className="py-2 px-2 text-right">জমা</th>
                <th className="py-2 px-2 text-right">খরচ</th>
                <th className="py-2 pl-2 text-right">অবশিষ্ট</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {funds.map((f: any) => {
                const fIn = sum(donations.filter((d: any) => d.fund_id === f.id))
                const fOut = sum(expenses.filter((e: any) => e.fund_id === f.id))
                return (
                  <tr key={f.id}>
                    <td className="py-2 pr-2 font-medium">{f.name}</td>
                    <td className="py-2 px-2 text-right text-[var(--prem-primary)] tabular-nums">{taka(fIn)}</td>
                    <td className="py-2 px-2 text-right text-rose-600 tabular-nums">{taka(fOut)}</td>
                    <td className="py-2 pl-2 text-right font-bold tabular-nums">{taka(fIn - fOut)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {projects.length > 0 && (
          <p className="text-[11px] text-gray-500 pt-1">
            সক্রিয় প্রকল্প: {projects.filter((p: any) => p.status === 'active').length}টি (মোট{' '}
            {projects.length}টি)
          </p>
        )}
      </div>

      {/* Member-wise Monthly Dues Table */}
      {memberMatrix.length > 0 && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
          <h4 className="font-bold text-sm">
            {canViewDetails
              ? `সদস্যভিত্তিক মাসিক চাঁদা ও বকেয়া (${year} সাল)`
              : `আপনার মাসিক চাঁদার সারসংক্ষেপ (${year} সাল)`}
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="py-2 pr-2">সদস্য</th>
                  <th className="py-2 px-2 text-right">নির্ধারিত</th>
                  <th className="py-2 px-2 text-right">জমা</th>
                  <th className="py-2 px-2 text-right">বকেয়া</th>
                  <th className="py-2 pl-2 text-right">অতিরিক্ত দান</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {memberMatrix.map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-2">
                      <div className="font-semibold">{m.full_name}</div>
                      <div className="text-[10px] text-gray-400">{m.member_code}</div>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{taka(m.expectedTotal)}</td>
                    <td className="py-2 px-2 text-right text-[var(--prem-primary)] font-semibold tabular-nums">
                      {taka(m.paidTotal)}
                    </td>
                    <td
                      className={
                        'py-2 px-2 text-right font-bold tabular-nums ' +
                        (m.dueTotal > 0 ? 'text-rose-600' : 'text-[var(--prem-primary)]')
                      }
                    >
                      {taka(m.dueTotal)}
                    </td>
                    <td className="py-2 pl-2 text-right tabular-nums">{taka(m.extraDon)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
