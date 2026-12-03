import { useEffect, useState } from 'react'
import { Target } from 'lucide-react'
import { can } from './roles'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')

interface CollectionProgressBarProps {
  supabase: any
  settings?: any
  fallbackCollected?: number
  color?: string
  member?: any
  onNav?: (tab: string) => void
}

export default function CollectionProgressBar({
  supabase,
  settings: initialSettings,
  fallbackCollected = 0,
  color = '#AF50FF',
  member,
  onNav,
}: CollectionProgressBarProps) {
  const [row, setRow] = useState<any>(initialSettings || null)
  const [widthPct, setWidthPct] = useState(0)

  useEffect(() => {
    if (initialSettings) setRow(initialSettings)
  }, [initialSettings])

  useEffect(() => {
    let cancelled = false
    if (!supabase) return
    supabase
      .from('settings')
      .select('id, goal_title, target_amount, collected_amount, target_goal, current_collection')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (cancelled) return
        if (!error && data) {
          setRow((prev: any) => ({ ...(prev || {}), ...data }))
          return
        }
        // Fallback if specific columns are not yet migrated in live DB
        supabase
          .from('settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle()
          .then(({ data: allData }: any) => {
            if (!cancelled && allData) setRow(allData)
          })
          .catch(() => {})
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [supabase])

  const rawTarget = Number(
    row?.target_amount ?? row?.target_goal ?? row?.collection_goal ?? row?.goal ?? 0
  )
  const targetAmount = Number.isFinite(rawTarget) && rawTarget > 0 ? rawTarget : 200000

  const rawCollected = row?.collected_amount ?? row?.current_collection
  const hasSettingsCollected =
    rawCollected !== null &&
    rawCollected !== undefined &&
    rawCollected !== '' &&
    Number.isFinite(Number(rawCollected))

  const collectedAmount = hasSettingsCollected
    ? Math.max(0, Number(rawCollected))
    : Math.max(0, Number(fallbackCollected || 0))

  const pct =
    targetAmount > 0 ? Math.min(100, Math.round((collectedAmount / targetAmount) * 100)) : 0
  const remaining = Math.max(0, targetAmount - collectedAmount)
  const title = row?.goal_title || 'তহবিল সংগ্রহের লক্ষ্যমাত্রা'
  const canEdit = !!member && member.is_active !== false && can(member, 'manage_settings')

  // Animate width smoothly from 0% to target pct after mount / data load
  useEffect(() => {
    let raf1 = 0
    let raf2 = 0
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setWidthPct(pct)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [pct])

  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: color + '1a', color }}
          >
            <Target className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-green-700">সংগ্রহ অগ্রগতি</p>
            <h3 className="font-extrabold tracking-tight text-sm sm:text-base text-slate-900 truncate">{title}</h3>
          </div>
        </div>
        <span
          className="mint-num px-2.5 py-1 rounded-full text-sm shrink-0"
          style={{ background: color + '1a', color }}
        >
          {bn(pct)}%
        </span>
      </div>

      <div
        className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={title}
      >
        <div
          className="h-full rounded-full transition-[width] duration-1000 ease-out"
          style={{
            width: `${widthPct}%`,
            background: `linear-gradient(90deg, ${color}, #10b981)`,
          }}
        />
      </div>

      <div className="flex items-end justify-between text-xs gap-2 flex-wrap">
        <div>
          <span className="text-slate-400 block text-[11px] font-semibold mb-0.5">সংগৃহীত</span>
          <b className="mint-num text-lg leading-none" style={{ color }}>
            {taka(collectedAmount)}
          </b>
        </div>
        <div className="text-right">
          <span className="text-slate-400 block text-[11px] font-semibold mb-0.5">লক্ষ্যমাত্রা</span>
          <b className="mint-num text-lg leading-none text-slate-900">{taka(targetAmount)}</b>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1.5 border-t border-gray-100">
        <span>
          {remaining > 0
            ? `লক্ষ্যমাত্রা পূরণে বাকি ${taka(remaining)}`
            : 'আলহামদুলিল্লাহ! নির্ধারিত লক্ষ্যমাত্রা পূর্ণ হয়েছে'}
        </span>
        {canEdit && onNav && (
          <button
            type="button"
            onClick={() => onNav('admin')}
            className="font-semibold underline shrink-0"
            style={{ color }}
          >
            লক্ষ্য আপডেট করুন
          </button>
        )}
      </div>
    </section>
  )
}
