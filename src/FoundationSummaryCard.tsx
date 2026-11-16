import { useEffect, useState } from 'react'
import {
  Users, FolderKanban, TrendingUp, HeartHandshake, Sparkles, RefreshCw,
} from 'lucide-react'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')
const compact = (n: number) => {
  const f = (x: number) => bn(Number(x.toFixed(1)))
  if (n >= 1e7) return '৳' + f(n / 1e7) + ' কোটি'
  if (n >= 1e5) return '৳' + f(n / 1e5) + ' লাখ'
  return taka(n)
}

interface Props {
  supabase: any
  settings: any
  color: string
  isMem?: boolean
  onNav: (tab: string) => void
  onScrollTo?: (id: string) => void
  fallbackTotalDonations?: number
  fallbackFamilies?: number
  fallbackPublicMemberCount?: number
}

export default function FoundationSummaryCard({
  supabase,
  settings,
  color,
  isMem = false,
  onNav,
  onScrollTo,
  fallbackTotalDonations = 0,
  fallbackFamilies = 0,
  fallbackPublicMemberCount = 0,
}: Props) {
  const [totalMembers, setTotalMembers] = useState(fallbackPublicMemberCount)
  const [activeMembers, setActiveMembers] = useState(fallbackPublicMemberCount)
  const [activeProjects, setActiveProjects] = useState(0)
  const [totalDonations, setTotalDonations] = useState(fallbackTotalDonations)
  const [familiesHelped, setFamiliesHelped] = useState(fallbackFamilies)
  const [aiSummary, setAiSummary] = useState('')
  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingAi, setLoadingAi] = useState(false)

  useEffect(() => {
    let alive = true
    async function fetchStats() {
      try {
        const [memRes, pubRes, projRes, donRes, relRes] = await Promise.all([
          supabase.from('members').select('id, is_active'),
          supabase.from('public_members').select('id, is_active'),
          supabase.from('projects').select('id, status').eq('status', 'active'),
          supabase.from('donations').select('amount'),
          supabase.from('relief_locations').select('families_helped'),
        ])
        if (!alive) return

        const memRows =
          !memRes?.error && Array.isArray(memRes?.data) && memRes.data.length > 0
            ? memRes.data
            : Array.isArray(pubRes?.data)
              ? pubRes.data
              : []

        const tm = memRows.length || fallbackPublicMemberCount
        const am = memRows.filter((m: any) => m.is_active !== false).length || tm
        const ap = Array.isArray(projRes?.data) ? projRes.data.length : 0
        const td = Array.isArray(donRes?.data)
          ? donRes.data.reduce((s: number, d: any) => s + Number(d.amount || 0), 0)
          : fallbackTotalDonations
        const fh = Array.isArray(relRes?.data)
          ? relRes.data.reduce((s: number, r: any) => s + Number(r.families_helped || 0), 0)
          : fallbackFamilies

        setTotalMembers(tm)
        setActiveMembers(am)
        setActiveProjects(ap)
        setTotalDonations(td)
        setFamiliesHelped(fh)
        setLoadingStats(false)

        const cacheKey = `msf-health-sum-${tm}-${ap}-${Math.round(td)}-${fh}`
        try {
          const cached = sessionStorage.getItem(cacheKey)
          if (cached) {
            setAiSummary(cached)
            return
          }
        } catch {}

        generateAiSummary({
          totalMembers: tm,
          activeMembers: am,
          activeProjects: ap,
          totalDonations: td,
          familiesHelped: fh,
          force: false,
          cacheKey,
        })
      } catch {
        if (alive) setLoadingStats(false)
      }
    }
    fetchStats()
    return () => { alive = false }
  }, [])

  async function generateAiSummary({
    totalMembers: tm,
    activeMembers: am,
    activeProjects: ap,
    totalDonations: td,
    familiesHelped: fh,
    force = true,
    cacheKey,
  }: any) {
    const key = cacheKey || `msf-health-sum-${tm}-${ap}-${Math.round(td)}-${fh}`
    setLoadingAi(true)
    try {
      const targetGoal = Number(settings?.target_amount ?? settings?.target_goal ?? 0)
      const collectedAmount = Number(settings?.collected_amount ?? settings?.current_collection ?? td)
      const res = await fetch('/api/ai/health-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgName: settings?.org_name || 'মানবসেবা ফাউন্ডেশন',
          totalMembers: tm,
          activeMembers: am,
          activeProjects: ap,
          totalDonations: td,
          familiesHelped: fh,
          targetGoal,
          collectedAmount,
        }),
      })
      const data = await res.json().catch(() => null)
      const text = (data?.summary || '').trim()
      if (text) {
        setAiSummary(text)
        try { sessionStorage.setItem(key, text) } catch {}
      } else if (force || !aiSummary) {
        setAiSummary(
          `${settings?.org_name || 'মানবসেবা ফাউন্ডেশন'} বর্তমানে ${bn(am)} জন সক্রিয় সদস্য ও ${bn(ap)}টি চলমান প্রকল্প নিয়ে মানবসেবায় সচল রয়েছে।`
        )
      }
    } catch {
      setAiSummary(
        `${settings?.org_name || 'মানবসেবা ফাউন্ডেশন'} বর্তমানে ${bn(am)} জন সক্রিয় সদস্য ও ${bn(ap)}টি চলমান প্রকল্প নিয়ে মানবসেবায় সচল রয়েছে।`
      )
    } finally {
      setLoadingAi(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-100 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-green-700">এক নজরে ফাউন্ডেশন</p>
          <p className="text-[11px] text-gray-400">সরাসরি সদস্য, প্রকল্প ও অনুদান পরিসংখ্যান</p>
        </div>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
          লাইভ
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => (isMem ? onNav('members') : onScrollTo?.('people'))}
          className="rounded-xl p-3 text-left bg-emerald-50/70 border border-emerald-100 active:scale-[.98] transition"
        >
          <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
            <Users className="w-4 h-4 shrink-0" />
            <span>মোট সদস্য</span>
          </div>
          <p className="text-xl font-extrabold mt-1" style={{ color }}>
            {loadingStats && !totalMembers ? '...' : `${bn(totalMembers)} জন`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => (isMem ? onNav('projects') : onScrollTo?.('campaigns'))}
          className="rounded-xl p-3 text-left bg-sky-50/70 border border-sky-100 active:scale-[.98] transition"
        >
          <div className="flex items-center gap-1.5 text-sky-700 text-xs font-semibold">
            <FolderKanban className="w-4 h-4 shrink-0" />
            <span>সক্রিয় প্রকল্প</span>
          </div>
          <p className="text-xl font-extrabold mt-1 text-sky-700">
            {loadingStats ? '...' : `${bn(activeProjects)} টি`}
          </p>
        </button>

        <div className="rounded-xl p-3 bg-amber-50/70 border border-amber-100">
          <div className="flex items-center gap-1.5 text-amber-700 text-xs font-semibold">
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>মোট অনুদান</span>
          </div>
          <p className="text-xl font-extrabold mt-1 text-amber-700">
            {compact(totalDonations)}
          </p>
        </div>

        <div className="rounded-xl p-3 bg-rose-50/70 border border-rose-100">
          <div className="flex items-center gap-1.5 text-rose-700 text-xs font-semibold">
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span>উপকৃত পরিবার</span>
          </div>
          <p className="text-xl font-extrabold mt-1 text-rose-700">
            {bn(familiesHelped)}+
          </p>
        </div>
      </div>

      {/* মানবসেবা AI কর্তৃক ফাউন্ডেশনের অবস্থা ও স্বাস্থ্য বিশ্লেষণ */}
      <div className="rounded-xl p-3 border border-emerald-200/80 bg-emerald-50/60 flex items-start gap-2.5">
        <span
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5"
          style={{ background: color }}
        >
          <Sparkles className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-emerald-800">
              মানবসেবা AI পর্যবেক্ষণ
            </p>
            <button
              type="button"
              disabled={loadingAi}
              onClick={() =>
                generateAiSummary({
                  totalMembers,
                  activeMembers,
                  activeProjects,
                  totalDonations,
                  familiesHelped,
                  force: true,
                })
              }
              className="text-emerald-700 hover:text-emerald-900 p-0.5 disabled:opacity-40"
              title="নতুন করে বিশ্লেষণ করুন"
              aria-label="নতুন বিশ্লেষণ"
            >
              <RefreshCw className={'w-3.5 h-3.5 ' + (loadingAi ? 'animate-spin' : '')} />
            </button>
          </div>
          <p className="text-xs text-gray-700 leading-relaxed">
            {loadingAi && !aiSummary
              ? 'ফাউন্ডেশনের বর্তমান অবস্থা বিশ্লেষণ করা হচ্ছে...'
              : aiSummary || 'ফাউন্ডেশনের তথ্য সংগ্রহ করা হচ্ছে...'}
          </p>
        </div>
      </div>
    </div>
  )
}
