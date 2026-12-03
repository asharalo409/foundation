import { useEffect, useState } from 'react'
import {
  Award, User, CalendarDays, Clock, Printer, RefreshCw, Phone, Search,
  Droplet, FolderKanban, Users, HeartHandshake, CheckCircle2, ShieldAlert,
} from 'lucide-react'
import PhotoPicker from './Upload'
import { fmtDT } from './time'
import { ReceiptBtn } from './Receipt'
import { roleLabel } from './roles'
import { Ic } from './UI'
import { feeFor } from './feeRate'
import MemberContributionChart from './MemberContributionChart'

export const ROLES: Record<string, string> = new Proxy({}, {
  get: (_, prop: string) => roleLabel(prop)
})

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const taka = (n: number) => '৳' + Number(n || 0).toLocaleString('bn-BD')
const bnd = (s: string) => new Date(s).toLocaleDateString('bn-BD')

export default function Dashboard({ supabase, member, user, settings, setMember, onOut, onNav }: any) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [don, setDon] = useState<any[]>([])
  const [fees, setFees] = useState<any[]>([])
  const [funds, setFunds] = useState<any[]>([])
  const [engStats, setEngStats] = useState({ attended: 0, totalEvents: 0, reports: 0 })
  const [barReady, setBarReady] = useState(false)
  const [pendingApp, setPendingApp] = useState<any>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    const tid = setTimeout(() => setBarReady(true), 90)
    return () => clearTimeout(tid)
  }, [])

  useEffect(() => {
    if (!member) {
      if (user?.email) {
        supabase.from('applications').select('*')
          .eq('email', user.email)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
          .then(({ data }: any) => {
            if (data) setPendingApp(data)
            else {
              try {
                const raw = localStorage.getItem('msf-pending-app')
                if (raw) setPendingApp(JSON.parse(raw))
              } catch {}
            }
          })
          .catch(() => {})
      }
      return
    }
    Promise.all([
      supabase.from('donations').select('*').eq('member_id', member.id).order('donated_on', { ascending: false }),
      supabase.from('monthly_fees').select('*').eq('member_id', member.id),
      supabase.from('funds').select('*'),
      supabase.from('attendance').select('event_id, present').eq('member_id', member.id).eq('present', true),
      supabase.from('events').select('id').lte('event_date', new Date().toISOString()),
      supabase.from('field_reports').select('id').eq('submitted_by', member.id),
    ]).then(([dRes, fRes, fdRes, aRes, eRes, rRes]: any) => {
      setDon(dRes?.data || [])
      setFees(fRes?.data || [])
      setFunds(fdRes?.data || [])
      setEngStats({
        attended: (aRes?.data || []).length,
        totalEvents: (eRes?.data || []).length,
        reports: (rRes?.data || []).length,
      })
    })
  }, [member?.id, user?.email])

  if (!user) return null

  const color = settings?.theme_color || '#AF50FF'

  const logout = (
    <button className="w-full border border-red-300 text-red-600 rounded-xl py-2.5 text-sm font-semibold lg:col-span-3 lg:row-start-7 lg:self-start"
      onClick={async () => { await supabase.auth.signOut(); onOut() }}>
      লগআউট
    </button>
  )

  async function recheckMembership() {
    if (!user?.id) return
    setChecking(true)
    const { data: m } = await supabase.from('members').select('*').eq('auth_user_id', user.id).maybeSingle()
    if (m) {
      setMember?.(m)
      setChecking(false)
      return
    }
    if (user?.email) {
      const { data: app } = await supabase.from('applications').select('*')
        .eq('email', user.email).order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (app) setPendingApp(app)
    }
    setChecking(false)
  }

  /* --- কোড ছাড়া আবেদনকারী / অনুমোদনের অপেক্ষায় থাকা ড্যাশবোর্ড --- */
  if (!member) {
    const isRejected = pendingApp?.status === 'rejected'
    return (
      <div className="space-y-3">
        <div className="card-3d bg-white p-5 space-y-3">
          <div className="flex items-start gap-3">
            <span
              className={
                'w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ' +
                (isRejected ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-700')
              }
            >
              {isRejected ? <ShieldAlert className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </span>
            <div className="min-w-0 flex-1">
              <span
                className={
                  'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ' +
                  (isRejected ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800')
                }
              >
                {!isRejected && <Clock className="w-3 h-3" />}
                {isRejected ? 'আবেদন প্রত্যাখ্যাত' : 'অ্যাডমিন অনুমোদনের অপেক্ষায়'}
              </span>
              <h2 className="font-bold text-base">
                {pendingApp?.full_name || user?.user_metadata?.full_name || user?.email}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                {isRejected
                  ? 'দুঃখিত, আপনার আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে ফাউন্ডেশনের সাথে যোগাযোগ করুন।'
                  : 'আপনার আবেদন জমা হয়েছে। অ্যাডমিন যাচাই করে অনুমোদন দিলে আপনার সদস্য ড্যাশবোর্ড ও আইডি কার্ড এখানে চালু হবে।'}
              </p>
            </div>
          </div>

          {pendingApp && (
            <div className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
              {pendingApp.phone && <p>মোবাইল: <b>{pendingApp.phone}</b></p>}
              {pendingApp.district && <p>জেলা: <b>{pendingApp.district}</b></p>}
              {pendingApp.created_at && <p>আবেদনের সময়: {fmtDT(pendingApp.created_at)}</p>}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={recheckMembership}
              className="flex-1 bg-green-700 text-white font-semibold rounded-xl py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={'w-3.5 h-3.5 ' + (checking ? 'animate-spin' : '')} />
              {checking ? 'যাচাই হচ্ছে...' : 'অবস্থা রিফ্রেশ করুন'}
            </button>
            {settings?.hotline && (
              <a
                href={'tel:' + settings.hotline}
                className="border border-green-700 text-green-700 font-semibold rounded-xl px-4 py-2.5 text-xs flex items-center gap-1"
              >
                <Phone className="w-3.5 h-3.5" /> কল
              </a>
            )}
          </div>
        </div>
        {logout}
      </div>
    )
  }

  /* --- সক্রিয় সদস্যের নতুন ড্যাসবোর্ড --- */
  const joined = member.joined_at ? new Date(member.joined_at) : new Date(2000, 0, 1)
  const jIdx = joined.getFullYear() * 12 + joined.getMonth()
  const nIdx = now.getFullYear() * 12 + now.getMonth()

  function state(m: number) {
    if (fees.some(f => f.year === year && f.month === m && f.status === 'paid')) return 'paid'
    const idx = year * 12 + (m - 1)
    if (idx < jIdx) return 'na'
    return idx <= nIdx ? 'due' : 'future'
  }
  const states = MONTHS.map((_, i) => state(i + 1))
  const paidN = states.filter(s => s === 'paid').length
  const dueN = states.filter(s => s === 'due').length
  const dueAmt = states.reduce((t, x, i) => (x === 'due' ? t + feeFor(settings, member.id, year, i + 1) : t), 0)
  const totalDon = don.reduce((t, d) => t + Number(d.amount), 0)
  const fundName = (id: string) => funds.find(f => f.id === id)?.name || '-'

  async function savePhoto(url: string) {
    const { error } = await supabase.from('members').update({ photo_url: url }).eq('id', member.id)
    if (!error) setMember({ ...member, photo_url: url })
  }

  const chip: Record<string, string> = {
    paid: 'text-white',
    due: 'bg-red-100 text-red-700 border border-red-300',
    future: 'bg-gray-100 text-gray-400',
    na: 'bg-gray-50 text-gray-300',
  }
  const chipStyle: Record<string, any> = {
    paid: {
      background: 'linear-gradient(160deg, #C77DFF, #AF50FF 70%)',
      boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,.5), inset 0 -6px 10px rgba(0,0,0,.18), 0 8px 14px -6px rgba(8,122,67,.55)',
      border: '1px solid rgba(255,255,255,.25)',
    },
    due: { boxShadow: 'inset 0 1px 0 rgba(255,255,255,.7), 0 6px 12px -6px rgba(225,29,72,.35)' },
    future: {}, na: {},
  }

  return (
    <div className="mint-desk space-y-3.5 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:items-start">
      <style>{`@media print{body *{visibility:hidden}#idcard,#idcard *{visibility:visible}#idcard{position:fixed;left:10px;top:10px;width:340px}}`}</style>

      {/* মোবাইল Mint হেডার — শুভেচ্ছা + গোল সার্চ পিল (GlobalSearch খোলে) */}
      <div className="space-y-2.5 lg:hidden">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-500">আসসালামু আলাইকুম,</p>
          <h2 className="text-[24px] font-extrabold tracking-tight text-slate-900 leading-tight truncate">{member.full_name}</h2>
          <p className="text-[11px] text-slate-500 font-medium">{settings?.org_name || ''} · সদস্য ড্যাশবোর্ড</p>
        </div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('open-global-search'))}
          className="w-full flex items-center gap-2.5 rounded-full bg-slate-100 hover:bg-slate-200/70 transition-colors text-slate-400 text-[13px] font-medium pl-4 pr-3 py-3"
        >
          <Search size={16} className="shrink-0" />
          <span className="truncate">নোটিশ, সদস্যের নাম/আইডি/ফোন বা রসিদ খুঁজুন...</span>
        </button>
      </div>

      {/* আধুনিক ওয়েলকাম প্রোফাইল ব্যানার */}
      <div
        className="sheen-host rounded-3xl p-5 text-white space-y-3 lg:col-span-3 lg:row-start-1 lg:self-start"
        style={{
          background: `radial-gradient(300px 170px at 92% 0%, rgba(245,158,11,.5), transparent 60%), radial-gradient(240px 180px at 0% 110%, rgba(255,255,255,.16), transparent 60%), linear-gradient(140deg, ${color}, #0a6e46 55%, #064e3b)`,
          boxShadow: `0 34px 60px -22px ${color}ee, 0 14px 26px -12px rgba(0,0,0,.4), inset 0 2px 0 rgba(255,255,255,.4), inset 0 -20px 32px rgba(0,0,0,.18)`,
          border: '1px solid rgba(255,255,255,.3)',
        }}
      >
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(155deg, rgba(255,255,255,.22), transparent 45%)' }} />
        {/* floating glossy 3D orbs */}
        <div className="prem-float absolute rounded-full pointer-events-none"
          style={{ width: 92, height: 92, right: 18, top: 14, background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,.85), rgba(245,158,11,.55) 45%, rgba(245,158,11,.05) 75%)', filter: 'blur(1px)', opacity: .8, boxShadow: '0 18px 30px -10px rgba(0,0,0,.35)' }} />
        <div className="prem-float-d absolute rounded-full pointer-events-none"
          style={{ width: 44, height: 44, right: 108, bottom: 12, background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,.9), rgba(110,231,183,.5) 50%, rgba(110,231,183,.05) 78%)', opacity: .75, boxShadow: '0 14px 24px -8px rgba(0,0,0,.3)' }} />
        <div className="prem-float absolute rounded-full pointer-events-none"
          style={{ width: 26, height: 26, left: '46%', top: 10, background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,.95), rgba(255,255,255,.15) 70%)', opacity: .6, animationDelay: '-2.4s' }} />
        <div className="relative flex items-center gap-3.5">
          {member.photo_url ? (
            <img src={member.photo_url} className="w-16 h-16 rounded-2xl object-cover border-2 border-white/70 shrink-0" style={{ boxShadow: '0 16px 28px -8px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.4)' }} />
          ) : (
            <div className="tile-3d w-16 h-16 flex items-center justify-center shrink-0"
              style={{ background: 'linear-gradient(145deg, rgba(255,255,255,.38), rgba(255,255,255,.10))', borderRadius: 18 }}>
              <User size={30} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20">
                {roleLabel(member.role)}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/25 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> সক্রিয় সদস্য
              </span>
            </div>
            <h2 className="font-extrabold text-xl tracking-tight truncate mt-1">{member.full_name}</h2>
            <p className="text-xs text-white/80 flex items-center gap-2 flex-wrap">
              <span>আইডি: <b>{member.member_code || 'নতুন'}</b></span>
              {member.joined_at && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" /> {bnd(member.joined_at)}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="pt-1">
          <PhotoPicker supabase={supabase} folder="members" label="প্রোফাইল ছবি পরিবর্তন করুন" onDone={savePhoto} />
        </div>
      </div>

      {/* দ্রুত শর্টকাট বাটন */}
      {onNav && (
        <div className="grid grid-cols-4 gap-2 lg:col-span-3 lg:row-start-2 lg:self-start lg:gap-3">
          {[
            [HeartHandshake, 'হিসাব', 'finance', '#059669'],
            [Droplet, 'রক্তদান', 'blood', '#dc2626'],
            [CalendarDays, 'ক্যালেন্ডার', 'calendar', '#0284c7'],
            [Users, 'সদস্য', 'members', '#7c3aed'],
          ].map(([Icon, label, tabKey, bg]: any) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => onNav(tabKey)}
              className="tilt3d card-3d prem-lift bg-white p-3 flex flex-col items-center gap-2 min-h-[44px]"
            >
              <span className="tile-3d w-12 h-12 flex items-center justify-center text-white" style={{ background: `linear-gradient(150deg, ${bg}f2, ${bg} 55%, ${bg}b0)`, borderRadius: 15 }}>
                <Icon className="w-5 h-5 relative" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }} />
              </span>
              <span className="text-[11px] font-bold">{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* আর্থিক সারসংক্ষেপ — সব স্ক্রিনে Mint-স্টাইল সাদা KPI কার্ড (মোবাইলে ২ কলাম) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-5 text-left tabular-nums lg:col-span-3 lg:row-start-3 lg:self-start">
        <div className="tilt3d card-3d kpi-card p-3.5 lg:p-5 space-y-2 lg:space-y-2.5">
          <span className="w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0" style={{ background: '#0596691c', color: '#059669', borderRadius: 13 }}>
            <HeartHandshake className="w-5 h-5" />
          </span>
          <p className="text-[11px] lg:text-xs text-gray-500 font-semibold">মোট দান</p>
          <p className="mint-num font-extrabold text-slate-900 text-[22px] lg:text-[26px] leading-none">{taka(totalDon)}</p>
        </div>
        <div className="tilt3d card-3d kpi-card p-3.5 lg:p-5 space-y-2 lg:space-y-2.5">
          <span className="w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0" style={{ background: '#0284c71c', color: '#0284c7', borderRadius: 13 }}>
            <CheckCircle2 className="w-5 h-5" />
          </span>
          <p className="text-[11px] lg:text-xs text-gray-500 font-semibold">ফি পরিশোধ</p>
          <p className="mint-num font-extrabold text-slate-900 text-[22px] lg:text-[26px] leading-none">{paidN.toLocaleString('bn-BD')} মাস</p>
        </div>
        <div className="tilt3d card-3d kpi-card p-3.5 lg:p-5 space-y-2 lg:space-y-2.5">
          <span className="w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0" style={{ background: '#e11d481c', color: '#e11d48', borderRadius: 13 }}>
            <Clock className="w-5 h-5" />
          </span>
          <p className="text-[11px] lg:text-xs text-gray-500 font-semibold">বকেয়া ({dueN} মাস)</p>
          <p className="mint-num font-extrabold text-slate-900 text-[22px] lg:text-[26px] leading-none">{taka(dueAmt)}</p>
        </div>
        <div className="tilt3d card-3d kpi-card p-3.5 lg:p-5 space-y-2 lg:space-y-2.5">
          <span className="w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0" style={{ background: '#7c3aed1c', color: '#7c3aed', borderRadius: 13 }}>
            <Award className="w-5 h-5" />
          </span>
          <p className="text-[11px] lg:text-xs text-gray-500 font-semibold">ইভেন্ট ও রিপোর্ট</p>
          <p className="mint-num font-extrabold text-slate-900 text-[22px] lg:text-[26px] leading-none">{(engStats.attended + engStats.reports).toLocaleString('bn-BD')} টি</p>
        </div>
      </div>

      {/* অবদান ও সক্রিয় অংশগ্রহণ অগ্রগতি ট্র্যাকার */}
      {(() => {
        const expectedMonths = Math.max(1, paidN + dueN)
        const feeRatio = Math.min(1, paidN / expectedMonths)
        const donRatio = Math.min(1, don.length / 4)
        const actBase = Math.max(1, engStats.totalEvents + 2)
        const actRatio = Math.min(1, (engStats.attended + engStats.reports) / actBase)
        const overallPct = Math.round((feeRatio * 55 + donRatio * 25 + actRatio * 20))
        const tier =
          overallPct >= 85
            ? 'অগ্রণী মানবসেবক'
            : overallPct >= 60
              ? 'নিয়মিত অবদানকারী'
              : overallPct >= 30
                ? 'সক্রিয় অংশগ্রহণকারী'
                : 'উদীয়মান সদস্য'
        const tip =
          dueN > 0
            ? `${year} সালের বাকি ${dueN.toLocaleString('bn-BD')} মাসের ফি পরিশোধ করলে আপনার নিয়মিততা আরও বাড়বে।`
            : don.length === 0
              ? 'যেকোনো একটি চলমান প্রকল্পে ছোট্ট একটি অনুদান দিয়ে অংশগ্রহণ বাড়ান।'
              : 'অসাধারণ! আপনার নিয়মিত অবদান ফাউন্ডেশনের কার্যক্রমকে এগিয়ে নিচ্ছে।'

        return (
          <div className="card-3d bg-white p-4 lg:p-5 space-y-3 lg:col-start-3 lg:row-start-4 lg:self-start">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold flex items-center gap-1" style={{ color }}>
                  <Award size={13} />
                  <span>অবদান ও অংশগ্রহণ অগ্রগতি</span>
                </p>
                <h3 className="font-extrabold text-[15px] tracking-tight text-slate-900 truncate">{tier}</h3>
              </div>
              <span className="text-xl font-extrabold tabular-nums shrink-0" style={{ color }}>
                {overallPct.toLocaleString('bn-BD')}%
              </span>
            </div>

            <div className="h-3 rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${barReady ? Math.max(overallPct, 4) : 0}%`,
                  background: `linear-gradient(90deg, #f59e0b, ${color})`,
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="rounded-xl bg-gray-50 p-2 border border-gray-100">
                <p className="text-[10px] text-gray-500">ফি নিয়মিততা ({year})</p>
                <p className="text-xs font-extrabold text-emerald-700 mt-0.5">
                  {paidN.toLocaleString('bn-BD')}/{expectedMonths.toLocaleString('bn-BD')} মাস
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-2 border border-gray-100">
                <p className="text-[10px] text-gray-500">মোট অনুদান</p>
                <p className="text-xs font-extrabold text-sky-700 mt-0.5">
                  {don.length.toLocaleString('bn-BD')} বার
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-2 border border-gray-100">
                <p className="text-[10px] text-gray-500">ইভেন্ট ও রিপোর্ট</p>
                <p className="text-xs font-extrabold text-amber-700 mt-0.5">
                  {(engStats.attended + engStats.reports).toLocaleString('bn-BD')} টি
                </p>
              </div>
            </div>

            <p className="text-[11px] text-gray-600 leading-relaxed">{tip}</p>
          </div>
        )
      })()}

      {/* গত ১২ মাসের ব্যক্তিগত অবদান ড্যাশবোর্ড চার্ট — ডেস্কটপে বড় Mint প্যানেল */}
      <div className="lg:col-span-2 lg:row-start-4 lg:self-start">
        <MemberContributionChart
          don={don}
          fees={fees}
          settings={settings}
          memberId={member.id}
          color={color}
        />
      </div>

      {/* মাসিক ফি খতিয়ান */}
      <div className="card-3d bg-white p-4 lg:p-5 space-y-3 lg:col-span-2 lg:row-start-5 lg:self-start">
        <div className="flex justify-between items-center">
          <h3 className="font-extrabold text-[15px] tracking-tight text-slate-900">মাসিক ফি খতিয়ান ({year})</h3>
          <select className="border rounded-lg px-2 py-1 text-xs bg-white font-semibold" value={year}
            onChange={e => setYear(Number(e.target.value))}>
            {[0, 1, 2].map(i => <option key={i} value={now.getFullYear() - i}>{now.getFullYear() - i}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => {
            const paidRow = fees.find(f => f.year === year && f.month === i + 1 && f.status === 'paid')
            return (
              <div key={m} style={chipStyle[states[i]]} className={'rounded-xl py-2 text-center text-xs font-semibold ' + chip[states[i]]}>
                {m}
                <div className="text-[10px] font-normal">
                  {states[i] === 'paid' ? 'পেইড' : states[i] === 'due' ? 'বকেয়া' : '-'}
                </div>
                {paidRow?.paid_on && (
                  <div className="text-[9px] font-normal opacity-80">{bnd(paidRow.paid_on)}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* দানের ইতিহাস */}
      <div className="card-3d bg-white p-4 lg:p-5 space-y-2 lg:col-span-2 lg:row-start-6 lg:self-start">
        <h3 className="font-extrabold text-[15px] tracking-tight text-slate-900">আমার দানের ইতিহাস</h3>
        {don.length === 0 && <p className="text-sm text-gray-500">এখনও কোনো দান নেই</p>}
        {don.map(d => (
          <div key={d.id} className="flex justify-between items-center border-t pt-2">
            <div>
              <p className="text-sm font-semibold">{fundName(d.fund_id)}</p>
              <p className="text-xs text-gray-500">
                {bnd(d.donated_on || d.created_at)} · রসিদ: {d.receipt_no || '-'}
              </p>
              <p className="text-[11px] text-gray-400 flex items-center gap-1">
                <Ic i={Clock} s={11} />
                <span>{fmtDT(d.created_at)}</span>
              </p>
            </div>
            <div className="text-right space-y-1">
              <p className="font-bold text-green-700">{taka(d.amount)}</p>
              <ReceiptBtn supabase={supabase} d={d} fund={fundName(d.fund_id)} donor={member.full_name} settings={settings} />
            </div>
          </div>
        ))}
      </div>

      {/* ডিজিটাল আইডি কার্ড */}
      <div className="card-3d bg-white p-4 lg:p-5 space-y-3 lg:col-start-3 lg:row-start-6 lg:self-start">
        <h3 className="font-extrabold text-[15px] tracking-tight text-slate-900">ডিজিটাল আইডি কার্ড</h3>
        <div id="idcard" className="rounded-2xl overflow-hidden border max-w-[340px] mx-auto" style={{ boxShadow: '0 22px 38px -14px rgba(15,34,51,.45), inset 0 1px 0 rgba(255,255,255,.6)' }}>
          <div className="text-white p-3 flex items-center gap-2" style={{ background: color }}>
            {settings?.logo_url && <img src={settings.logo_url} className="w-9 h-9 rounded-full object-cover" />}
            <p className="font-bold text-sm">{settings?.org_name}</p>
          </div>
          <div className="p-3 flex gap-3 bg-white">
            {member.photo_url ? (
              <img src={member.photo_url} className="w-20 h-20 rounded-xl object-cover" />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-gray-200 flex items-center justify-center text-gray-400">
                <User size={36} />
              </div>
            )}
            <div className="text-sm space-y-0.5">
              <p className="font-bold">{member.full_name}</p>
              <p>আইডি: {member.member_code}</p>
              <p>পদবী: {roleLabel(member.role)}</p>
              <p>রক্তের গ্রুপ: {member.blood_group || '-'}</p>
              <p>মেয়াদ: {member.valid_until ? bnd(member.valid_until) : '-'}</p>
            </div>
          </div>
        </div>
        <button className="w-full border border-green-700 text-green-700 rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-1.5"
          onClick={() => window.print()}>
          <Ic i={Printer} s={16} />
          <span>প্রিন্ট / PDF হিসেবে সেভ</span>
        </button>
      </div>

      {logout}
    </div>
  )
}
