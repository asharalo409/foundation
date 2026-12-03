import { useState } from 'react'
import { AlarmClock, ArrowLeft, Bell, BellRing, Building2, ChevronRight, DatabaseBackup, Globe, Heart, HeartHandshake, Lock, Moon, Music, Package, Palette, Phone, ShieldCheck, SlidersHorizontal, Sun, User, WifiOff } from 'lucide-react'
import { BackupPanel, AutoBackup } from './r5/backup'
import { seasonMode, setSeasonMode } from './seasonal'
import type { SeasonMode } from './seasonal'
import { hapticsOn, setHaptics } from './r5/haptics'
import { NOTIFY_CATS, effectiveNotify, setNotifyPref, getMandatory, syncNotifications } from './notifyPrefs'
import type { NotifyCat } from './notifyPrefs'
import Ringtones from './Ringtones'
import PackManager from './PackManager'
import { FAV_CATALOG, setPins } from './favs'
import { usePins } from './Favs'
import { BGS, FONTS, PALETTES } from './theme'
import { DISTRICTS } from './districts'
import { districtLoc, getLoc, setLoc, getAsr, setAsr } from './prayer'
import { getCfg, saveCfg, startAlarms, stopAlarms } from './alarm'
import type { Cfg } from './alarm'
import { notifyStatus, schedulePrayerNotifications } from './notify'
import { USER_FEATURE_ITEMS } from './features'
import { cacheEnabled, setCacheEnabled, clearAppCache, cacheSizeLabel } from './cache'
import AppFeatureControl from './AppFeatureControl'
import AppLockSettings from './AppLockSettings'
import { Ic } from './UI'
import { playSound } from './sound'
import { useSubBack } from './subnav'

/* সেটিংস — একটাই পেজ, দুই ভাগ:
   (১) সাধারণ সেটিংস: সব ব্যবহারকারীর জন্য (এই ডিভাইসে সংরক্ষিত)।
   (২) অ্যাডমিন সেটিংস: শুধু অ্যাডমিন/ক্ষমতাপ্রাপ্তদের জন্য (Supabase settings-এ সংরক্ষিত)।
   তালিকা থেকে একটায় ঢুকলে শুধু সেটাই খুলবে (ড্রিল-ডাউন)। */

const VIOLET = '#6349EB'
const inp = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500'
const lbl = 'block text-xs font-bold text-gray-500 mb-1'
const card = 'bg-white rounded-2xl border border-slate-200/70 p-4 space-y-3 shadow-sm'

export function Switch({ on, onClick, label, disabled }: { on: boolean; onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      onClick={() => { if (!disabled) { playSound('toggle'); onClick() } }}
      className="switch-3d w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors disabled:opacity-50"
      style={{ background: on ? '#16a34a' : '#cbd5e1', justifyContent: on ? 'flex-end' : 'flex-start' }}>
      <span className="w-5 h-5 rounded-full bg-white shadow" />
    </button>
  )
}

function Row({ icon, title, sub, onClick }: any) {
  return (
    <button type="button" onClick={() => { playSound('tap'); onClick() }}
      className="w-full bg-white rounded-2xl border border-slate-200/70 p-3.5 flex items-center gap-3 text-left shadow-sm">
      <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: VIOLET + '14', color: VIOLET }}>
        <Ic i={icon} s={17} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-sm">{title}</span>
        {sub && <span className="block text-[11px] text-gray-500 truncate">{sub}</span>}
      </span>
      <ChevronRight size={18} className="text-gray-400 shrink-0" />
    </button>
  )
}

