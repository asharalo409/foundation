import { useEffect, useState } from 'react'
import { Heart, HandHeart, Sparkles, Sun, ThumbsUp } from 'lucide-react'
import { playSound } from './sound'

export type ReactionKey = 'like' | 'love' | 'support' | 'pray' | 'celebrate'

interface ReactionDef {
  key: ReactionKey
  label: string
  color: string
  bg: string
  Icon: typeof ThumbsUp
}

const REACTIONS: ReactionDef[] = [
  { key: 'like', label: 'পছন্দ', color: '#0284c7', bg: '#e0f2fe', Icon: ThumbsUp },
  { key: 'love', label: 'ভালোবাসা', color: '#e11d48', bg: '#ffe4e6', Icon: Heart },
  { key: 'support', label: 'সহমর্মিতা', color: '#059669', bg: '#dcfce7', Icon: HandHeart },
  { key: 'pray', label: 'দোয়া', color: '#d97706', bg: '#fef3c7', Icon: Sun },
  { key: 'celebrate', label: 'অভিনন্দন', color: '#7c3aed', bg: '#ede9fe', Icon: Sparkles },
]

const LOCAL_KEY = 'manobseba-notice-reactions-v1'
const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')

function readLocal(): Record<string, Record<string, boolean>> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

function writeLocal(data: Record<string, Record<string, boolean>>) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
  } catch {}
}

export default function NoticeReactions({
  supabase,
  noticeId,
  member,
  accent = '#087a43',
  compact = false,
}: {
  supabase: any
  noticeId: string
  member?: any
  accent?: string
  compact?: boolean
}) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [mine, setMine] = useState<Record<string, boolean>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const memberId = member?.id && member?.is_active !== false ? String(member.id) : null

  useEffect(() => {
    let dead = false
    async function load() {
      const localMap = readLocal()
      const localForNotice = localMap[noticeId] || {}

      const { data, error } = await supabase
        .from('notice_reactions')
        .select('reaction, member_id')
        .eq('notice_id', noticeId)

      if (dead) return

      const nextCounts: Record<string, number> = {}
      const nextMine: Record<string, boolean> = {}

      if (!error && Array.isArray(data)) {
        data.forEach((row: any) => {
          const rk = String(row.reaction || '')
          if (!rk) return
          nextCounts[rk] = (nextCounts[rk] || 0) + 1
          if (memberId && String(row.member_id) === memberId) {
            nextMine[rk] = true
          }
        })
      }

      // Include local fallback reactions (for visitors or when table is not yet created)
      Object.entries(localForNotice).forEach(([rk, active]) => {
        if (active && !nextMine[rk]) {
          nextMine[rk] = true
          nextCounts[rk] = (nextCounts[rk] || 0) + 1
        }
      })

      setCounts(nextCounts)
      setMine(nextMine)
    }

    if (noticeId) load()
    return () => {
      dead = true
    }
  }, [noticeId, memberId])

  async function toggle(rk: ReactionKey) {
    if (busyKey) return
    const wasOn = !!mine[rk]
    const nextOn = !wasOn

    playSound(nextOn ? 'pop' : 'tap')

    // Optimistic UI update
    setMine(prev => ({ ...prev, [rk]: nextOn }))
    setCounts(prev => ({
      ...prev,
      [rk]: Math.max(0, (prev[rk] || 0) + (nextOn ? 1 : -1)),
    }))

    // Always persist in localStorage fallback if visitor or DB fails
    const saveToLocal = () => {
      const all = readLocal()
      const cur = { ...(all[noticeId] || {}) }
      if (nextOn) cur[rk] = true
      else delete cur[rk]
      all[noticeId] = cur
      writeLocal(all)
    }

    if (!memberId) {
      saveToLocal()
      return
    }

    setBusyKey(rk)
    try {
      if (nextOn) {
        const { error } = await supabase
          .from('notice_reactions')
          .insert({ notice_id: noticeId, member_id: memberId, reaction: rk })
        if (error) saveToLocal()
      } else {
        const { error } = await supabase
          .from('notice_reactions')
          .delete()
          .match({ notice_id: noticeId, member_id: memberId, reaction: rk })
        // Also clear any prior local fallback entry
        const all = readLocal()
        if (all[noticeId]?.[rk]) {
          delete all[noticeId][rk]
          writeLocal(all)
        }
        if (error) {
          saveToLocal()
        }
      }
    } catch {
      saveToLocal()
    } finally {
      setBusyKey(null)
    }
  }

  const totalReactions = Object.values(counts).reduce((sum, v) => sum + Number(v || 0), 0)

  return (
    <div className="pt-2 border-t border-slate-100 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {REACTIONS.map(({ key, label, color, bg, Icon }) => {
          const active = !!mine[key]
          const count = counts[key] || 0
          return (
            <button
              key={key}
              type="button"
              disabled={busyKey === key}
              onClick={() => toggle(key)}
              aria-pressed={active}
              title={label}
              className={
                'inline-flex items-center gap-1.5 rounded-xl border transition-all active:scale-95 whitespace-nowrap ' +
                (compact ? 'min-h-[36px] px-2.5 py-1 text-[11px]' : 'min-h-[40px] px-3 py-1.5 text-xs') +
                ' ' +
                (active
                  ? 'font-bold shadow-xs'
                  : 'bg-slate-50/80 border-slate-200/80 text-slate-600 hover:bg-slate-100')
              }
              style={
                active
                  ? {
                      background: bg,
                      borderColor: color,
                      color,
                    }
                  : undefined
              }
            >
              <Icon
                size={compact ? 13 : 14}
                style={active ? { color } : undefined}
                fill={active && key === 'love' ? color : 'none'}
              />
              <span>{label}</span>
              {count > 0 && (
                <span className="font-extrabold tabular-nums">{bn(count)}</span>
              )}
            </button>
          )
        })}
      </div>
      {totalReactions > 0 && (
        <p className="text-[11px] text-slate-500 tabular-nums">
          মোট প্রতিক্রিয়া: <b style={{ color: accent }}>{bn(totalReactions)}</b> জন
        </p>
      )}
    </div>
  )
}
