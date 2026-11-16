import { useEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Eye, BadgeCheck, Receipt, TrendingUp, Droplet, PhoneCall, LifeBuoy, UserPlus, Mail,
  Phone, MapPin, Clock, Users, AlertTriangle, Send, FolderKanban, HeartHandshake,
  ChevronDown, ChevronUp, CalendarDays, ChevronRight,
} from 'lucide-react'
import { Social } from './Widgets'
import { fmtDT } from './time'
import DonateBox from './DonateBox'
import RequestModal from './PublicForms'
import ClockCard from './ClockCard'
import UrgentBoard from './UrgentBoard'
import Committee from './Committee'
import Transparency from './Transparency'
import Journey from './Journey'
import CollectionProgressBar from './CollectionProgressBar'
import FoundationSummaryCard from './FoundationSummaryCard'
import {
  BloodRequestCard, BloodRequestDetailModal,
  filterAndCleanupBloodRequests, isBloodManaged, toggleBloodManaged,
} from './BloodSystem'
import { Ico } from './Icons'
import { Ic } from './UI'
import { playSound } from './sound'
import { feat } from './features'
import HomeReliefMap from './HomeReliefMap'
import RecentActivityFeed from './RecentActivityFeed'
import NoticeReactions from './NoticeReactions'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')
const sum = (a: any[]) => a.reduce((t, x) => t + Number(x.amount), 0)
const compact = (n: number) => {
  const f = (x: number) => bn(Number(x.toFixed(1)))
  if (n >= 1e7) return '৳' + f(n / 1e7) + ' কোটি'
  if (n >= 1e5) return '৳' + f(n / 1e5) + ' লাখ'
  return taka(n)
}
const KINDS: Record<string, string> = { notice: 'সাধারণ নোটিশ', resolution: 'রেজুলেশন', press: 'প্রেস রিলিজ' }
const CATS: Record<string, string> = {
  flood: 'বন্যা ও ত্রাণ', winter: 'শীতবস্ত্র', edu: 'শিক্ষা ও এতিম', medical: 'জরুরি চিকিৎসা', other: 'অন্যান্য',
}
const SVC = ['#16a34a', '#2563eb', '#d97706', '#7c3aed', '#0891b2', '#e11d48']
const WHY: [LucideIcon, string, string][] = [
  [Eye, 'স্বচ্ছ হিসাব', 'প্রতিটি অনুদান ও খরচ রসিদ-ভাউচারসহ সময় ধরে লেখা থাকে, সদস্যরা পুরো হিসাব দেখতে পান।'],
  [BadgeCheck, 'যাচাইকৃত কাজ', 'মাঠের প্রতিটি কাজ ছবি ও প্রমাণসহ দায়িত্বশীলরা যাচাই করার পরই প্রকাশ পায়।'],
  [Receipt, 'রসিদসহ অনুদান', 'বিকাশ, নগদ বা ব্যাংকে পাঠিয়ে ট্রানজেকশন নম্বর জমা দিন, যাচাইয়ের পর রসিদ নম্বরসহ হিসাবে যোগ হয়।'],
  [TrendingUp, 'অগ্রগতি সরাসরি', 'প্রতিটি প্রকল্পের লক্ষ্যমাত্রা, সংগৃহীত টাকা ও আপডেট এক জায়গায়।'],
  [Droplet, 'রক্তদাতা নেটওয়ার্ক', 'জরুরি রক্তের আবেদন করুন, সদস্য রক্তদাতারা সাড়া দেন।'],
  [PhoneCall, 'বিপদে পাশে', 'আবেদন ও হটলাইনের মাধ্যমে প্রয়োজনে যোগাযোগ করুন।'],
]