export default function SettingsPage({ ctx }: any) {
  const { supabase, settings, member, user, isAdmin, canAdmin, go, dark, setDark, lang, toggleLang, ui, setUi, eff, canEditTheme, openTheme, reloadSettings } = ctx
  const [sec, setSec] = useState<string | null>(null)
  useSubBack(sec !== null, () => setSec(null))

  const [loc, setLocState] = useState(getLoc())
  const [asr, setAsrState] = useState(getAsr())
  const [cfg, setCfg] = useState<Cfg>(getCfg())
  const [cacheOn, setCacheOn] = useState(cacheEnabled())
  const [cacheN, setCacheN] = useState(cacheSizeLabel())
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const [seasonM, setSeasonM] = useState<SeasonMode>(seasonMode())
  const [hap, setHap] = useState(hapticsOn())
  const [bgSet, setBgSet] = useState(() => { try { return !!localStorage.getItem('bgphoto-v1') } catch { return false } })

  function onBgPhoto(e: any) {
    const f = e.target.files?.[0]
    if (!f) return
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1080 / (img.width || 1080))
      const cv = document.createElement('canvas')
      cv.width = Math.max(1, Math.round(img.width * scale))
      cv.height = Math.max(1, Math.round(img.height * scale))
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
      try {
        localStorage.setItem('bgphoto-v1', cv.toDataURL('image/jpeg', 0.72))
        setBgSet(true)
        setMsg('ব্যাকগ্রাউন্ড ছবি সেভ হয়েছে — হোমে গেলে বা অ্যাপ রিলোড করলে দেখা যাবে।')
      } catch { setMsg('ছবিটি সংরক্ষণ করা যায়নি (জায়গা কম) — ছোট ছবি চেষ্টা করুন।') }
      URL.revokeObjectURL(img.src)
    }
    img.src = URL.createObjectURL(f)
  }

  const setUiKey = (k: string, v: string) => { playSound('tap'); setUi({ ...ui, [k]: v }) }
  const pickMint = () => { setUiKey('palette', 'mint'); setDark(false) }
  const pickDark = () => { setUiKey('palette', 'green'); setDark(true) }

  function updCfg(next: Cfg) {
    setCfg(next)
    saveCfg(next)
    if (next.on) startAlarms(); else stopAlarms()
    schedulePrayerNotifications()
  }

  async function saveSettings(patch: any, okMsg: string) {
    setBusy(true); setMsg('')
    const { error } = await supabase.from('settings').update(patch).eq('id', 1)
    setBusy(false)
    if (error) { setMsg('সেভ ব্যর্থ: ' + error.message); return }
    setMsg(okMsg)
    reloadSettings?.()
  }

  const pins = usePins()
  const effNotify = effectiveNotify(settings)
  const mandatory = getMandatory(settings)

  async function saveMandatory(cat: NotifyCat, on: boolean) {
    const cur = settings?.features && typeof settings.features === 'object' ? settings.features : {}
    const next = { ...cur, notify_mandatory: { ...getMandatory(settings), [cat]: on } }
    window.dispatchEvent(new CustomEvent('features-updated', { detail: next }))
    const { error } = await supabase.from('settings').update({ features: next }).eq('id', 1)
    setMsg(error ? 'সেভ ব্যর্থ: ' + error.message : 'মৌলিক বিজ্ঞপ্তির সেটিং সেভ হয়েছে।')
    if (!error) reloadSettings?.()
  }

  const [, setTick] = useState(0)
  function toggleNotifyCat(cat: NotifyCat, on: boolean) {
    if (cat === 'prayer') { updCfg({ ...cfg, on }); setTick(t => t + 1); return }
    setNotifyPref(cat, on)
    syncNotifications(settings)
    setTick(t => t + 1)
  }

  async function toggleGlobalFeature(k: string, on: boolean) {
    const cur = settings?.features && typeof settings.features === 'object' ? settings.features : {}
    const next = { ...cur, [k]: on }
    window.dispatchEvent(new CustomEvent('features-updated', { detail: next }))
    const { error } = await supabase.from('settings').update({ features: next }).eq('id', 1)
    setMsg(error ? 'সেভ ব্যর্থ: ' + error.message : 'ফিচার সেটিং সেভ হয়েছে।')
    if (!error) reloadSettings?.()
  }

  const generalRows: any[] = [
    ['profile', User, 'প্রোফাইল', member ? (member.full_name || '') + (member.member_code ? ' · ' + member.member_code : '') : user ? 'লগইন করা আছে' : 'লগইন করুন'],
    ['theme', Palette, 'চেহারা ও থিম', 'রঙ, ব্যাকগ্রাউন্ড, ফন্ট, কার্ডের ধরন'],
    ['prayer', AlarmClock, 'নামাজ ও অ্যালার্ম', 'শহর, ওয়াক্তের অ্যালার্ম, আজানের শব্দ'],
    ['features', SlidersHorizontal, 'ফিচার পছন্দ', 'কোন অংশ দেখতে চান বাছুন'],
    ['notify', BellRing, 'বিজ্ঞপ্তি', 'আয়াত-হাদিস, নামাজ, সংবাদ, নোটিশ'],
    ['ringtones', Music, 'অ্যালার্মের সাউন্ড', 'আজান ও রিংটোন — শুনুন, নামান, সেট করুন'],
    ['customize', Heart, 'পছন্দ সাজান', 'হোমপেজে পিন ও টাইলের ক্রম'],
    ['packs', Package, 'আমার টুল প্যাক', 'নিজের নামে টুলের প্যাক বানান ও সাজান'],
    ['lang', Globe, 'ভাষা / Language', lang === 'bn' ? 'বাংলা' : 'English'],
    ['lock', Lock, 'অ্যাপ লক', 'পিন দিয়ে অ্যাপ সুরক্ষা'],
    ['offline', WifiOff, 'অফলাইন তথ্য', 'নেট না থাকলে আগের তথ্য দেখানো'],
    ['backup', DatabaseBackup, 'ব্যাকআপ ও স্ন্যাপশট', 'তথ্য ডাউনলোড, ফেরত ও সাপ্তাহিক অটো স্ন্যাপশট'],
  ]
  const adminRows: any[] = [
    ['a-theme', ShieldCheck, 'সাইট ডিফল্ট থিম', 'সবার জন্য ডিফল্ট চেহারা'],
    ['a-features', SlidersHorizontal, 'ফিচার চালু/বন্ধ (সবার জন্য)', 'কোন ফিচার সবাই দেখবে'],
    ['a-org', Building2, 'ফাউন্ডেশনের তথ্য', 'নাম, স্লোগান'],
    ['a-contact', Phone, 'যোগাযোগ', 'হটলাইন, ফেসবুক, হোয়াটসঅ্যাপ'],
    ['a-donate', HeartHandshake, 'দানের তথ্য', 'ব্যাংক/মোবাইল ব্যাংকিং বিবরণ'],
    ['a-notify', BellRing, 'মৌলিক বিজ্ঞপ্তি নির্ধারণ', 'কোন বিজ্ঞপ্তি সবার জন্য আবশ্যিক'],
    ['a-packs', Package, 'সবার জন্য প্যাক', 'সব ব্যবহারকারীর জন্য টুল প্যাক'],
  ]

  const TITLES: Record<string, string> = Object.fromEntries([...generalRows, ...adminRows].map(r => [r[0], r[2]]))

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {sec === null ? (
        <>
          <div className="space-y-1.5 px-1">
            <h1 className="text-[24px] font-extrabold tracking-tight text-slate-900">সেটিংস</h1>
            <p className="text-sm text-gray-500">সবকিছু এখান থেকে বদলাতে পারবেন। একটায় চাপ দিলে শুধু সেটাই খুলবে।</p>
          </div>
          <p className="text-xs font-extrabold text-gray-400 px-1 tracking-wide">সাধারণ সেটিংস</p>
          <div className="space-y-2">
            {generalRows.map(r => <Row key={r[0]} icon={r[1]} title={r[2]} sub={r[3]} onClick={() => setSec(r[0])} />)}
          </div>
          {canAdmin && (
            <>
              <p className="text-xs font-extrabold text-gray-400 px-1 pt-2 tracking-wide">অ্যাডমিন সেটিংস</p>
              <div className="space-y-2">
                {adminRows.map(r => <Row key={r[0]} icon={r[1]} title={r[2]} sub={r[3]} onClick={() => setSec(r[0])} />)}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => { playSound('tap'); setSec(null) }}
              className="mint-card prem-lift flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-bold text-slate-800 shrink-0">
              <Ic i={ArrowLeft} s={17} /> সব সেটিংস
            </button>
            <h2 className="text-lg font-extrabold text-slate-900">{TITLES[sec]}</h2>
          </div>
          {msg && <p className="text-sm font-bold text-center rounded-xl px-3 py-2" style={{ background: '#6349EB10', color: VIOLET }}>{msg}</p>}

          {sec === 'profile' && (
            <div className={card}>
              {member ? (
                <>
                  <div className="flex items-center gap-3">
                    {member.photo_url ? <img src={member.photo_url} className="w-14 h-14 rounded-2xl object-cover" /> :
                      <span className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-extrabold" style={{ background: VIOLET }}>{(member.full_name || '?').slice(0, 1)}</span>}
                    <div>
                      <p className="font-extrabold">{member.full_name}</p>
                      <p className="text-xs text-gray-500">{member.member_code || ''} · {member.phone || ''}</p>
                    </div>
                  </div>
                  <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }} onClick={() => go('me')}>
                    প্রোফাইল সম্পাদনা ও পাসওয়ার্ড
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-600">{user ? 'আপনি লগইন করেছেন, তবে সদস্য প্রোফাইল পাওয়া যায়নি।' : 'প্রোফাইল দেখতে লগইন করুন।'}</p>
                  <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }} onClick={() => go(user ? 'me' : 'login')}>
                    {user ? 'আমার পেজে যান' : 'লগইন করুন'}
                  </button>
                </>
              )}
            </div>
          )}

          {sec === 'theme' && (
            <div className="space-y-3">
              <div className={card}>
                <p className="font-bold text-sm">চেহারা</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={pickMint} className={'border rounded-xl py-2.5 font-bold text-sm flex items-center justify-center gap-1.5 ' + (!dark ? 'ring-2' : '')}
                    style={!dark ? { ['--tw-ring-color' as any]: VIOLET } : undefined}><Ic i={Sun} s={15} /> মিন্ট হালকা</button>
                  <button type="button" onClick={pickDark} className={'border rounded-xl py-2.5 font-bold text-sm flex items-center justify-center gap-1.5 ' + (dark ? 'ring-2' : '')}
                    style={dark ? { ['--tw-ring-color' as any]: VIOLET } : undefined}><Ic i={Moon} s={15} /> ডার্ক</button>
                </div>
                <p className="text-[11px] text-gray-400">এই পছন্দ শুধু আপনার এই ফোনে থাকবে।</p>
              </div>
              <div className={card}>
                <p className="font-bold text-sm">রঙ</p>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(PALETTES).map(([k, p]) => {
                    const c = p.main || '#AF50FF'
                    return (
                      <button key={k} type="button" onClick={() => setUiKey('palette', k)} className="flex flex-col items-center gap-1 min-w-[52px]">
                        <span className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center text-white"
                          style={{ background: c, boxShadow: eff.palette === k ? `0 0 0 3px ${c}` : '0 0 0 1px #cbd5e1' }}>
                          {eff.palette === k ? '✓' : ''}
                        </span>
                        <span className="text-[10px]">{p.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className={card}>
                <p className="font-bold text-sm">ব্যাকগ্রাউন্ড</p>
                <div className="grid grid-cols-2 gap-2">
                  {BGS.map(([k, , name, desc]) => (
                    <button key={k} type="button" onClick={() => setUiKey('bg', k)}
                      className={'border rounded-xl p-2.5 text-left ' + (eff.bg === k ? 'ring-2' : '')}
                      style={eff.bg === k ? { ['--tw-ring-color' as any]: VIOLET } : undefined}>
                      <b className="text-sm block">{name} {eff.bg === k ? '✓' : ''}</b>
                      <span className="text-[10px] text-gray-500 leading-snug">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className={card}>
                <p className="font-bold text-sm">ফন্ট</p>
                {Object.entries(FONTS).map(([k, f]) => (
                  <button key={k} type="button" onClick={() => setUiKey('font', k)}
                    className={'w-full border rounded-xl p-3 text-left ' + (eff.font === k ? 'ring-2' : '')}
                    style={eff.font === k ? { ['--tw-ring-color' as any]: VIOLET } : undefined}>
                    <span className="text-[11px] text-gray-500 block">{f.label} {eff.font === k ? '✓' : ''}</span>
                    <span className="text-base font-bold" style={{ fontFamily: `${f.head}, sans-serif` }}>মানবসেবা ফাউন্ডেশন</span>
                  </button>
                ))}
              </div>
              <div className={card}>
                <p className="font-bold text-sm">কার্ডের ধরন</p>
                <div className="flex gap-2">
                  {([['flat', 'সাধারণ'], ['glass', 'কাচ (স্বচ্ছ)']] as const).map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setUiKey('glass', k)}
                      className={'flex-1 border rounded-xl py-2.5 text-sm font-bold ' + (eff.glass === k ? 'ring-2' : '')}
                      style={eff.glass === k ? { ['--tw-ring-color' as any]: VIOLET } : undefined}>{l} {eff.glass === k ? '✓' : ''}</button>
                  ))}
                </div>
                {canEditTheme && openTheme && (
                  <button type="button" className="w-full border rounded-xl py-2.5 text-sm font-bold" onClick={() => { playSound('tap'); openTheme() }}>
                    থিম স্টুডিওতে বিস্তারিত ও সবার জন্য প্রয়োগ →
                  </button>
                )}
              </div>
              <div className={card}>
                <p className="font-bold text-sm">🌙 সিজনাল থিম (রমজান/ঈদ)</p>
                <p className="text-xs text-gray-500">অটো থাকলে হিজরি তারিখ দেখে রমজান ও ঈদের দিনে অ্যাপ নিজে থেকে উৎসবের সাজ নেবে, শেষ হলে আগের মতো হয়ে যাবে।</p>
                <select className={inp} value={seasonM} onChange={e => { const v = e.target.value as SeasonMode; setSeasonM(v); setSeasonMode(v); playSound('tap') }}>
                  <option value="auto">অটো (হিজরি তারিখ অনুযায়ী)</option>
                  <option value="off">বন্ধ</option>
                  <option value="ramadan">রমজান সাজ (এখনই দেখুন)</option>
                  <option value="eidfitr">ঈদুল ফিতরের সাজ (এখনই দেখুন)</option>
                  <option value="eidadha">ঈদুল আজহার সাজ (এখনই দেখুন)</option>
                </select>
              </div>
              <div className={card}>
                <p className="font-bold text-sm">পেজ বদলের স্টাইল</p>
                <div className="flex gap-2">
                  {([['slide', 'স্লাইড'], ['flip', 'পাতা উল্টানো (3D)']] as const).map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setUiKey('pagefx', k)}
                      className={'flex-1 border rounded-xl py-2.5 text-sm font-bold ' + ((ui?.pagefx || 'slide') === k ? 'ring-2' : '')}
                      style={(ui?.pagefx || 'slide') === k ? { ['--tw-ring-color' as any]: VIOLET } : undefined}>{l} {(ui?.pagefx || 'slide') === k ? '✓' : ''}</button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-bold">বাটনে হালকা কম্পন (হ্যাপটিক)</span>
                  <Switch on={hap} label="হ্যাপটিক কম্পন" onClick={() => { const v = !hap; setHap(v); setHaptics(v) }} />
                </div>
                <p className="text-[11px] text-gray-400">কম্পনে কোনো শব্দ হয় না — শুধু হালকা ছোঁয়ার অনুভূতি।</p>
              </div>
              <div className={card}>
                <p className="font-bold text-sm">নিজের ছবি ব্যাকগ্রাউন্ডে</p>
                <p className="text-xs text-gray-500">পছন্দের ছবি অ্যাপের পেছনে হালকা করে বসবে (শুধু এই ফোনে থাকবে)। লেখা পড়ার সুবিধার জন্য ওপরে হালকা আস্তর থাকে।</p>
                <label className="block w-full border rounded-xl py-2.5 text-sm font-bold text-center cursor-pointer">
                  {bgSet ? 'ছবি বদলান' : 'ছবি বাছুন'}
                  <input type="file" accept="image/*" className="hidden" onChange={onBgPhoto} />
                </label>
                {bgSet && (
                  <button type="button" className="w-full border border-red-200 text-red-600 rounded-xl py-2.5 text-sm font-bold"
                    onClick={() => { try { localStorage.removeItem('bgphoto-v1') } catch {}; setBgSet(false); setMsg('ব্যাকগ্রাউন্ড ছবি সরানো হয়েছে — হোমে গেলে দেখা যাবে।') }}>ছবি সরিয়ে ফেলুন</button>
                )}
              </div>
            </div>
          )}

          {sec === 'prayer' && (
            <div className="space-y-3">
              <div className={card}>
                <p className="font-bold text-sm">নামাজের স্থান</p>
                <div>
                  <label className={lbl}>জেলা</label>
                  <select className={inp} value={DISTRICTS.some(d => d[1] === loc.name) ? loc.name : ''}
                    onChange={e => { if (e.target.value) { const l = districtLoc(e.target.value); setLoc(l); setLocState(l) } }}>
                    {!DISTRICTS.some(d => d[1] === loc.name) && <option value="">{loc.name}</option>}
                    {DISTRICTS.map(d => <option key={d[1]} value={d[1]}>{d[1]}</option>)}
                  </select>
                </div>
                <div>
                  <label className={lbl}>আসরের হিসাব</label>
                  <select className={inp} value={asr} onChange={e => { const v = Number(e.target.value); setAsr(v); setAsrState(v) }}>
                    <option value={2}>হানাফি (ছায়া ২ গুণ)</option>
                    <option value={1}>শাফেয়ী/মালিকী (ছায়া ১ গুণ)</option>
                  </select>
                </div>
              </div>
              <div className={card}>
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm flex items-center gap-2"><Ic i={Bell} s={16} /> নামাজের অ্যালার্ম</p>
                  <Switch on={cfg.on} label="অ্যালার্ম" onClick={() => updCfg({ ...cfg, on: !cfg.on })} />
                </div>
                {cfg.on && (
                  <>
                    {([['fajr', 'ফজর'], ['dhuhr', 'যোহর'], ['asr', 'আসর'], ['maghrib', 'মাগরিব'], ['isha', 'এশা'], ['sehri', 'সাহরি (ফজরের আগে)'], ['iftar', 'ইফতার']] as const).map(([k, l]) => (
                      <div key={k} className="flex items-center justify-between border-t pt-2.5">
                        <span className="text-sm font-semibold">{l}</span>
                        <Switch on={!!cfg.items[k]} label={l} onClick={() => updCfg({ ...cfg, items: { ...cfg.items, [k]: !cfg.items[k] } })} />
                      </div>
                    ))}
                    <div>
                      <label className={lbl}>শব্দ</label>
                      <select className={inp} value={cfg.sound} onChange={e => updCfg({ ...cfg, sound: e.target.value as Cfg['sound'] })}>
                        <option value="adhan">আজান</option>
                        <option value="beep">বিপ শব্দ</option>
                        <option value="notify">শুধু নোটিফিকেশন</option>
                        <option value="silent">নীরব (ভাইব্রেশন)</option>
                      </select>
                    </div>
                  </>
                )}
                <p className="text-[11px] leading-relaxed text-gray-400">
                  {notifyStatus() === 'capacitor'
                    ? 'ইনস্টল করা অ্যাপে: অ্যালার্মগুলো ফোনের লোকাল নোটিফিকেশন হিসেবে শিডিউল করা হয়েছে — অ্যাপ বন্ধ থাকলেও বাজবে।'
                    : 'ব্রাউজারে: অ্যাপ খোলা থাকলে অ্যালার্ম বাজবে। অ্যাপ বন্ধ থাকলেও বাজাতে ইনস্টল করা APK সংস্করণে লোকাল নোটিফিকেশন শিডিউল হয় (প্লাগইন থাকলে)।'}
                </p>
              </div>
            </div>
          )}

          {sec === 'notify' && (
            <div className={card}>
              {NOTIFY_CATS.map(c => {
                const st = effNotify[c.key]
                return (
                  <div key={c.key} className="border-t first:border-t-0 pt-3 first:pt-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{c.label}</span>
                        <span className="block text-[11px] text-gray-500">{c.desc}</span>
                      </span>
                      <Switch on={st.on} disabled={st.locked} label={c.label} onClick={() => toggleNotifyCat(c.key, !st.on)} />
                    </div>
                    {st.locked && (
                      <p className="text-[11px] font-bold text-amber-700 mt-1.5 flex items-center gap-1">
                        <Ic i={Lock} s={12} /> অ্যাডমিন নির্ধারিত — এই বিজ্ঞপ্তি সবার জন্য আবশ্যিক, বন্ধ করা যাবে না।
                      </p>
                    )}
                  </div>
                )
              })}
              <p className="text-[11px] text-gray-400 leading-relaxed">
                নামাজের বিজ্ঞপ্তি ইনস্টল করা অ্যাপে ফোনের লোকাল নোটিফিকেশন হিসেবে শিডিউল হয় — অ্যাপ বন্ধ থাকলেও আসে।
                ব্রাউজারে অ্যাপ খোলা থাকলে বা খুললেই নতুন বিজ্ঞপ্তি দেখা যায়।
              </p>
            </div>
          )}

          {sec === 'ringtones' && <Ringtones />}

          {sec === 'packs' && <PackManager ctx={ctx} mode="personal" />}

          {sec === 'customize' && (
            <div className={card}>
              <p className="font-bold text-sm">হোমপেজে পিন করুন</p>
              <p className="text-xs text-gray-500">পছন্দের টুল/সেবায় টিক দিলে হোমপেজের "আমার পছন্দ"-তে আসবে। টুলের ভেতর থেকেও "হোমপেজে যোগ করুন" বাটনে পিন করা যায়। টাইলের ক্রম বদলাতে টুলস ও ইসলামিক কর্নারে "সাজান" বাটন ব্যবহার করুন।</p>
              <div className="max-h-80 overflow-y-auto divide-y border rounded-xl">
                {FAV_CATALOG.map(f => {
                  const on = pins.includes(f.id)
                  return (
                    <button key={f.id} type="button" onClick={() => setPins(on ? pins.filter(x => x !== f.id) : [...pins, f.id])}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-gray-50 min-h-[44px]">
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold truncate">{f.label}</span>
                        <span className="block text-[10px] text-gray-400">{f.kind === 'tool' ? 'টুলস' : 'ইসলামিক কর্নার'}</span>
                      </span>
                      <span className={'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ' + (on ? 'text-white' : 'border-gray-300')}
                        style={on ? { background: VIOLET, borderColor: VIOLET } : undefined}>{on ? '✓' : ''}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {sec === 'features' && <AppFeatureControl />}
          {sec === 'lang' && (
            <div className={card}>
              <p className="text-sm text-gray-600">ইন্টারফেসের ভাষা বদলান:</p>
              <button type="button" className="w-full text-white rounded-xl py-3 font-bold" style={{ background: VIOLET }} onClick={() => { toggleLang(); setSec(null) }}>
                {lang === 'bn' ? 'Switch to English' : 'বাংলায় বদলান'}
              </button>
            </div>
          )}
          {sec === 'lock' && <AppLockSettings userLabel={member?.full_name || user?.email || 'ব্যবহারকারী'} />}
          {sec === 'offline' && (
            <div className={card}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">অফলাইনে আগের তথ্য দেখান</span>
                <Switch on={cacheOn} label="অফলাইন ক্যাশ" onClick={() => { const v = !cacheOn; setCacheOn(v); setCacheEnabled(v) }} />
              </div>
              <p className="text-sm text-gray-600">চালু থাকলে নেট চলে গেলেও সদস্য তালিকা, আয়-ব্যয়ের সারাংশ ও নোটিশের শেষ তথ্য দেখা যাবে — সাথে "অফলাইন — আগের তথ্য" ব্যানার আসবে। নামাজের সময় সবসময় ফোনেই হিসাব হয়, নেট লাগে না।</p>
              <p className="text-xs text-gray-400">সংরক্ষিত ক্যাশ সেট: {cacheN}টি</p>
              <button type="button" className="w-full border border-red-200 text-red-600 rounded-xl py-2.5 text-sm font-bold"
                onClick={() => { clearAppCache(); setCacheN(cacheSizeLabel()); setMsg('ক্যাশ মোছা হয়েছে।') }}>ক্যাশ মুছুন</button>
            </div>
          )}

          {sec === 'backup' && (
            <div className="space-y-3">
              <BackupPanel />
              <AutoBackup />
            </div>
          )}

          {sec === 'a-theme' && (
            <div className={card}>
              <p className="text-sm text-gray-600">সবার জন্য ডিফল্ট থিম (ব্যাকগ্রাউন্ড, ফন্ট, রঙ, কার্ড) থিম স্টুডিও থেকে সেভ করা হয়। আপনার নিজের বাছাই আগে প্রিভিউ দেখুন, তারপর "সবার জন্য ডিফল্ট করুন" চাপুন।</p>
              {canEditTheme && openTheme ? (
                <button type="button" className="w-full text-white rounded-xl py-2.5 font-bold" style={{ background: VIOLET }} onClick={() => { playSound('tap'); openTheme() }}>থিম স্টুডিও খুলুন</button>
              ) : <p className="text-sm font-bold text-amber-700">আপনার থিম সম্পাদনার অনুমতি নেই।</p>}
            </div>
          )}
          {sec === 'a-features' && (
            <div className={card}>
              {[...USER_FEATURE_ITEMS, { key: 'chat', label: 'লাইভ চ্যাট', desc: 'কমিউনিটি চ্যাট রুম' }, { key: 'ledger', label: 'খাত খতিয়ান', desc: 'তহবিলভিত্তিক খতিয়ান' }].map(f => {
                const on = settings?.features?.[f.key] !== false
                return (
                  <div key={f.key} className="flex items-center justify-between gap-3 border-t first:border-t-0 pt-2.5 first:pt-0">
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{f.label}</span>
                      <span className="block text-[11px] text-gray-500">{f.desc}</span>
                    </span>
                    <Switch on={on} label={f.label} onClick={() => toggleGlobalFeature(f.key, !on)} />
                  </div>
                )
              })}
              <p className="text-[11px] text-gray-400">এটি সবার জন্য প্রযোজ্য (Supabase settings-এ সেভ হয়)।</p>
            </div>
          )}
          {sec === 'a-org' && (
            <AdminFields settings={settings} busy={busy}
              fields={[['org_name', 'ফাউন্ডেশনের নাম'], ['slogan', 'স্লোগান']]}
              onSave={(v: any) => saveSettings(v, 'ফাউন্ডেশনের তথ্য সেভ হয়েছে।')} />
          )}
          {sec === 'a-contact' && (
            <AdminFields settings={settings} busy={busy}
              fields={[['hotline', 'হটলাইন নম্বর'], ['facebook_page', 'ফেসবুক পেজের লিংক'], ['facebook_group', 'ফেসবুক গ্রুপের লিংক'], ['whatsapp_url', 'হোয়াটসঅ্যাপ লিংক']]}
              onSave={(v: any) => saveSettings(v, 'যোগাযোগের তথ্য সেভ হয়েছে।')} />
          )}
          {sec === 'a-donate' && (
            <AdminFields settings={settings} busy={busy} textarea="bank_details"
              fields={[['bank_details', 'ব্যাংক / মোবাইল ব্যাংকিং বিবরণ']]}
              onSave={(v: any) => saveSettings(v, 'দানের তথ্য সেভ হয়েছে।')} />
          )}
          {sec === 'a-notify' && (
            <div className={card}>
              <p className="text-sm text-gray-600">যে ধরনগুলো "আবশ্যিক" করবেন, সেগুলো সব ব্যবহারকারীর জন্য চালু থাকবে এবং তারা বন্ধ করতে পারবে না (টগলে "অ্যাডমিন নির্ধারিত" লক দেখাবে)।</p>
              {NOTIFY_CATS.map(c => {
                const on = !!mandatory[c.key]
                return (
                  <div key={c.key} className="flex items-center justify-between gap-3 border-t pt-2.5">
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{c.label}</span>
                      <span className="block text-[11px] text-gray-500">{c.desc}</span>
                    </span>
                    <Switch on={on} label={c.label} onClick={() => saveMandatory(c.key, !on)} />
                  </div>
                )
              })}
              <p className="text-[11px] text-gray-400">সেটিংটি Supabase settings-এ সবার জন্য সেভ হয়।</p>
            </div>
          )}
          {sec === 'a-packs' && <PackManager ctx={ctx} mode="global" />}
        </>
      )}
    </div>
  )
}

function AdminFields({ settings, fields, onSave, busy, textarea }: any) {
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(([k]: any) => [k, settings?.[k] || ''])))
  return (
    <div className={card}>
      {fields.map(([k, l]: any) => (
        <div key={k}>
          <label className={lbl}>{l}</label>
          {textarea === k ? (
            <textarea className={inp} rows={4} value={vals[k]} onChange={e => setVals({ ...vals, [k]: e.target.value })} />
          ) : (
            <input className={inp} value={vals[k]} onChange={e => setVals({ ...vals, [k]: e.target.value })} />
          )}
        </div>
      ))}
      <button type="button" disabled={busy} className="w-full text-white rounded-xl py-2.5 font-bold disabled:opacity-50" style={{ background: VIOLET }}
        onClick={() => onSave(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v || null])))}>
        {busy ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
      </button>
    </div>
  )
}
