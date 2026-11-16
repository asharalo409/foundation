import { useEffect, useMemo, useState } from 'react'
import { createSupabaseTempClient } from './supabase'
import PhotoPicker from './Upload'
import { fmtDT } from './time'
import RoleManager from './RoleManager'
import { getRoles, canMe } from './roles'
import { Ic } from './UI'
import { setFeatures } from './features'
import { playSound } from './sound'
import {
  Check, CheckCircle2, AlertTriangle, Copy, Clock, Phone, Mail, Droplet, MapPin,
  Hash, CalendarDays, Crown, RefreshCw, KeyRound, Settings2, TrendingUp,
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'

const rolesMap = (): Record<string, string> =>
  Object.fromEntries(getRoles().map(r => [r.key, r.label]))

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 bg-white outline-none focus:border-green-600'
const btn =
  'bg-green-700 text-white font-semibold rounded-lg px-4 py-2 active:opacity-80 disabled:opacity-50'

const bnd = (s: string) => new Date(s).toLocaleDateString('bn-BD')
const bn = (n: number) => n.toLocaleString('bn-BD')

function genPass() {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const a = new Uint32Array(10)
  crypto.getRandomValues(a)
  let s = ''
  a.forEach(n => { s += c[n % c.length] })
  return s
}

async function copy(s: string) {
  try {
    await navigator.clipboard.writeText(s)
  } catch {}
}

async function createLogin(supabase: any, memberId: string, email: string, password: string) {
  await supabase.from('members').update({ email }).eq('id', memberId)

  const tmp = createSupabaseTempClient()
  const { data, error } = await tmp.auth.signUp({ email, password })
  if (error) return { ok: false, msg: error.message }

  if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
    const { data: linked, error: e2 } = await supabase.rpc('link_member_login', { p_member: memberId })
    if (!e2 && linked) return { ok: true, linked: true }
    return { ok: false, msg: 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে, কিন্তু যুক্ত করা যায়নি' }
  }
  const { error: e3 } = await supabase.from('members')
    .update({ auth_user_id: data.user.id }).eq('id', memberId)
  if (e3) return { ok: false, msg: e3.message }
  return { ok: true, needConfirm: !data.session }
}

function CredCard({ cred, onClose }: any) {
  const text =
    `${cred.name}, আপনার সদস্য লগইন তৈরি হয়েছে।\nসাইট: ${window.location.origin}${window.location.pathname}\nইমেইল: ${cred.email}\nপাসওয়ার্ড: ${cred.pass}`
  return (
    <div className="bg-green-50 border border-green-400 rounded-xl p-4 space-y-2">
      <p className="font-bold text-sm flex items-center gap-1.5">
        <Ic i={CheckCircle2} className="text-green-700" />
        <span>লগইন তৈরি হয়েছে: {cred.name}</span>
      </p>
      <p className="text-sm">ইমেইল: <b>{cred.email}</b></p>
      <p className="text-sm">পাসওয়ার্ড: <b>{cred.pass}</b></p>
      {cred.confirm && (
        <p className="text-xs text-amber-700 flex items-center gap-1.5">
          <Ic i={AlertTriangle} className="text-amber-700 shrink-0" />
          <span>Supabase-এ "Confirm email" চালু আছে, তাই সদস্যকে আগে ইমেইলের লিংকে ক্লিক করতে হবে। এড়াতে ওটা বন্ধ করুন।</span>
        </p>
      )}
      <p className="text-[11px] text-gray-500">এই পাসওয়ার্ড শুধু এখন একবারই দেখা যাবে। সদস্যকে পাঠিয়ে দিন।</p>
      <div className="flex gap-2">
        <button className={btn + ' flex items-center gap-1.5'} onClick={() => copy(text)}>
          <Ic i={Copy} />
          <span>বার্তা কপি করুন</span>
        </button>
        <button className="border rounded-lg px-4" onClick={onClose}>বন্ধ</button>
      </div>
    </div>
  )
}

const PERM_OF: Record<string, string> = {
  apps: 'manage_members',
  members: 'manage_members',
  roles: 'manage_roles',
  features: 'manage_settings',
  settings: 'manage_settings',
}

const MONTHS_BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
const MONTHS_FULL_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')

function DonationTrendsChart({ supabase }: { supabase: any }) {
  const curYear = new Date().getFullYear()
  const [rows, setRows] = useState<any[]>([])
  const [year, setYear] = useState<number>(curYear)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('donations')
      .select('amount, donated_on, created_at')
      .then(({ data }: any) => {
        setRows(data || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const years = useMemo(() => {
    const ys = new Set<number>([curYear])
    rows.forEach(r => {
      const ds = r.donated_on || r.created_at
      if (!ds) return
      const y = new Date(ds).getFullYear()
      if (Number.isFinite(y)) ys.add(y)
    })
    return Array.from(ys).sort((a, b) => b - a)
  }, [rows, curYear])

  const { chartData, yearTotal, peakMonth, avgMonthly } = useMemo(() => {
    const monthly = Array(12).fill(0)
    rows.forEach(r => {
      const ds = r.donated_on || r.created_at
      if (!ds) return
      const d = new Date(ds)
      if (!Number.isFinite(d.getTime()) || d.getFullYear() !== year) return
      monthly[d.getMonth()] += Number(r.amount || 0)
    })

    let running = 0
    const data = MONTHS_BN.map((short, idx) => {
      const amount = Math.round(monthly[idx])
      running += amount
      return {
        short,
        fullName: MONTHS_FULL_BN[idx],
        amount,
        cumulative: running,
      }
    })

    let bestIdx = 0
    monthly.forEach((v, idx) => { if (v > monthly[bestIdx]) bestIdx = idx })
    const nonZeroMonths = monthly.filter(v => v > 0).length || 1
    return {
      chartData: data,
      yearTotal: running,
      peakMonth: monthly[bestIdx] > 0 ? `${MONTHS_FULL_BN[bestIdx]} (${taka(monthly[bestIdx])})` : '—',
      avgMonthly: Math.round(running / nonZeroMonths),
    }
  }, [rows, year])

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-100 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-green-700 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> আর্থিক প্রবৃদ্ধি বিশ্লেষণ
          </p>
          <h3 className="font-bold text-base">মাসিক অনুদানের প্রবণতা ({bn(year)})</h3>
        </div>
        <select
          className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white outline-none focus:border-green-600"
          value={year}
          onChange={e => setYear(Number(e.target.value))}
          aria-label="বছর নির্বাচন করুন"
        >
          {years.map(y => (
            <option key={y} value={y}>{bn(y)}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-emerald-50 p-2.5">
          <p className="text-[10px] text-gray-500">বছরের মোট অনুদান</p>
          <p className="text-sm font-extrabold text-green-700 mt-0.5">{taka(yearTotal)}</p>
        </div>
        <div className="rounded-xl bg-sky-50 p-2.5">
          <p className="text-[10px] text-gray-500">মাসিক গড় (সক্রিয়)</p>
          <p className="text-sm font-extrabold text-sky-700 mt-0.5">{taka(avgMonthly)}</p>
        </div>
        <div className="rounded-xl bg-amber-50 p-2.5">
          <p className="text-[10px] text-gray-500">সর্বোচ্চ মাস</p>
          <p className="text-[11px] font-bold text-amber-700 mt-0.5 truncate">{peakMonth}</p>
        </div>
      </div>

      {loading ? (
        <p className="text-center text-xs text-gray-400 py-10">চার্ট লোড হচ্ছে...</p>
      ) : (
        <div className="w-full h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="adminDonationGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.6} />
              <XAxis dataKey="short" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 10, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (v >= 1000 ? `${bn(Math.round(v / 1000))}k` : bn(v))}
              />
              <Tooltip
                formatter={(value: any) => [taka(Number(value || 0)), 'মাসিক অনুদান']}
                labelFormatter={(label: any, payload: any) => payload?.[0]?.payload?.fullName || label}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #d1fae5',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="#15803d"
                strokeWidth={2.5}
                fill="url(#adminDonationGrad)"
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

export default function Admin({ supabase }: { supabase: any }) {
  const secs = [
    ['apps', 'আবেদন'],
    ['members', 'সদস্য'],
    ['roles', 'পদবী'],
    ['features', 'ফিচার'],
    ['settings', 'সেটিংস'],
  ].filter(([k]) => canMe(PERM_OF[k]))

  const [sec, setSec] = useState(secs[0]?.[0] || 'apps')

  if (!secs.length)
    return <p className="text-center text-sm text-gray-500 py-6">এই অংশ দেখার অনুমতি নেই</p>

  return (
    <div className="space-y-3">
      <DonationTrendsChart supabase={supabase} />

      <div className="flex gap-2 overflow-x-auto">
        {secs.map(([k, l]) => (
          <button key={k} onClick={() => setSec(k)}
            className={'flex-1 py-2 px-3 rounded-lg text-sm font-semibold whitespace-nowrap ' +
              (sec === k ? 'bg-green-700 text-white' : 'bg-white border')}>
            {l}
          </button>
        ))}
      </div>
      {sec === 'apps' && <Apps supabase={supabase} />}
      {sec === 'members' && <Members supabase={supabase} />}
      {sec === 'roles' && <RoleManager supabase={supabase} />}
      {sec === 'features' && <Features supabase={supabase} />}
      {sec === 'settings' && <SettingsForm supabase={supabase} />}
    </div>
  )
}

function Apps({ supabase }: { supabase: any }) {
  const [list, setList] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const [ap, setAp] = useState<any>(null)
  const [cred, setCred] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [joinCode, setJoinCode] = useState('MSF2026')
  const [featuresObj, setFeaturesObj] = useState<any>({})
  const [codeMsg, setCodeMsg] = useState('')

  async function load() {
    const [appsRes, stRes] = await Promise.all([
      supabase.from('applications').select('*')
        .eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('settings').select('features').eq('id', 1).single(),
    ])
    setList(appsRes.data || [])
    const f = stRes?.data?.features || {}
    setFeaturesObj(f)
    if (f.join_code) setJoinCode(String(f.join_code))
  }
  useEffect(() => { load() }, [])

  async function saveJoinCode() {
    const cleaned = joinCode.trim().toUpperCase() || 'MSF2026'
    const nextFeatures = { ...featuresObj, join_code: cleaned }
    const { error } = await supabase.from('settings').update({ features: nextFeatures }).eq('id', 1)
    if (error) setCodeMsg('সেভ হয়নি: ' + error.message)
    else {
      setFeaturesObj(nextFeatures)
      setJoinCode(cleaned)
      setCodeMsg('কোড সেভ হয়েছে!')
      setTimeout(() => setCodeMsg(''), 2500)
    }
  }

  function start(a: any) {
    setAp({ a, email: a.email || '', pass: genPass(), make: true })
    setMsg('')
  }

  async function approve() {
    const a = ap.a
    setBusy(true)
    const email = (ap.email || '').trim()
    const code = 'MSF-' + Math.floor(1000 + Math.random() * 9000)
    const { data: m, error } = await supabase.from('members').insert({
      full_name: a.full_name, phone: a.phone, email: email || null,
      blood_group: a.blood_group, district: a.district, role: 'member',
      member_code: code, is_active: true,
    }).select().single()
    if (error) { setBusy(false); setMsg('ব্যর্থ: ' + error.message); return }
    await supabase.from('applications').update({ status: 'approved' }).eq('id', a.id)

    let note = 'সদস্য যুক্ত হয়েছে'
    if (ap.make && email) {
      const r: any = await createLogin(supabase, m.id, email, ap.pass)
      if (r.ok)
        setCred({
          name: a.full_name, email,
          pass: r.linked ? '(আগের পাসওয়ার্ডই চলবে)' : ap.pass,
          confirm: r.needConfirm,
        })
      else note = 'সদস্য যুক্ত হয়েছে, কিন্তু লগইন তৈরি হয়নি: ' + r.msg
    }
    setBusy(false)
    setAp(null)
    setMsg(note)
    load()
  }

  async function reject(a: any) {
    await supabase.from('applications').update({ status: 'rejected' }).eq('id', a.id)
    load()
  }

  return (
    <div className="space-y-3">
      {/* তাৎক্ষণিক রেজিস্ট্রেশন গোপন কোড সেটিং */}
      <div className="bg-white rounded-xl p-3.5 shadow-sm border border-emerald-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-green-700">তাৎক্ষণিক রেজিস্ট্রেশন কোড (Invite Code)</p>
            <p className="text-[11px] text-gray-500">রেজিস্ট্রেশনের সময় এই কোড দিলে অনুমোদনের অপেক্ষা ছাড়াই ড্যাশবোর্ড খুলবে।</p>
          </div>
          <button
            type="button"
            onClick={() => copy(joinCode)}
            className="border border-green-600 text-green-700 rounded-lg px-2.5 py-1 text-xs font-semibold shrink-0 flex items-center gap-1"
          >
            <Ic i={Copy} s={12} /> কপি
          </button>
        </div>
        <div className="flex gap-2">
          <input
            className={input + ' uppercase font-bold tracking-wider'}
            value={joinCode}
            onChange={e => setJoinCode(e.target.value)}
            placeholder="MSF2026"
          />
          <button type="button" onClick={saveJoinCode} className={btn + ' whitespace-nowrap text-xs'}>
            কোড সেভ
          </button>
        </div>
        {codeMsg && <p className="text-xs text-green-700 font-semibold">{codeMsg}</p>}
      </div>

      {cred && <CredCard cred={cred} onClose={() => setCred(null)} />}
      {msg && <p className="text-sm text-center">{msg}</p>}
      {list.length === 0 && <p className="text-center text-gray-500 text-sm">কোনো নতুন আবেদন নেই</p>}
      {list.map(a => (
        <div key={a.id} className="bg-white rounded-xl p-4 shadow-sm space-y-1">
          <p className="font-bold">{a.full_name}</p>
          <p className="text-[11px] text-gray-400 flex items-center gap-1">
            <Ic i={Clock} s={12} />
            <span>আবেদনের সময়: {fmtDT(a.created_at)}</span>
          </p>
          <p className="text-sm flex items-center gap-1">
            <Ic i={Phone} />
            <span>{a.phone}</span>
          </p>
          {a.email && (
            <p className="text-sm flex items-center gap-1">
              <Ic i={Mail} />
              <span>{a.email}</span>
            </p>
          )}
          <p className="text-sm flex items-center gap-1">
            <Ic i={Droplet} /> {a.blood_group || '-'} · <Ic i={MapPin} /> {a.district || '-'}
          </p>
          {a.message && <p className="text-sm text-gray-600">"{a.message}"</p>}

          {ap?.a.id === a.id ? (
            <div className="border-t pt-2 space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={ap.make}
                  onChange={e => setAp({ ...ap, make: e.target.checked })} />
                সদস্যের জন্য লগইন অ্যাকাউন্ট তৈরি করুন
              </label>
              {ap.make && (
                <>
                  <input className={input} type="email" placeholder="ইমেইল (লগইনের জন্য)" value={ap.email}
                    onChange={e => setAp({ ...ap, email: e.target.value })} />
                  <div className="flex gap-2">
                    <input className={input} value={ap.pass} onChange={e => setAp({ ...ap, pass: e.target.value })} />
                    <button className="border rounded-lg px-3 text-sm flex items-center justify-center"
                      onClick={() => setAp({ ...ap, pass: genPass() })}>
                      <Ic i={RefreshCw} />
                    </button>
                  </div>
                </>
              )}
              <div className="flex gap-2">
                <button className={btn} disabled={busy} onClick={approve}>
                  {busy ? 'অপেক্ষা করুন...' : 'অনুমোদন নিশ্চিত করুন'}
                </button>
                <button className="border rounded-lg px-4" onClick={() => setAp(null)}>বাতিল</button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2 pt-2">
              <button className={btn} onClick={() => start(a)}>অনুমোদন</button>
              <button className="border border-red-300 text-red-600 rounded-lg px-4 py-2"
                onClick={() => reject(a)}>বাতিল</button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Members({ supabase }: { supabase: any }) {
  const [list, setList] = useState<any[]>([])
  const [lg, setLg] = useState<any>(null)
  const [cred, setCred] = useState<any>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<'all' | 'active' | 'inactive' | 'committee'>('all')

  async function load() {
    const { data } = await supabase.from('members').select('*')
      .order('joined_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function setRole(id: string, role: string) {
    const { error } = await supabase.from('members').update({ role }).eq('id', id)
    setMsg(error ? 'ব্যর্থ: ' + error.message : '')
    load()
  }
  async function toggle(m: any) {
    const { error } = await supabase.from('members').update({ is_active: !m.is_active }).eq('id', m.id)
    setMsg(error ? 'ব্যর্থ: ' + error.message : '')
    load()
  }

  async function makeLogin() {
    const email = (lg.email || '').trim()
    if (!email || !lg.pass) { setMsg('ইমেইল ও পাসওয়ার্ড দিন'); return }
    setBusy(true)
    const r: any = await createLogin(supabase, lg.m.id, email, lg.pass)
    setBusy(false)
    if (r.ok) {
      setCred({
        name: lg.m.full_name, email,
        pass: r.linked ? '(আগের পাসওয়ার্ডই চলবে)' : lg.pass,
        confirm: r.needConfirm,
      })
      setLg(null)
      setMsg('')
      load()
    } else setMsg('ব্যর্থ: ' + r.msg)
  }

  const total = list.length
  const activeCount = list.filter(m => m.is_active !== false).length
  const inactiveCount = list.filter(m => m.is_active === false).length
  const admins = list.filter(m => m.role === 'admin').length
  const exec = list.filter(m => m.role && m.role !== 'member' && m.is_active !== false).length
  const vol = list.filter(m => m.role === 'member').length

  const qTrim = q.trim().toLowerCase()
  const qDigits = qTrim.replace(/\D/g, '')
  const visibleList = list.filter(m => {
    if (cat === 'active' && m.is_active === false) return false
    if (cat === 'inactive' && m.is_active !== false) return false
    if (cat === 'committee' && (!m.role || m.role === 'member' || m.is_active === false)) return false
    if (!qTrim) return true
    const hay = `${m.full_name || ''} ${m.phone || ''} ${m.member_code || ''} ${m.district || ''}`.toLowerCase()
    if (hay.includes(qTrim)) return true
    return Boolean(qDigits && String(m.phone || '').replace(/\D/g, '').includes(qDigits))
  })

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {[['মোট সদস্য', total, 'text-gray-800'], ['সক্রিয় অ্যাডমিন', admins, 'text-green-700'],
          ['কার্যনির্বাহী পরিষদ', exec, 'text-blue-700'], ['মাঠের স্বেচ্ছাসেবক', vol, 'text-amber-600']
        ].map(([l, n, c]: any) => (
          <div key={l} className="bg-white rounded-xl p-3 shadow-sm">
            <p className="text-xs text-gray-500">{l}:</p>
            <p className={'text-lg font-bold ' + c}>{bn(n)} জন</p>
          </div>
        ))}
      </div>

      <input
        type="search"
        className={input}
        placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..."
        value={q}
        onChange={e => setQ(e.target.value)}
      />

      {/* ক্যাটাগরি ফিল্টার: সবাই / সক্রিয় / নিষ্ক্রিয় / কমিটি সদস্য */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          ['all', `সবাই (${bn(total)})`],
          ['active', `সক্রিয় (${bn(activeCount)})`],
          ['inactive', `নিষ্ক্রিয় (${bn(inactiveCount)})`],
          ['committee', `কমিটি সদস্য (${bn(exec)})`],
        ] as ['all' | 'active' | 'inactive' | 'committee', string][]).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className={
              'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ' +
              (cat === k ? 'bg-green-700 text-white' : 'bg-white border text-gray-700')
            }
          >
            {label}
          </button>
        ))}
      </div>

      {visibleList.length === 0 && (
        <p className="text-center text-sm text-gray-500 py-4">এই ক্যাটাগরিতে কোনো সদস্য পাওয়া যায়নি</p>
      )}

      {cred && <CredCard cred={cred} onClose={() => setCred(null)} />}
      {msg && <p className="text-sm text-center text-red-600">{msg}</p>}

      {visibleList.map(m => (
        <div key={m.id} className="bg-white rounded-xl p-4 shadow-sm space-y-2">
          <div className="flex justify-between">
            <p className="font-bold">{m.full_name}</p>
            <span className={'text-xs ' + (m.is_active ? 'text-green-700' : 'text-red-600')}>
              {m.is_active ? 'সক্রিয়' : 'বন্ধ'}
            </span>
          </div>
          <p className="text-xs text-gray-500">{m.phone || '-'} · {m.email || '-'}</p>
          <p className="text-[11px] text-gray-400 flex items-center gap-1 flex-wrap">
            <Ic i={Hash} s={12} /> {m.member_code || '-'}
            {m.joined_at && <><span>·</span><Ic i={CalendarDays} s={12} /> যোগদান: {bnd(m.joined_at)}</>}
          </p>

          {m.is_owner ? (
            <p className="text-xs font-semibold text-amber-600 flex items-center gap-1">
              <Ic i={Crown} className="text-amber-500" />
              <span>প্রতিষ্ঠাতা অ্যাডমিন (সুরক্ষিত)</span>
            </p>
          ) : (
            <select className={input} value={m.role} onChange={e => setRole(m.id, e.target.value)}>
              {Object.entries(rolesMap()).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}

          {m.auth_user_id ? (
            <p className="text-xs text-green-700 flex items-center gap-1">
              <Ic i={Check} className="text-green-600" />
              <span>লগইন আছে</span>
            </p>
          ) : lg?.m.id === m.id ? (
            <div className="border-t pt-2 space-y-2">
              <input className={input} type="email" placeholder="ইমেইল" value={lg.email}
                onChange={e => setLg({ ...lg, email: e.target.value })} />
              <div className="flex gap-2">
                <input className={input} value={lg.pass} onChange={e => setLg({ ...lg, pass: e.target.value })} />
                <button className="border rounded-lg px-3 text-sm flex items-center justify-center" onClick={() => setLg({ ...lg, pass: genPass() })}>
                  <Ic i={RefreshCw} />
                </button>
              </div>
              <div className="flex gap-2">
                <button className={btn} disabled={busy} onClick={makeLogin}>
                  {busy ? 'অপেক্ষা করুন...' : 'লগইন তৈরি করুন'}
                </button>
                <button className="border rounded-lg px-4" onClick={() => setLg(null)}>বাতিল</button>
              </div>
            </div>
          ) : (
            <button className="text-sm underline text-green-700 flex items-center gap-1"
              onClick={() => { setMsg(''); setLg({ m, email: m.email || '', pass: genPass() }) }}>
              <Ic i={KeyRound} />
              <span>লগইন তৈরি করুন</span>
            </button>
          )}

          {!m.is_owner && (
            <button className="text-sm underline text-gray-600 block" onClick={() => toggle(m)}>
              {m.is_active ? 'সদস্যপদ বন্ধ করুন' : 'আবার চালু করুন'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

const FEATS: [string, string, string][] = [
  ['clock', 'লাইভ ঘড়ি ও ৩টি ক্যালেন্ডার', 'ইংরেজি, বাংলা ও ইসলামিক হিজরি ক্যালেন্ডার উইজেট'],
  ['notice_ticker', 'উপরের স্ক্রলিং নোটিশ টিকার', 'শিরোনামের নিচে চলমান জরুরি নোটিশ বার্তা'],
  ['home_actions', 'রক্ত ও সাহায্য আবেদন বাটন', 'হোম পেজের ছবির নিচে সরাসরি আবেদন কার্ডসমূহ'],
  ['home_blood', 'জরুরি রক্তের আবেদন বোর্ড', 'হোম পেজে চলমান রক্তের আবেদন ও ম্যানেজ স্ট্যাটাস'],
  ['home_summary', 'এক নজরে ফাউন্ডেশন ও AI সারসংক্ষেপ', 'মোট সদস্য, চলমান প্রকল্প ও AI অবস্থা কার্ড'],
  ['home_progress', 'তহবিল সংগ্রহ লক্ষ্যমাত্রা (Progress Bar)', 'বর্তমান সংগ্রহ বনাম লক্ষ্যমাত্রার প্রোগ্রেস বার'],
  ['home_donations', 'সাম্প্রতিক অনুদান তালিকা', 'সর্বশেষ ৫টি অনুদানের স্ক্রলযোগ্য তালিকা'],
  ['home_projects', 'চলমান প্রকল্পসমূহ', 'হোম পেজে চলমান প্রকল্পের অগ্রগতি কার্ড'],
  ['home_committee', 'কমিটি ও আমাদের মানুষ', 'হোম পেজে কার্যনির্বাহী কমিটি ও সদস্য পরিচিতি'],
  ['home_notices', 'হোম পেজের নোটিশ ও গ্যালারি', 'সর্বশেষ নোটিশ ও কার্যক্রমের স্মৃতি ছবি'],
  ['home_map', 'হোম পেজের ইন্টারেক্টিভ ত্রাণ ম্যাপ', 'সাম্প্রতিক ত্রাণ ক্যাম্প ও সেবামূলক কার্যক্রমের মানচিত্র'],
  ['home_activity', 'সাম্প্রতিক কার্যক্রম (Recent Activity)', 'হোম পেজে অনুদান, নতুন সদস্য ও আগামী ইভেন্টের সময়ভিত্তিক ফিড'],
  ['ai_assistant', 'ভাসমান মানবসেবা AI সহকারী', 'স্ক্রিনে ভাসমান স্মার্ট AI চ্যাট ও ভয়েস/ছবি সহকারী'],
  ['chat', 'লাইভ চ্যাট রুম ও ১-অন-১ মেসেজিং', 'সদস্যদের যৌথ কমিউনিটি চ্যাট ও ব্যক্তিগত বার্তা'],
  ['ledger', 'খাতভিত্তিক পৃথক আয়-ব্যয় খতিয়ান', 'বন্যা, শীতবস্ত্র, শিক্ষা ও চিকিৎসা খাতের আলাদা হিসাব'],
  ['meet', 'ভার্চুয়াল মিটিং হাব ও সোশ্যাল লিংক', 'জুম, গুগল মিট, হোয়াটসঅ্যাপ ও ফেসবুক যোগদানের বাটন'],
]

function Features({ supabase }: { supabase: any }) {
  const [f, setF] = useState<any>(null)
  const [members, setMembers] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const isRootAdmin = canMe('*')

  useEffect(() => {
    Promise.all([
      supabase.from('settings').select('features').eq('id', 1).single(),
      supabase.from('public_members').select('id, full_name, role, member_code, is_active').order('full_name'),
    ]).then(([st, pm]: any) => {
      setF(st?.data?.features || {})
      setMembers((pm?.data || []).filter((m: any) => m.is_active !== false && m.role !== 'admin'))
    })
  }, [])

  if (!f) return <p className="text-center text-sm">লোড হচ্ছে...</p>

  async function flip(k: string) {
    playSound('toggle')
    const next = { ...f, [k]: f[k] === false }
    setF(next)
    setFeatures(next)
    window.dispatchEvent(new CustomEvent('features-updated', { detail: next }))
    const { error } = await supabase.from('settings').update({ features: next }).eq('id', 1)
    setMsg(error ? 'ব্যর্থ: ' + error.message
      : 'সেভ হয়েছে (' + fmtDT(new Date().toISOString()) + ') — সাথে সাথে কার্যকর হয়েছে।')
  }

  const themeEditors: string[] = Array.isArray(f.theme_editors) ? f.theme_editors : []

  async function toggleThemeEditor(memberId: string) {
    if (!isRootAdmin) return
    playSound('toggle')
    const exists = themeEditors.includes(memberId)
    const nextEditors = exists ? themeEditors.filter(id => id !== memberId) : [...themeEditors, memberId]
    const next = { ...f, theme_editors: nextEditors }
    setF(next)
    setFeatures(next)
    window.dispatchEvent(new CustomEvent('features-updated', { detail: next }))
    const { error } = await supabase.from('settings').update({ features: next }).eq('id', 1)
    setMsg(
      error
        ? 'ব্যর্থ: ' + error.message
        : 'থিম পরিবর্তনের অনুমতি হালনাগাদ হয়েছে (' + fmtDT(new Date().toISOString()) + ')'
    )
  }

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-xl p-4 shadow-sm space-y-3">
        <h3 className="font-bold text-sm flex items-center gap-1.5">
          <Ic i={Settings2} />
          <span>অ্যাপের ফিচার ও মডিউল চালু/বন্ধ করুন</span>
        </h3>
        <p className="text-xs text-gray-500">
          যেকোনো মডিউল এখান থেকে চালু বা বন্ধ করলে হোম পেজ ও মেনুতে সাথে সাথে পরিবর্তন হবে।
        </p>
        {FEATS.map(([k, t, d]) => {
          const on = f[k] !== false
          return (
            <button key={k} onClick={() => flip(k)}
              className={'w-full text-left rounded-xl border p-3 flex items-center gap-3 ' +
                (on ? 'border-green-600' : 'border-gray-300 opacity-70')}>
              <div className="flex-1">
                <p className="text-sm font-semibold">{t}</p>
                <p className="text-xs text-gray-500">{d}</p>
              </div>
              <span className={'w-12 h-7 rounded-full p-0.5 flex shrink-0 ' + (on ? 'bg-green-600 justify-end' : 'bg-gray-300 justify-start')}>
                <span className="w-6 h-6 rounded-full bg-white" />
              </span>
            </button>
          )
        })}
        {msg && <p className="text-xs text-center text-green-700 font-semibold">{msg}</p>}
      </div>

      {isRootAdmin && (
        <div className="bg-white rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="font-bold text-sm">থিম ও ব্যাকগ্রাউন্ড পরিবর্তনের অনুমতি</h3>
          <p className="text-xs text-gray-500">
            থিম সেটিংস শুধুমাত্র অ্যাডমিন ও নিচে মনোনীত সদস্যরা পরিবর্তন করতে পারবেন। (পদবী থেকেও অনুমতি দেওয়া যায়)
          </p>
          {members.length === 0 ? (
            <p className="text-xs text-gray-400">কোনো সাধারণ সক্রিয় সদস্য পাওয়া যায়নি</p>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y border rounded-xl">
              {members.map(m => {
                const on = themeEditors.includes(m.id)
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleThemeEditor(m.id)}
                    className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{m.full_name}</p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {rolesMap()[m.role] || m.role}
                        {m.member_code ? ` · ${m.member_code}` : ''}
                      </p>
                    </div>
                    <span
                      className={
                        'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ' +
                        (on ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300 bg-white')
                      }
                    >
                      {on && <Ic i={Check} s={14} />}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const COLORS = ['#16a34a', '#087a43', '#2563eb', '#dc2626', '#9333ea', '#ea580c', '#0d9488', '#be185d', '#334155']

function SettingsForm({ supabase }: { supabase: any }) {
  const [f, setF] = useState<any>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('settings').select('*').eq('id', 1).single()
      .then(({ data }: any) => setF(data))
  }, [])

  if (!f) return <p className="text-center text-sm">লোড হচ্ছে...</p>

  const set = (k: string, v: string) => setF({ ...f, [k]: v })

  const fields: [string, string][] = [
    ['org_name', 'ফাউন্ডেশনের নাম'],
    ['slogan', 'স্লোগান'],
    ['hotline', 'হটলাইন নম্বর'],
    ['facebook_page', 'ফেসবুক পেজের লিংক'],
    ['facebook_group', 'ফেসবুক গ্রুপের লিংক'],
    ['whatsapp_url', 'হোয়াটসঅ্যাপ কমিউনিটির লিংক'],
    ['telegram_url', 'টেলিগ্রাম চ্যানেলের লিংক'],
    ['zoom_link', 'জুম মিটিং লিংক'],
    ['meet_link', 'গুগল মিট লিংক'],
  ]
  const keys = ['org_name', 'slogan', 'hotline', 'bank_details', 'theme_color', 'logo_url', 'cover_url',
    'theme_bg_url', 'facebook_page', 'facebook_group', 'whatsapp_url', 'telegram_url', 'zoom_link', 'meet_link']

  async function save() {
    setBusy(true)
    const upd: any = {}
    keys.forEach(k => (upd[k] = f[k] || null))
    upd.org_name = f.org_name || 'আমাদের ফাউন্ডেশন'
    upd.theme_color = f.theme_color || '#16a34a'

    const rawTarget = f.target_amount ?? f.target_goal
    const rawCollected = f.collected_amount ?? f.current_collection
    const targetVal = rawTarget !== '' && rawTarget != null ? Number(rawTarget) : 200000
    const collectedVal = rawCollected !== '' && rawCollected != null ? Number(rawCollected) : null

    const withGoal: any = {
      ...upd,
      goal_title: f.goal_title || 'তহবিল সংগ্রহের লক্ষ্যমাত্রা',
      target_amount: targetVal,
      collected_amount: collectedVal,
      target_goal: targetVal,
      current_collection: collectedVal,
    }

    let { error } = await supabase.from('settings').update(withGoal).eq('id', 1)
    let goalColumnMissing = false
    if (error && /column|schema cache/i.test(error.message || '')) {
      goalColumnMissing = true
      const retry = await supabase.from('settings').update(upd).eq('id', 1)
      error = retry.error
    }

    setBusy(false)
    if (error) setMsg('ব্যর্থ: ' + error.message)
    else if (goalColumnMissing) {
      setMsg('সাধারণ সেটিংস সেভ হয়েছে। লক্ষ্যমাত্রার কলাম সংরক্ষণের জন্য Supabase SQL Editor-এ settings মাইগ্রেশন SQL চালান।')
    } else {
      setMsg('সেভ হয়েছে (' + fmtDT(new Date().toISOString()) + '), পেজ রিফ্রেশ হচ্ছে...')
      setTimeout(() => window.location.reload(), 1200)
    }
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-bold">লোগো</p>
        {f.logo_url && <img src={f.logo_url} className="w-16 h-16 rounded-full object-cover" />}
        <PhotoPicker supabase={supabase} folder="logo" label="লোগো বাছাই করুন"
          onDone={u => set('logo_url', u)} />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-bold">কভার ফটো</p>
        {f.cover_url && <img src={f.cover_url} className="w-full h-28 rounded-lg object-cover" />}
        <PhotoPicker supabase={supabase} folder="cover" label="কভার ফটো বাছাই করুন"
          onDone={u => set('cover_url', u)} />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-bold">থিম ব্যাকগ্রাউন্ড ছবি</p>
        {f.theme_bg_url && <img src={f.theme_bg_url} className="w-full h-24 rounded-lg object-cover" />}
        <div className="flex gap-2 items-start">
          <PhotoPicker supabase={supabase} folder="theme" label="ছবি বাছাই করুন"
            onDone={u => set('theme_bg_url', u)} />
          {f.theme_bg_url && (
            <button className="border rounded-lg px-3 py-2 text-sm" onClick={() => set('theme_bg_url', '')}>
              ছবি সরান
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-bold">থিম রঙ</p>
        <div className="flex flex-wrap gap-2 items-center">
          {COLORS.map(c => (
            <button key={c} onClick={() => set('theme_color', c)}
              className="w-9 h-9 rounded-full border-2"
              style={{ background: c, borderColor: f.theme_color === c ? '#000' : 'transparent' }} />
          ))}
          <input type="color" value={f.theme_color || '#16a34a'}
            onChange={e => set('theme_color', e.target.value)} className="w-9 h-9" />
        </div>
      </div>

      <div className="border-t pt-3 space-y-2">
        <p className="text-sm font-bold">হোম ট্যাব সংগ্রহ ও লক্ষ্যমাত্রা (Progress Bar)</p>
        <div>
          <label className="text-xs text-gray-500">লক্ষ্যমাত্রার শিরোনাম</label>
          <input
            className={input}
            placeholder="তহবিল সংগ্রহের লক্ষ্যমাত্রা"
            value={f.goal_title || ''}
            onChange={e => set('goal_title', e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-gray-500">লক্ষ্যমাত্রা (৳ target_amount)</label>
            <input
              type="number"
              className={input}
              placeholder="200000"
              value={f.target_amount ?? f.target_goal ?? ''}
              onChange={e => setF({ ...f, target_amount: e.target.value, target_goal: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">সংগৃহীত অর্থ (৳ — ফাঁকা = অটো)</label>
            <input
              type="number"
              className={input}
              placeholder="মোট অনুদান থেকে অটো"
              value={f.collected_amount ?? f.current_collection ?? ''}
              onChange={e => setF({ ...f, collected_amount: e.target.value, current_collection: e.target.value })}
            />
          </div>
        </div>
      </div>

      {fields.map(([k, label]) => (
        <div key={k}>
          <label className="text-xs text-gray-500">{label}</label>
          <input className={input} value={f[k] || ''} onChange={e => set(k, e.target.value)} />
        </div>
      ))}

      <div>
        <label className="text-xs text-gray-500">ব্যাংক / বিকাশ / নগদের বিবরণ</label>
        <textarea className={input} rows={3} value={f.bank_details || ''}
          onChange={e => set('bank_details', e.target.value)} />
      </div>

      <button className={btn + ' w-full'} disabled={busy} onClick={save}>
        {busy ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
      </button>
      {msg && <p className="text-sm text-center">{msg}</p>}
    </div>
  )
}