// ── হোম পেজের ছোট সহায়ক অংশ ──
const reduced = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// সংখ্যা ০ থেকে বাড়তে বাড়তে আসল মানে পৌঁছায়
function CountUp({ to, fmt }: { to: number; fmt: (n: number) => string }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (reduced() || !to) { setV(to); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100)
      setV(to * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{fmt(Math.round(v))}</>
}

// স্ক্রল করলে নিচ থেকে হালকা ভেসে ওঠে
function Reveal({ children, className = '' }: { children: any; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(reduced() || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (on || !ref.current) return
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { setOn(true); io.disconnect() }
    }, { rootMargin: '0px 0px -8% 0px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on])
  return <div ref={ref} className={'lp-rv ' + (on ? 'lp-in ' : '') + className}>{children}</div>
}

function Skel({ h = 'h-40' }: { h?: string }) {
  return <div className={'lp-sk rounded-2xl ' + h} />
}

// খাত অনুযায়ী অনুদানের ডোনাট চার্ট
function Donut({ rows, total }: { rows: [string, number][]; total: number }) {
  const R = 52, C = 2 * Math.PI * R
  let off = 0
  return (
    <svg viewBox="0 0 140 140" className="w-36 h-36 shrink-0 -rotate-90" role="img" aria-label="খাত অনুযায়ী অনুদান">
      <circle cx="70" cy="70" r={R} fill="none" stroke="#e5e7eb" strokeWidth="18" />
      {rows.map(([n, v], i) => {
        const len = total > 0 ? (v / total) * C : 0
        const el = (
          <circle key={n} cx="70" cy="70" r={R} fill="none" stroke={SVC[i % SVC.length]} strokeWidth="18"
            strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} />
        )
        off += len
        return el
      })}
    </svg>
  )
}

const LP_CSS = `
.lp-rv{opacity:0;transform:translateY(18px);transition:opacity .6s ease,transform .6s ease}
.lp-rv.lp-in{opacity:1;transform:none}
.lp-sk{background:linear-gradient(90deg,#eef0f2 25%,#f8f9fa 50%,#eef0f2 75%);background-size:200% 100%;animation:lpsk 1.3s linear infinite}
@keyframes lpsk{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.lp-rv{opacity:1;transform:none;transition:none}.lp-sk{animation:none}}
`

function Head({ tag, title, sub }: { tag: string; title: string; sub?: string }) {
  return (
    <div className="text-center space-y-2">
      <span className="inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide"
        style={{ background: '#dcfce7', color: '#166534' }}>
        {tag}
      </span>
      <h2 className="text-2xl font-bold leading-snug">{title}</h2>
      {sub && <p className="text-sm text-gray-500">{sub}</p>}
    </div>
  )
}

export default function Landing({ supabase, settings, user, onNav, member, children }: any) {
  const color = settings?.theme_color || '#087a43'
  const org = settings?.org_name || 'আমাদের ফাউন্ডেশন'
  const isMem = !!member && member.is_active !== false

  const [pm, setPm] = useState<any[]>([])
  const [don, setDon] = useState<any[]>([])
  const [acts, setActs] = useState<any[]>([])
  const [projects, setProjects] = useState<any[]>([])
  const [works, setWorks] = useState<any[]>([])
  const [notices, setNotices] = useState<any[]>([])
  const [gallery, setGallery] = useState<any[]>([])
  const [blood, setBlood] = useState<any[]>([])
  const [bloodFilter, setBloodFilter] = useState<'pending' | 'managed' | 'all'>('pending')
  const [donorCounts, setDonorCounts] = useState<Record<string, number>>({})
  const [selectedBlood, setSelectedBlood] = useState<any>(null)
  const [donate, setDonate] = useState<string | null>(null)
  const [form, setForm] = useState('')
  const [funds, setFunds] = useState<any[]>([])
  const [recentDon, setRecentDon] = useState<any[]>([])
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([])
  const [memberTotal, setMemberTotal] = useState(0)
  const [activeProjTotal, setActiveProjTotal] = useState(0)
  const [bloodOpen, setBloodOpen] = useState(true)
  const [recentOpen, setRecentOpen] = useState(true)
  const [ready, setReady] = useState(false)

  async function refreshBlood() {
    const [bRes, dRes] = await Promise.all([
      supabase.from('blood_requests').select('*').order('created_at', { ascending: false }).limit(15),
      supabase.from('blood_donors').select('id, blood_group'),
    ])
    const active = await filterAndCleanupBloodRequests(supabase, bRes?.data || [])
    setBlood(active)
    const counts: Record<string, number> = {}
    ;(dRes?.data || []).forEach((x: any) => {
      if (x.blood_group) counts[x.blood_group] = (counts[x.blood_group] || 0) + 1
    })
    setDonorCounts(counts)
  }

  useEffect(() => {
    Promise.all([
      supabase.from('public_members').select('id, full_name, photo_url, role'),
      supabase.from('donations').select('amount, fund_id'),
      supabase.from('relief_locations').select('families_helped'),
      supabase.from('projects').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(6),
      supabase.from('field_reports')
        .select('id, title, location, activity_at, photo_urls, spent, beneficiaries')
        .eq('status', 'verified').order('activity_at', { ascending: false }).limit(6),
      supabase.from('notices').select('*').neq('kind', 'gallery').order('created_at', { ascending: false }).limit(4),
      supabase.from('notices').select('*').eq('kind', 'gallery').not('media_url', 'is', null)
        .order('created_at', { ascending: false }).limit(6),
      supabase.from('blood_requests').select('*').order('created_at', { ascending: false }).limit(15),
      supabase.from('funds').select('id, name'),
      supabase.from('donations')
        .select('id, amount, donor_name, member_id, fund_id, category, donated_on, created_at')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('members').select('id').eq('is_active', true),
      supabase.from('projects').select('id').eq('status', 'active'),
      supabase.from('blood_donors').select('id, blood_group'),
      supabase.from('events')
        .select('id, title, type, event_date, location')
        .gte('event_date', new Date(Date.now() - 3 * 3600 * 1000).toISOString())
        .order('event_date', { ascending: true })
        .limit(3),
    ]).then(async ([a, b, c, d, e, f, g, h, i, rd, memRes, projCountRes, bdRes, evRes]: any) => {
      const pubMems = a.data || []
      const memRows = !memRes?.error && Array.isArray(memRes?.data) && memRes.data.length > 0 ? memRes.data : pubMems
      const projList = d.data || []
      const allActiveProj = !projCountRes?.error && Array.isArray(projCountRes?.data) ? projCountRes.data : projList

      setPm(pubMems)
      setDon(b.data || [])
      setActs(c.data || [])
      setProjects(projList)
      setWorks(e.data || [])
      setNotices(f.data || [])
      setGallery(g.data || [])
      const activeBlood = await filterAndCleanupBloodRequests(supabase, h?.data || [])
      setBlood(activeBlood)
      const counts: Record<string, number> = {}
      ;(bdRes?.data || []).forEach((x: any) => {
        if (x.blood_group) counts[x.blood_group] = (counts[x.blood_group] || 0) + 1
      })
      setDonorCounts(counts)
      setFunds(i?.data || [])
      setRecentDon(rd?.data || [])
      setUpcomingEvents(evRes?.data || [])
      setMemberTotal(memRows.length)
      setActiveProjTotal(allActiveProj.length)
      setReady(true)
    }).catch(() => setReady(true))

    const onUpd = () => refreshBlood()
    window.addEventListener('blood-updated', onUpd)
    window.addEventListener('alerts-new', onUpd)
    const tid = setInterval(() => {
      setBlood(prev => prev.filter(r => {
        const anchor = r?.needed_by || r?.created_at
        const ts = anchor ? new Date(anchor).getTime() : Infinity
        return !Number.isFinite(ts) || Date.now() <= ts + 24 * 3600 * 1000
      }))
    }, 60000)
    return () => {
      window.removeEventListener('blood-updated', onUpd)
      window.removeEventListener('alerts-new', onUpd)
      clearInterval(tid)
    }
  }, [])

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  const families = acts.reduce((t, x) => t + Number(x.families_helped || 0), 0)
  const total = sum(don)
  const faces = pm.filter(p => p.photo_url).slice(0, 3)
  const hotline = settings?.hotline

  const stats: [number, (n: number) => string, string][] = [
    [pm.length, n => bn(n) + '+', 'সক্রিয় সদস্য'],
    [total, compact, 'মোট অনুদান'],
    [acts.length, n => bn(n) + '+', 'সম্পন্ন কার্যক্রম'],
    [families, n => bn(n) + '+', 'সহায়তাপ্রাপ্ত পরিবার'],
  ]

  // খাত অনুযায়ী অনুদান (সর্বোচ্চ ৫টি, বাকি "অন্যান্য")
  const byFund: Record<string, number> = {}
  don.forEach(d => {
    const nm = funds.find(f => f.id === d.fund_id)?.name || 'অন্যান্য'
    byFund[nm] = (byFund[nm] || 0) + Number(d.amount || 0)
  })
  const fundRows = Object.entries(byFund).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const topRows: [string, number][] = fundRows.slice(0, 5)
  const restSum = fundRows.slice(5).reduce((t, x) => t + x[1], 0)
  if (restSum > 0) topRows.push(['অন্যান্য', restSum])

  async function handleToggleBloodManaged(r: any) {
    const updated = await toggleBloodManaged(supabase, r, member)
    setBlood(prev => prev.map(x => (x.id === r.id ? updated : x)))
    if (selectedBlood?.id === r.id) setSelectedBlood(updated)
  }

  const actions: [LucideIcon, string, string, () => void, string][] = [
    [Droplet, 'রক্তের জন্য আবেদন', 'জরুরি রক্ত দরকার? এখনই প্রকাশ করুন', () => { playSound('pop'); setForm('blood') }, '#dc2626'],
    [LifeBuoy, 'সাহায্যের আবেদন', 'চিকিৎসা, শিক্ষা, খাদ্য ইত্যাদি', () => { playSound('pop'); setForm('aid') }, '#d97706'],
    isMem
      ? [Droplet, 'রক্তদাতা ডিরেক্টরি', 'গ্রুপ অনুযায়ী রক্তদাতা দেখুন', () => { playSound('tap'); onNav('blood') }, color]
      : [UserPlus, 'সদস্য হোন', 'আমাদের পরিবারে যুক্ত হোন', () => { playSound('tap'); onNav('apply') }, color],
    [Mail, 'যোগাযোগ', 'প্রশ্ন বা পরামর্শ পাঠান', () => { playSound('pop'); setForm('contact') }, '#2563eb'],
  ]

  const pendingBlood = blood.filter(b => !isBloodManaged(b))
  const managedBlood = blood.filter(b => isBloodManaged(b))
  const visibleBlood =
    bloodFilter === 'pending' ? pendingBlood : bloodFilter === 'managed' ? managedBlood : blood

  return (
    <div className="space-y-10">
      <style>{LP_CSS}</style>

      {feat('clock') && (
        <div className="-mt-4">
          <ClockCard settings={settings} onNav={onNav} />
        </div>
      )}

      <section className="-mx-4 sm:mx-0">
        <div className="relative">
          <div className="h-52 w-full overflow-hidden sm:rounded-2xl"
            style={settings?.cover_url ? undefined : { background: `linear-gradient(135deg, ${color}, #0b3d2e)` }}>
            {settings?.cover_url && <img src={settings.cover_url} className="w-full h-full object-cover" />}
          </div>
          <div className="absolute left-1/2 -bottom-14 -translate-x-1/2">
            <div className="w-32 h-32 rounded-full overflow-hidden bg-white flex items-center justify-center"
              style={{ border: `5px solid ${color}`, boxShadow: '0 0 0 4px #fff, 0 10px 30px rgba(0,0,0,.35)' }}>
              {settings?.logo_url
                ? <img src={settings.logo_url} className="w-full h-full object-cover" />
                : <Ico name="heart" size={56} tint={0.4} />}
            </div>
          </div>
        </div>
        <div className="pt-16 text-center px-4">
          <h2 className="text-3xl font-bold leading-tight" style={{ color }}>{org}</h2>
          {settings?.slogan && <p className="text-sm text-gray-500 mt-1">{settings.slogan}</p>}
        </div>
      </section>

      {/* ছবির নিচে সরাসরি রক্ত দান, সাহায্য আবেদন ও জরুরি রক্তের তালিকা */}
      {feat('home_actions') && (
        <section className="space-y-4">
          <Head
            tag="রক্ত ও সাহায্য আবেদন"
            title="আমরা পাশে আছি"
            sub="রক্ত বা সাহায্যের আবেদন সরাসরি করুন — রক্তের আবেদন সাথে সাথেই প্রকাশিত হয়।"
          />
          <div className="grid grid-cols-2 gap-3">
            {actions.map(([Icon, t, d, fn, c]) => (
              <button key={t} onClick={fn}
                className="bg-white rounded-2xl p-4 shadow-sm text-left space-y-2 active:scale-95 transition border border-gray-100">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center text-white"
                  style={{ background: c }}>
                  <Ic i={Icon} s={22} />
                </span>
                <p className="font-bold text-sm">{t}</p>
                <p className="text-[11px] text-gray-500">{d}</p>
              </button>
            ))}
          </div>
          {hotline && (
            <a href={'tel:' + hotline}
              className="flex items-center justify-center gap-2 rounded-xl py-3 font-semibold text-white"
              style={{ background: '#dc2626' }}>
              <Ic i={Phone} s={16} /> জরুরি হটলাইন: {hotline}
            </a>
          )}
        </section>
      )}

      {/* জরুরি রক্তের আবেদন (Emergency Blood Requests) */}
      {feat('home_blood') && (
        <section className="bg-white rounded-2xl p-4 sm:p-5 border border-red-200/80 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
                <Droplet className="w-3.5 h-3.5" />
                <span>জরুরি রক্তের আবেদন</span>
              </p>
              <h2 className="text-lg font-extrabold text-slate-900 leading-snug">
                এখন যাদের রক্ত দরকার
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => { playSound('pop'); setForm('blood') }}
                className="text-xs font-bold px-3 py-2 min-h-[38px] rounded-xl bg-red-600 text-white hover:bg-red-700 active:scale-95 transition whitespace-nowrap"
              >
                + রক্তের আবেদন
              </button>
              <button
                type="button"
                onClick={() => { playSound('tap'); setBloodOpen(o => !o) }}
                aria-label={bloodOpen ? 'বন্ধ করুন' : 'খুলুন'}
                title={bloodOpen ? 'বন্ধ করুন' : 'খুলুন'}
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
              >
                {bloodOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
              </button>
            </div>
          </div>

          {bloodOpen && (
            <>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['pending', `অপেক্ষমাণ (${bn(pendingBlood.length)})`],
                    ['managed', `ম্যানেজড (${bn(managedBlood.length)})`],
                    ['all', `সব (${bn(blood.length)})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { playSound('tap'); setBloodFilter(k) }}
                    className={
                      'flex-1 px-2.5 py-2 text-xs font-semibold rounded-lg transition whitespace-nowrap ' +
                      (bloodFilter === k
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900')
                    }
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {!ready && (
                <div className="space-y-2">
                  <Skel h="h-24" />
                </div>
              )}

              {ready && visibleBlood.length === 0 && (
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-700">
                    {bloodFilter === 'pending'
                      ? 'এই মুহূর্তে কোনো অপেক্ষমাণ জরুরি রক্তের আবেদন নেই।'
                      : bloodFilter === 'managed'
                        ? 'এখনও কোনো রক্তের আবেদন ম্যানেজড তালিকায় নেই।'
                        : 'এখন কোনো সক্রিয় রক্তের আবেদন নেই।'}
                  </p>
                  <p className="text-xs text-slate-500">
                    কারও জরুরি রক্ত প্রয়োজন হলে উপরের "+ রক্তের আবেদন" বাটনে ক্লিক করে সাথে সাথেই সবার সামনে প্রকাশ করুন।
                  </p>
                </div>
              )}

              {visibleBlood.length > 0 && (
                <div className="space-y-2.5">
                  {visibleBlood.map(b => (
                    <BloodRequestCard
                      key={b.id}
                      r={b}
                      member={member}
                      donorCount={donorCounts[b.blood_group]}
                      onSelect={setSelectedBlood}
                      onToggleManaged={handleToggleBloodManaged}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {isMem && (
        <UrgentBoard supabase={supabase} settings={settings} member={member} aidOnly onNav={onNav} />
      )}

      {/* এর নিচে এক নজরে ফাউন্ডেশন (FoundationSummaryCard + AI বিশ্লেষণ) ও সংগ্রহ অগ্রগতি */}
      {(feat('home_summary') || feat('home_progress')) && (
        <section className="space-y-3">
          {feat('home_summary') && (
            <FoundationSummaryCard
              supabase={supabase}
              settings={settings}
              color={color}
              isMem={isMem}
              onNav={onNav}
              onScrollTo={go}
              fallbackTotalDonations={total}
              fallbackFamilies={families}
              fallbackPublicMemberCount={memberTotal || pm.length}
            />
          )}

          {feat('home_progress') && (
            <CollectionProgressBar
              supabase={supabase}
              settings={settings}
              fallbackCollected={total}
              color={color}
              member={member}
              onNav={onNav}
            />
          )}
        </section>
      )}

      {!isMem && (
        <section className="text-center space-y-3">
          <span className="inline-block rounded-full px-3 py-1 text-xs font-bold"
            style={{ background: '#dcfce7', color: '#166534' }}>
            {families > 0 ? bn(families) + '+ পরিবার আমাদের সহায়তা পেয়েছে' : 'সমাজসেবা • মানবতা • স্বেচ্ছাসেবা'}
          </span>
          <h1 className="text-3xl font-extrabold leading-tight">
            ছোট একটি দান হয়ে ওঠে{' '}
            <span style={{ color, textDecoration: 'underline', textDecorationColor: '#f59e0b', textUnderlineOffset: 6 }}>
              কারও
            </span>{' '}
            পুরো আগামীকাল।
          </h1>
          <p className="text-sm text-gray-600 max-w-md mx-auto">
            {org} অসহায়, সুবিধাবঞ্চিত ও বিপদগ্রস্ত মানুষের পাশে দাঁড়ায়। খাদ্য, শিক্ষা, চিকিৎসা, রক্তদান ও দুর্যোগ সহায়তায়, প্রতিটি টাকার হিসাবসহ।
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="text-white font-semibold rounded-full px-6 py-3 shadow-lg"
              style={{ background: `linear-gradient(135deg, ${color}, #16a34a)` }}
              onClick={() => setDonate('')}>
              দান করুন
            </button>
            <button className="border rounded-full px-6 py-3 font-semibold bg-white text-gray-800"
              onClick={() => onNav('apply')}>
              সদস্য হোন
            </button>
          </div>
          {faces.length > 0 && (
            <div className="flex items-center justify-center gap-3">
              <div className="flex">
                {faces.map((p, i) => (
                  <img key={p.id} src={p.photo_url}
                    className="w-9 h-9 rounded-full object-cover border-2 border-white"
                    style={{ marginLeft: i ? -10 : 0 }} />
                ))}
              </div>
              <p className="text-xs text-left text-gray-500">
                <b className="text-gray-800 text-sm">{bn(pm.length)}+ সদস্য</b>
                <br />আমাদের সাথে আছেন
              </p>
            </div>
          )}
        </section>
      )}

      {isMem && (
        <button className="w-full text-white font-semibold rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-lg"
          style={{ background: `linear-gradient(135deg, ${color}, #16a34a)` }}
          onClick={() => setDonate('')}>
          <Ico name="heart" size={20} tint={0.5} /> দান করুন
        </button>
      )}

      <section className="grid grid-cols-2 rounded-2xl overflow-hidden text-white"
        style={{ background: `linear-gradient(135deg, ${color}, #15803d)` }}>
        {stats.map(([n, fm, l], i) => (
          <div key={l} className="py-5 px-2 text-center"
            style={{
              borderRight: i % 2 === 0 ? '1px solid rgba(255,255,255,.2)' : undefined,
              borderBottom: i < 2 ? '1px solid rgba(255,255,255,.2)' : undefined,
            }}>
            <p className="text-2xl font-extrabold"><CountUp to={n} fmt={fm} /></p>
            <p className="text-xs opacity-85">{l}</p>
          </div>
        ))}
      </section>

      {topRows.length > 0 && (
        <Reveal>
          <section className="bg-white rounded-2xl p-5 shadow-sm space-y-4">
            <Head tag="স্বচ্ছতা" title="অনুদান কোন খাতে এসেছে" sub="সবার জন্য উন্মুক্ত হিসাবের সারাংশ।" />
            <div className="flex items-center gap-4">
              <div className="relative">
                <Donut rows={topRows} total={total} />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <b className="text-sm leading-tight">{compact(total)}</b>
                  <span className="text-[10px] text-gray-500">মোট</span>
                </div>
              </div>
              <ul className="flex-1 space-y-1.5 min-w-0">
                {topRows.map(([n, v], i) => (
                  <li key={n} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SVC[i % SVC.length] }} />
                    <span className="flex-1 truncate">{n}</span>
                    <b>{bn(Math.round((v / total) * 100))}%</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </Reveal>
      )}

      <Reveal><Transparency supabase={supabase} color={color} /></Reveal>

      {feat('home_donations') && (
        <Reveal>
          <section className="bg-white rounded-2xl p-5 shadow-sm space-y-3 border border-emerald-100">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-green-100 text-green-800">
                  লাইভ লেনদেন
                </span>
                <h2 className="text-lg font-bold mt-1">সাম্প্রতিক অনুদান (Recent Donations)</h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isMem && (
                  <button
                    type="button"
                    onClick={() => onNav('finance')}
                    className="text-xs font-semibold underline shrink-0"
                    style={{ color }}
                  >
                    সব দেখুন →
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { playSound('tap'); setRecentOpen(o => !o) }}
                  aria-label={recentOpen ? 'বন্ধ করুন' : 'খুলুন'}
                  title={recentOpen ? 'বন্ধ করুন' : 'খুলুন'}
                  className="w-8 h-8 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                >
                  {recentOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              </div>
            </div>

            {recentOpen && (
              <>
                {!ready && (
                  <div className="space-y-2">
                    <Skel h="h-12" />
                    <Skel h="h-12" />
                  </div>
                )}

                {ready && recentDon.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-4">এখনও কোনো অনুদান রেকর্ড হয়নি।</p>
                )}

                {recentDon.length > 0 && (
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 pr-1">
                    {recentDon.map((d: any) => {
                      const mem = d.member_id ? pm.find((m: any) => m.id === d.member_id) : null
                      const donorName = mem?.full_name || d.donor_name || 'মানবিক দাতা'
                      const fundName = funds.find((f: any) => f.id === d.fund_id)?.name || d.category || 'সাধারণ তহবিল'
                      const when = d.created_at ? fmtDT(d.created_at) : (d.donated_on || '')
                      return (
                        <div key={d.id} className="py-2.5 flex items-center gap-3">
                          {mem?.photo_url ? (
                            <img src={mem.photo_url} className="w-9 h-9 rounded-full object-cover shrink-0" alt={donorName} />
                          ) : (
                            <span
                              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0"
                              style={{ background: color }}
                            >
                              {donorName.slice(0, 1)}
                            </span>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate">{donorName}</p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {fundName}{when ? ` · ${when}` : ''}
                            </p>
                          </div>
                          <span className="text-sm font-bold shrink-0" style={{ color }}>
                            +{taka(d.amount)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </Reveal>
      )}

      {!isMem && (
        <>
          <section id="why" className="space-y-4">
            <Head tag="কেন আমরা" title="যে দান আপনি নিজে যাচাই করতে পারবেন" />
            <div className="grid grid-cols-2 gap-3">
              {WHY.map(([Icon, t, d]) => (
                <div key={t} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
                  <span className="w-11 h-11 rounded-xl flex items-center justify-center text-white"
                    style={{ background: color }}>
                    <Ic i={Icon} s={22} />
                  </span>
                  <p className="font-bold text-sm">{t}</p>
                  <p className="text-xs text-gray-500">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-2xl p-5 shadow-sm space-y-5">
            <Head tag="সহজ পদ্ধতি" title="আপনার দান কীভাবে পৌঁছায়" />
            {[
              ['১', 'তহবিল বাছুন', 'যে প্রকল্প বা খাতে দিতে চান সেটা বেছে নিন।'],
              ['২', 'পাঠিয়ে জমা দিন', 'বিকাশ, নগদ বা ব্যাংকে টাকা পাঠিয়ে ট্রানজেকশন নম্বর জমা দিন।'],
              ['৩', 'হিসাবে দেখুন', 'কোষাধ্যক্ষ যাচাই করলে রসিদসহ হিসাবে যোগ হয়, কাজের অগ্রগতিও জানা যায়।'],
            ].map(([n, t, d]) => (
              <div key={n} className="flex gap-3 items-start">
                <span className="w-10 h-10 rounded-full flex items-center justify-center font-bold shrink-0"
                  style={{ border: `2px solid ${color}`, color }}>{n}</span>
                <div>
                  <p className="font-bold">{t}</p>
                  <p className="text-sm text-gray-500">{d}</p>
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {feat('home_projects') && (
        <section id="campaigns" className="space-y-4">
          <Head tag="চলমান প্রকল্প" title="যাদের অপেক্ষায় প্রকল্পগুলো"
            sub="প্রতিটি প্রকল্পের অগ্রগতি নিয়মিত হালনাগাদ হয়।" />
          {!ready && <div className="space-y-4"><Skel /><Skel /></div>}
          {ready && projects.length === 0 && <p className="text-center text-sm text-gray-500">এখনও কোনো চলমান প্রকল্প নেই</p>}
          <div className="grid grid-cols-1 gap-4">
            {projects.map(p => {
              const c = sum(don.filter(d => p.fund_id && d.fund_id === p.fund_id))
              const goal = Number(p.goal || 0)
              const pct = goal > 0 ? Math.min(100, Math.round((c / goal) * 100)) : 0
              return (
                <Reveal key={p.id} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="relative h-40" style={{ background: `linear-gradient(135deg, ${color}, #0b3d2e)` }}>
                    {p.cover_url && <img src={p.cover_url} className="absolute inset-0 w-full h-full object-cover" />}
                    <span className="absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ background: 'rgba(255,255,255,.92)', color: '#166534' }}>
                      {CATS[p.category] || 'অন্যান্য'}
                    </span>
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="font-bold text-lg leading-snug">{p.title}</h3>
                    {p.area && <p className="text-xs text-gray-500"><Ic i={MapPin} s={12} /> {p.area}</p>}
                    {p.description && <p className="text-sm text-gray-500 line-clamp-2">{p.description}</p>}
                    <div className="flex items-center gap-2">
                      <div className="h-3 flex-1 rounded-full bg-gray-200 overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-1000"
                          style={{ width: Math.max(pct, c > 0 ? 3 : 0) + '%', background: 'linear-gradient(90deg,#f59e0b,#16a34a)' }} />
                      </div>
                      <b className="text-sm w-12 text-right" style={{ color }}>{bn(pct)}%</b>
                    </div>
                    <div className="flex justify-between text-sm">
                      <b className="text-green-700">{taka(c)} সংগৃহীত</b>
                      <span className="text-gray-500">লক্ষ্য {taka(goal)}</span>
                    </div>
                    {goal > c && c > 0 && (
                      <p className="text-xs text-amber-700">আরও {taka(goal - c)} হলে লক্ষ্য পূর্ণ হবে</p>
                    )}
                    <button className="w-full rounded-full py-2.5 font-semibold border-2"
                      style={{ color, borderColor: color }} onClick={() => setDonate(p.fund_id || '')}>
                      এই প্রকল্পে দান করুন
                    </button>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </section>
      )}

      {feat('home_committee') && (
        <div id="people">
          <Reveal><Committee supabase={supabase} color={color} onNav={onNav} isMem={isMem} /></Reveal>
        </div>
      )}

      {works.length > 0 && (
        <Reveal className="space-y-3">
          <Head tag="মাঠ থেকে" title="যাচাইকৃত কাজের গল্প" sub="প্রতিটি কাজ ছবি ও প্রমাণসহ দায়িত্বশীলরা যাচাই করেছেন।" />
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2">
            {works.map(w => (
              <div key={w.id} className="snap-center shrink-0 w-[78%] max-w-[300px] bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="relative h-44" style={{ background: `linear-gradient(135deg, ${color}, #0b3d2e)` }}>
                  {w.photo_urls?.[0] ? (
                    <img src={w.photo_urls[0]} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center opacity-60"><Ico name="works" size={48} /></div>
                  )}
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-bold rounded-full px-2 py-0.5 bg-white/90 text-green-700">
                    <BadgeCheck size={11} /> যাচাইকৃত
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-3 pt-10 text-white" style={{ background: 'linear-gradient(0deg, rgba(0,0,0,.75), transparent)' }}>
                    <p className="font-bold text-sm leading-snug">{w.title}</p>
                  </div>
                </div>
                <div className="p-3 text-xs text-gray-500 space-y-1">
                  {w.location && <p><Ic i={MapPin} s={12} /> {w.location}</p>}
                  <p><Ic i={Users} s={12} /> {bn(w.beneficiaries)} জন উপকৃত &middot; {taka(w.spent)} খরচ</p>
                  <p className="text-[11px] text-gray-400"><Ic i={Clock} s={12} /> {fmtDT(w.activity_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      )}
      <Reveal>
        <Journey color={color} tail={families > 0 ? bn(families) + ' পরিবারের পাশে দাঁড়িয়েছি, মোট ' + compact(total) + ' অনুদান এসেছে' : undefined} />
      </Reveal>

      {children}

      {!isMem && (
        <section className="rounded-3xl text-white text-center p-7 space-y-3"
          style={{ background: 'linear-gradient(135deg,#d97706,#4d7c0f)' }}>
          <div className="flex justify-center"><Ico name="heart" size={44} tint={0.5} /></div>
          <h2 className="text-2xl font-extrabold leading-snug">
            কেউ না কেউ আপনার উদারতার অপেক্ষায় আছে।
          </h2>
          <p className="text-sm opacity-90">যত ছোটই হোক, প্রতিটি দান আজ একটা সত্যিকারের গল্প এগিয়ে নেয়।</p>
          <button className="bg-white rounded-full px-7 py-3 font-bold shadow-lg"
            style={{ color: '#166534' }} onClick={() => setDonate('')}>
            এখনই দান করুন
          </button>
        </section>
      )}

      {feat('home_notices') && notices.length > 0 && (
        <section className="space-y-3">
          <Head tag="ঘোষণা" title="সর্বশেষ নোটিশ" />
          {notices.map(n => (
            <div key={n.id}
              className={'bg-white rounded-xl p-4 shadow-sm flex gap-3 ' + (n.is_urgent ? 'border border-red-400' : '')}>
              <div className="text-center text-white rounded-xl px-3 py-2 h-fit shrink-0"
                style={{ background: n.is_urgent ? '#dc2626' : color }}>
                <p className="font-bold text-lg leading-none">{bn(new Date(n.created_at).getDate())}</p>
                <p className="text-[10px] mt-0.5">{new Date(n.created_at).toLocaleDateString('bn-BD', { month: 'short' })}</p>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold" style={{ color: n.is_urgent ? '#dc2626' : '#15803d' }}>
                  {n.is_urgent ? 'জরুরি · ' : ''}{KINDS[n.kind] || n.kind}
                </p>
                <h3 className="font-bold text-sm">
                  {n.is_urgent && <Ic i={AlertTriangle} s={14} className="text-red-600 mr-1" />}
                  {n.title}
                </h3>
                {n.body && <p className="text-sm text-gray-600 whitespace-pre-line">{n.body}</p>}
                <p className="text-[11px] text-gray-400"><Ic i={Clock} s={12} /> {fmtDT(n.created_at)}</p>
                <NoticeReactions supabase={supabase} noticeId={n.id} member={member} accent={color} compact />
              </div>
            </div>
          ))}
        </section>
      )}

      {feat('home_notices') && gallery.length > 0 && (
        <section className="space-y-3">
          <Head tag="গ্যালারি" title="কার্যক্রমের স্মৃতি" />
          <div className="grid grid-cols-2 gap-2">
            {gallery.map(g => (
              <img key={g.id} src={g.media_url} className="w-full h-32 object-cover rounded-xl" />
            ))}
          </div>
        </section>
      )}

      {/* আগামী ইভেন্ট ক্যালেন্ডার প্রিভিউ */}
      <Reveal>
        <section className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-emerald-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold flex items-center gap-1.5" style={{ color }}>
                <CalendarDays size={14} />
                <span>ইভেন্ট ক্যালেন্ডার</span>
              </p>
              <h2 className="text-lg font-bold">আগামী পরিকল্পনা ও মিটিং</h2>
            </div>
            <button
              type="button"
              onClick={() => { playSound('tap'); onNav('calendar') }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1 shrink-0"
              style={{ background: color }}
            >
              <span>ক্যালেন্ডার খুলুন</span>
              <ChevronRight size={14} />
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-gray-500">
              আগামী দিনের মিটিং, পরিকল্পনা বা জরুরি কার্যক্রমের তারিখ দেখতে এবং যোগদানের আগ্রহ জানাতে ক্যালেন্ডার দেখুন।
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {upcomingEvents.map((ev: any) => {
                const d = new Date(ev.event_date)
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => { playSound('tap'); onNav('calendar') }}
                    className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-gray-50/70 rounded-lg px-1 transition"
                  >
                    <div
                      className="w-11 h-11 rounded-xl flex flex-col items-center justify-center text-white shrink-0 tabular-nums"
                      style={{ background: color }}
                    >
                      <span className="text-sm font-extrabold leading-none">{bn(d.getDate())}</span>
                      <span className="text-[9px] mt-0.5">
                        {d.toLocaleDateString('bn-BD', { month: 'short' })}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{ev.title}</p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {fmtDT(ev.event_date)}{ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-gray-400 shrink-0" />
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </Reveal>

      {feat('home_map') && (
        <Reveal>
          <HomeReliefMap supabase={supabase} color={color} isMem={isMem} onNav={onNav} />
        </Reveal>
      )}

      {feat('home_activity') && (
        <Reveal>
          <RecentActivityFeed supabase={supabase} color={color} isMem={isMem} onNav={onNav} />
        </Reveal>
      )}

      {isMem ? (
        <section className="space-y-3">
          <Head tag="সংযুক্ত থাকুন" title="মিটিং ও যোগাযোগ" />
          <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
            {hotline && (
              <a href={'tel:' + hotline} className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center bg-green-100">
                  <Phone className="w-5 h-5 text-green-700" />
                </span>
                <span><b className="text-sm block">হটলাইন</b><span className="text-sm text-gray-500">{hotline}</span></span>
              </a>
            )}
            <Social settings={settings} />
          </div>
        </section>
      ) : (
        <section id="contact" className="space-y-4">
          <Head tag="যোগাযোগ" title="আপনার কথা শুনতে চাই" />
          <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
            {hotline && (
              <a href={'tel:' + hotline} className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center bg-green-100">
                  <Phone className="w-5 h-5 text-green-700" />
                </span>
                <span><b className="text-sm block">ফোন করুন</b><span className="text-sm text-gray-500">{hotline}</span></span>
              </a>
            )}
            <Social settings={settings} />
            <button className="w-full text-white font-semibold rounded-full py-3"
              style={{ background: `linear-gradient(135deg, ${color}, #16a34a)` }}
              onClick={() => setForm('contact')}>
              <Ic i={Send} s={16} /> বার্তা পাঠান
            </button>
          </div>
        </section>
      )}

      <footer className="-mx-4 -mb-4 sm:mx-0 sm:rounded-2xl px-5 py-7 space-y-4 text-white"
        style={{ background: '#0b1d2e' }}>
        <div className="flex items-center gap-3">
          {settings?.logo_url
            ? <img src={settings.logo_url} className="w-10 h-10 rounded-xl object-cover" />
            : <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: color }}><Ico name="heart" size={20} tint={0.5} /></span>}
          <b className="text-lg">{org}</b>
        </div>
        <p className="text-sm text-gray-400">
          মানবিকতা, স্বচ্ছতা ও দায়িত্ববোধের সঙ্গে সমাজের অসহায় মানুষের পাশে দাঁড়ানো আমাদের অঙ্গীকার।
        </p>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <p className="font-bold text-xs tracking-wide">দ্রুত লিংক</p>
            <button className="block text-gray-400" onClick={() => go('campaigns')}>প্রকল্পসমূহ</button>
            <button className="block text-gray-400" onClick={() => onNav('calendar')}>ইভেন্ট ক্যালেন্ডার</button>
            <button className="block text-gray-400" onClick={() => go('people')}>আমাদের মানুষ</button>
            <button className="block text-gray-400" onClick={() => onNav('weather')}>আবহাওয়া</button>
            <button className="block text-gray-400" onClick={() => onNav('islamic')}>ইসলামিক কর্নার</button>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-xs tracking-wide">অংশ নিন</p>
            {isMem ? (
              <>
                <button className="block text-gray-400" onClick={() => onNav('finance')}>স্বচ্ছ আয়-ব্যয়</button>
                <button className="block text-gray-400" onClick={() => onNav('members')}>সদস্য মণ্ডলী</button>
                <button className="block text-gray-400" onClick={() => onNav('me')}>আমার অ্যাকাউন্ট</button>
              </>
            ) : (
              <>
                <button className="block text-gray-400" onClick={() => onNav('apply')}>সদস্য হোন</button>
                <button className="block text-gray-400" onClick={() => setForm('blood')}>রক্তের আবেদন</button>
                <button className="block text-gray-400" onClick={() => setForm('aid')}>সাহায্যের আবেদন</button>
                <button className="block text-gray-400" onClick={() => onNav(user ? 'me' : 'login')}>
                  {user ? 'আমার অ্যাকাউন্ট' : 'সদস্য লগইন'}
                </button>
              </>
            )}
          </div>
        </div>
        <p className="text-[11px] text-gray-500 border-t border-white/10 pt-3">
          © {org} — সর্বস্বত্ব সংরক্ষিত
        </p>
      </footer>

      {donate !== null && (
        <DonateBox supabase={supabase} settings={settings} member={isMem ? member : null} isMember={isMem}
          initialFund={donate || undefined} onClose={() => setDonate(null)} onFinance={() => setDonate(null)} />
      )}
      {form && (
        <RequestModal
          supabase={supabase}
          kind={form}
          member={isMem ? member : null}
          settings={settings}
          onClose={() => setForm('')}
          onDone={() => refreshBlood()}
        />
      )}
      {selectedBlood && (
        <BloodRequestDetailModal
          supabase={supabase}
          request={selectedBlood}
          member={member}
          onClose={() => setSelectedBlood(null)}
          onUpdated={updated => {
            setBlood(prev => prev.map(x => (x.id === updated.id ? updated : x)))
            setSelectedBlood(updated)
          }}
          onNav={onNav}
        />
      )}
    </div>
  )
}
