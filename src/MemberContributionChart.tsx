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
  color = '#AF50FF',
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
    <div
      className="p-4 lg:p-6 space-y-3 lg:space-y-4 text-white"
      style={{
        background: `linear-gradient(155deg, #1B0B33 0%, #120826 55%, #0A0614 100%)`,
        borderRadius: 22,
        border: '1px solid rgba(175,80,255,.35)',
        boxShadow: '0 26px 48px -20px rgba(0,0,0,.85), 0 0 44px -12px rgba(175,80,255,.45), inset 0 1.5px 0 rgba(255,255,255,.14), inset 0 -18px 28px rgba(0,0,0,.35)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold flex items-center gap-1" style={{ color: '#D09CFF' }}>
            <BarChart3 size={14} />
            <span>গত ১২ মাসের অবদান প্রবণতা</span>
          </p>
          <h3 className="font-extrabold text-[15px] lg:text-lg tracking-tight text-white">
            ব্যক্তিগত অনুদান ও মাসিক ফি গ্রাফ
          </h3>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-[10px] lg:text-[11px] text-white/70 font-semibold">১২ মাসে মোট অবদান</p>
          <p className="mint-num text-lg lg:text-[22px] leading-tight text-white">
            {taka(total12)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
        <div className="rounded-xl bg-white/10 p-2 border border-white/15">
          <p className="text-[10px] text-white/70 font-semibold">সক্রিয় মাস</p>
          <p className="text-xs font-extrabold text-white mt-0.5">
            {bn(activeMonths)}/১২ মাস
          </p>
        </div>
        <div className="rounded-xl bg-white/10 p-2 border border-white/15">
          <p className="text-[10px] text-white/70 font-semibold">সর্বোচ্চ অবদান</p>
          <p className="text-xs font-extrabold text-white mt-0.5">
            {bestMonth ? taka(bestMonth.total) : '৳০'}
          </p>
        </div>
        <div className="rounded-xl bg-white/10 p-2 border border-white/15">
          <p className="text-[10px] text-white/70 font-semibold">সেরা মাস</p>
          <p className="text-xs font-extrabold text-white mt-0.5 truncate">
            {bestMonth ? bestMonth.label : '—'}
          </p>
        </div>
      </div>

      <div className="w-full h-56 lg:h-80 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.18)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: 'rgba(255,255,255,.8)' }}
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,.35)' }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: 'rgba(255,255,255,.8)' }}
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
              formatter={(value: string) => (
                <span style={{ color: 'rgba(255,255,255,.88)' }}>
                  {value === 'donations' ? 'অনুদান' : 'মাসিক ফি'}
                </span>
              )}
              wrapperStyle={{ fontSize: 11 }}
            />
            <Bar dataKey="fees" stackId="contrib" fill="rgba(247,249,250,.35)" radius={[0, 0, 4, 4]} />
            <Bar dataKey="donations" stackId="contrib" fill="#C77DFF" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
