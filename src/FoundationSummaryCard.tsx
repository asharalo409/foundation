import { useEffect, useState } from 'react'
import {
  Users, FolderKanban, TrendingUp, HeartHandshake, ClipboardList, RefreshCw,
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
    <div className="mint-card p-4 lg:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold tracking-tight text-slate-900">এক নজরে ফাউন্ডেশন</p>
          <p className="text-[11px] text-slate-400 mt-0.5">সরাসরি সদস্য, প্রকল্প ও অনুদান পরিসংখ্যান</p>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          লাইভ
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:gap-3">
        <button
          type="button"
          onClick={() => (isMem ? onNav('members') : onScrollTo?.('people'))}
          className="rounded-2xl p-3.5 text-left bg-white border border-slate-100 active:scale-[.98] transition hover:border-emerald-200"
          style={{ boxShadow: '0 1px 2px rgba(16,24,40,.04), 0 8px 20px -12px rgba(16,24,40,.10)' }}
        >
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-emerald-50 text-emerald-600">
            <Users className="w-4 h-4 shrink-0" />
          </span>
          <p className="mint-num text-[22px] leading-none mt-2.5 text-slate-900">
            {loadingStats && !totalMembers ? '...' : `${bn(totalMembers)}`}
            <span className="text-xs font-bold text-slate-400 ml-1">জন</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1.5">মোট সদস্য</p>
        </button>

        <button
          type="button"
          onClick={() => (isMem ? onNav('projects') : onScrollTo?.('campaigns'))}
          className="rounded-2xl p-3.5 text-left bg-white border border-slate-100 active:scale-[.98] transition hover:border-sky-200"
          style={{ boxShadow: '0 1px 2px rgba(16,24,40,.04), 0 8px 20px -12px rgba(16,24,40,.10)' }}
        >
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-sky-50 text-sky-600">
            <FolderKanban className="w-4 h-4 shrink-0" />
          </span>
          <p className="mint-num text-[22px] leading-none mt-2.5 text-slate-900">
            {loadingStats ? '...' : `${bn(activeProjects)}`}
            <span className="text-xs font-bold text-slate-400 ml-1">টি</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1.5">সক্রিয় প্রকল্প</p>
        </button>

        <div className="rounded-2xl p-3.5 bg-white border border-slate-100"
          style={{ boxShadow: '0 1px 2px rgba(16,24,40,.04), 0 8px 20px -12px rgba(16,24,40,.10)' }}>
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-amber-50 text-amber-600">
            <TrendingUp className="w-4 h-4 shrink-0" />
          </span>
          <p className="mint-num text-[22px] leading-none mt-2.5 text-slate-900">
            {compact(totalDonations)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1.5">মোট অনুদান</p>
        </div>

        <div className="rounded-2xl p-3.5 bg-white border border-slate-100"
          style={{ boxShadow: '0 1px 2px rgba(16,24,40,.04), 0 8px 20px -12px rgba(16,24,40,.10)' }}>
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-rose-50 text-rose-600">
            <HeartHandshake className="w-4 h-4 shrink-0" />
          </span>
          <p className="mint-num text-[22px] leading-none mt-2.5 text-slate-900">
            {bn(familiesHelped)}+
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1.5">উপকৃত পরিবার</p>
        </div>
      </div>

      {/* মানবসেবা AI কর্তৃক ফাউন্ডেশনের অবস্থা ও স্বাস্থ্য বিশ্লেষণ */}
      <div className="rounded-2xl p-3.5 border border-emerald-100 bg-emerald-50/50 flex items-start gap-2.5">
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
          style={{ background: color + '1a', color }}
        >
          <ClipboardList className="w-4 h-4" />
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
