import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { feeFor } from './feeRate'

const MONTHS_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const MONTHS_FULL = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')

export default function MemberContributionChart({
  don,
  fees,
  settings,
  memberId,
  color = '#087a43',
}: {
  don: any[]
  fees: any[]
  settings: any
  memberId: string
  color?: string
}) {
  const { data, total12, bestMonth, activeMonths } = useMemo(() => {
    const now = new Date()
    const buckets: {
      key: string
      label: string
      fullLabel: string
      donations: number
      fees: number
      total: number
    }[] = []

    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const y = d.getFullYear()
      const m = d.getMonth() + 1
      const key = `${y}-${String(m).padStart(2, '0')}`
      buckets.push({
        key,
        label: MONTHS_SHORT[m - 1],
        fullLabel: `${MONTHS_FULL[m - 1]} ${bn(y)}`,
        donations: 0,
        fees: 0,
        total: 0,
      })
    }

    const byKey = new Map(buckets.map(b => [b.key, b]))

    don.forEach(d => {
      const raw = d.donated_on || d.created_at
      if (!raw) return
      const dt = new Date(raw)
      if (!Number.isFinite(dt.getTime())) return
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
      const bucket = byKey.get(k)
      if (bucket) {
        bucket.donations += Number(d.amount || 0)
      }
    })

    fees.forEach(f => {
      if (f.status !== 'paid') return
      const k = `${f.year}-${String(f.month).padStart(2, '0')}`
      const bucket = byKey.get(k)
      if (bucket) {
        const amt = Number(f.amount || 0) || feeFor(settings, memberId, f.year, f.month)
        bucket.fees += Number(amt || 0)
      }
    })

    let sum = 0
    let best = buckets[0]
    let active = 0

    buckets.forEach(b => {
      b.total = b.donations + b.fees
      sum += b.total
      if (b.total > 0) active++
      if (!best || b.total > best.total) best = b
    })

    return {
      data: buckets,
      total12: sum,
      bestMonth: best && best.total > 0 ? best : null,
      activeMonths: active,
    }
  }, [don, fees, settings, memberId])

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold flex items-center gap-1" style={{ color }}>
            <BarChart3 size={14} />
            <span>গত ১২ মাসের অবদান প্রবণতা</span>
          </p>
          <h3 className="font-bold text-sm text-slate-900">
            ব্যক্তিগত অনুদান ও মাসিক ফি গ্রাফ
          </h3>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-[10px] text-slate-500">১২ মাসে মোট অবদান</p>
          <p className="text-sm font-extrabold" style={{ color }}>
            {taka(total12)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
        <div className="rounded-xl bg-slate-50 p-2 border border-slate-100">
          <p className="text-[10px] text-slate-500">সক্রিয় মাস</p>
          <p className="text-xs font-extrabold text-slate-800 mt-0.5">
            {bn(activeMonths)}/১২ মাস
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-2 border border-slate-100">
          <p className="text-[10px] text-slate-500">সর্বোচ্চ অবদান</p>
          <p className="text-xs font-extrabold text-emerald-700 mt-0.5">
            {bestMonth ? taka(bestMonth.total) : '৳০'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-2 border border-slate-100">
          <p className="text-[10px] text-slate-500">সেরা মাস</p>
          <p className="text-xs font-extrabold text-sky-700 mt-0.5 truncate">
            {bestMonth ? bestMonth.label : '—'}
          </p>
        </div>
      </div>

      <div className="w-full h-56 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
            />
            <Tooltip
              formatter={(value: any, name: any) => [
                taka(Number(value || 0)),
                name === 'donations' ? 'অনুদান' : 'মাসিক ফি',
              ]}
              labelFormatter={(_lbl: any, payload: any) => payload?.[0]?.payload?.fullLabel || ''}
              contentStyle={{
                borderRadius: 12,
                borderColor: '#cbd5e1',
                fontSize: 12,
              }}
            />
            <Legend
              formatter={(value: string) => (value === 'donations' ? 'অনুদান' : 'মাসিক ফি')}
              wrapperStyle={{ fontSize: 11 }}
            />
            <Bar dataKey="fees" stackId="contrib" fill="#0284c7" radius={[0, 0, 4, 4]} />
            <Bar dataKey="donations" stackId="contrib" fill={color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
