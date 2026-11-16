import { useEffect, useMemo, useState } from 'react'
import { Activity, CalendarDays, ChevronRight, HeartHandshake, UserPlus } from 'lucide-react'
import { fmtDT } from './time'
import { playSound } from './sound'

type ActivityKind = 'all' | 'donation' | 'member' | 'event'

interface ActivityItem {
  id: string
  kind: Exclude<ActivityKind, 'all'>
  title: string
  subtitle: string
  meta: string
  timestamp: string
  sortMs: number
  amount?: number
  targetTab: string
}

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')

export default function RecentActivityFeed({
  supabase,
  color = '#087a43',
  isMem,
  onNav,
}: {
  supabase: any
  color?: string
  isMem: boolean
  onNav: (tab: any) => void
}) {
  const [filter, setFilter] = useState<ActivityKind>('all')
  const [items, setItems] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let dead = false

    Promise.all([
      supabase
        .from('donations')
        .select('id, amount, donor_name, member_id, fund_id, category, donated_on, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('public_members')
        .select('id, full_name, district, role, member_code, created_at, joined_at, is_active')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('events')
        .select('id, title, type, event_date, location, created_at')
        .gte('event_date', new Date(Date.now() - 12 * 3600 * 1000).toISOString())
        .order('event_date', { ascending: true })
        .limit(6),
      supabase.from('funds').select('id, name'),
    ])
      .then(([donRes, memRes, evRes, fundRes]: any) => {
        if (dead) return
        const fundList = fundRes?.data || []
        const memList = memRes?.data || []
        const feed: ActivityItem[] = []

        ;(donRes?.data || []).forEach((d: any) => {
          const matchedMem = d.member_id ? memList.find((m: any) => m.id === d.member_id) : null
          const donor = matchedMem?.full_name || d.donor_name || 'মানবিক দাতা'
          const fundName =
            fundList.find((f: any) => f.id === d.fund_id)?.name || d.category || 'সাধারণ তহবিল'
          const ts = d.created_at || d.donated_on || new Date().toISOString()
          const ms = new Date(ts).getTime()
          feed.push({
            id: 'don-' + d.id,
            kind: 'donation',
            title: `${donor} — ${taka(d.amount)} অনুদান`,
            subtitle: `তহবিল: ${fundName}`,
            meta: fmtDT(ts),
            timestamp: ts,
            sortMs: Number.isFinite(ms) ? ms : 0,
            amount: Number(d.amount || 0),
            targetTab: isMem ? 'finance' : 'home',
          })
        })

        memList.forEach((m: any, idx: number) => {
          const ts = m.joined_at || m.created_at || new Date(Date.now() - (idx + 2) * 86400000).toISOString()
          const ms = new Date(ts).getTime()
          feed.push({
            id: 'mem-' + m.id,
            kind: 'member',
            title: `নতুন সদস্য: ${m.full_name}`,
            subtitle: [m.district, m.member_code ? `কোড: ${m.member_code}` : '']
              .filter(Boolean)
              .join(' · ') || 'ফাউন্ডেশন পরিবারে নতুন যুক্ত হয়েছেন',
            meta: fmtDT(ts),
            timestamp: ts,
            sortMs: Number.isFinite(ms) ? ms : 0,
            targetTab: isMem ? 'members' : 'apply',
          })
        })

        ;(evRes?.data || []).forEach((ev: any) => {
          const ts = ev.event_date || ev.created_at || new Date().toISOString()
          const ms = new Date(ts).getTime()
          feed.push({
            id: 'ev-' + ev.id,
            kind: 'event',
            title: `আসন্ন ইভেন্ট: ${ev.title}`,
            subtitle: ev.location ? `স্থান: ${ev.location}` : 'ফাউন্ডেশন কর্মসূচি',
            meta: fmtDT(ts),
            timestamp: ts,
            sortMs: Number.isFinite(ms) ? ms : 0,
            targetTab: 'calendar',
          })
        })

        // Sort newest / nearest chronologically
        feed.sort((a, b) => {
          const now = Date.now()
          const aDist = a.kind === 'event' ? Math.max(0, a.sortMs - now) : Math.max(0, now - a.sortMs)
          const bDist = b.kind === 'event' ? Math.max(0, b.sortMs - now) : Math.max(0, now - b.sortMs)
          return aDist - bDist
        })

        setItems(feed)
        setLoading(false)
      })
      .catch(() => {
        if (!dead) setLoading(false)
      })

    return () => {
      dead = true
    }
  }, [isMem])

  const filtered = useMemo(() => {
    const list = filter === 'all' ? items : items.filter(i => i.kind === filter)
    return list.slice(0, 10)
  }, [items, filter])

  const counts = useMemo(
    () => ({
      all: items.length,
      donation: items.filter(i => i.kind === 'donation').length,
      member: items.filter(i => i.kind === 'member').length,
      event: items.filter(i => i.kind === 'event').length,
    }),
    [items]
  )

  return (
    <section className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-emerald-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold flex items-center gap-1.5" style={{ color }}>
            <Activity size={14} />
            <span>লাইভ টাইমলাইন</span>
          </p>
          <h2 className="text-lg font-extrabold text-slate-900">
            সাম্প্রতিক কার্যক্রম (Recent Activity)
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            playSound('tap')
            onNav('calendar')
          }}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
        >
          <span>ইভেন্ট দেখুন</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* ক্যাটাগরি ফিল্টার */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
        {(
          [
            ['all', `সব (${bn(counts.all)})`],
            ['donation', `অনুদান (${bn(counts.donation)})`],
            ['member', `সদস্য (${bn(counts.member)})`],
            ['event', `ইভেন্ট (${bn(counts.event)})`],
          ] as [ActivityKind, string][]
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              playSound('tap')
              setFilter(k)
            }}
            className={
              'flex-1 min-h-[36px] px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition ' +
              (filter === k
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900')
            }
          >
            {lbl}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-4">
          এই বিভাগে সাম্প্রতিক কোনো কার্যক্রম পাওয়া যায়নি।
        </p>
      ) : (
        <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
          {filtered.map(item => {
            const Icon =
              item.kind === 'donation'
                ? HeartHandshake
                : item.kind === 'member'
                  ? UserPlus
                  : CalendarDays
            const iconBg =
              item.kind === 'donation'
                ? '#ecfdf5'
                : item.kind === 'member'
                  ? '#eff6ff'
                  : '#fffbeb'
            const iconColor =
              item.kind === 'donation'
                ? '#059669'
                : item.kind === 'member'
                  ? '#2563eb'
                  : '#d97706'
            const kindLabel =
              item.kind === 'donation'
                ? 'অনুদান'
                : item.kind === 'member'
                  ? 'নতুন নিবন্ধন'
                  : 'আসন্ন ইভেন্ট'

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playSound('tap')
                  onNav(item.targetTab)
                }}
                className="w-full py-3 flex items-center gap-3 text-left hover:bg-slate-50/80 rounded-xl px-1.5 transition"
              >
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: iconBg, color: iconColor }}
                >
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {kindLabel} · {item.meta}
                  </p>
                  <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                  <p className="text-xs text-slate-600 truncate">{item.subtitle}</p>
                </div>
                <ChevronRight size={16} className="text-slate-400 shrink-0" />
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
