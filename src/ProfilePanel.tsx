import { useState } from 'react'
import { Lock, ShieldCheck, Sun, Moon } from 'lucide-react'
import { ROLES } from './Dashboard'
import { Ico } from './Icons'
import AppFeatureControl from './AppFeatureControl'
import { getAppLockConfig, setAppLockState } from './appLock'

function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="switch-3d w-11 h-6 rounded-full p-0.5 flex shrink-0 transition-colors"
      style={{ background: on ? '#6349EB' : '#cbd5e1', justifyContent: on ? 'flex-end' : 'flex-start' }}
    >
      <span className="w-5 h-5 rounded-full" style={{ background: '#fff' }} />
    </button>
  )
}

function GroupTitle({ children }: { children: any }) {
  return (
    <p className="text-[11px] font-bold tracking-wide text-gray-400 uppercase-none px-0.5 pt-1">
      {children}
    </p>
  )
}

export default function ProfilePanel({
  onClose,
  member,
  user,
  dark,
  setDark,
  lang,
  toggleLang,
  share,
  unread,
  openBell,
  openDonate,
  openTheme,
  canEditTheme,
  go,
  logout,
}: any) {
  const [q, setQ] = useState('')
  const h = new Date().getHours()
  const greet =
    h < 5
      ? 'শুভ রাত্রি'
      : h < 12
        ? 'শুভ সকাল'
        : h < 15
          ? 'শুভ দুপুর'
          : h < 18
            ? 'শুভ বিকাল'
            : h < 20
              ? 'শুভ সন্ধ্যা'
              : 'শুভ রাত্রি'

  const rows: [string, string, () => void, number?][] = []
  if (user) rows.push(['me', 'অ্যাকাউন্ট সেটিংস', () => go('me')])
  else {
    rows.push(['login', 'লগইন', () => go('login')])
    rows.push(['apply', 'সদস্য হওয়ার আবেদন', () => go('apply')])
  }
  rows.push(['settings', 'সেটিংস (সব নিয়ন্ত্রণ)', () => go('settings')])
  rows.push(['ai', 'মানবসেবা AI হাব ও চ্যাট হিস্ট্রি', () => go('ai')])
  if (canEditTheme) rows.push(['palette', 'থিম ও ব্যাকগ্রাউন্ড', openTheme])
  rows.push(['bell', 'নোটিফিকেশন', openBell, unread])
  rows.push(['share', 'শেয়ার করুন', share])
  rows.push(['globe', lang === 'bn' ? 'Switch to English' : 'ভাষা পরিবর্তন (বাং)', toggleLang])
  if (user) rows.push(['logout', 'লগআউট', logout])

  const list = rows.filter(r => !q || r[1].toLowerCase().includes(q.toLowerCase()))
  const name = member?.full_name || user?.email || 'অতিথি'

  return (
    <div className="fixed inset-0 z-40" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className="absolute right-2 top-14 w-[92%] max-w-sm bg-slate-100 rounded-3xl shadow-2xl p-3.5 space-y-3 max-h-[84vh] overflow-y-auto border border-slate-200/70"
      >
        {/* প্রোফাইল হেডার */}
        <div className="bg-white rounded-2xl border border-slate-200/70 p-3.5 flex items-center gap-3"
          style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
          {member?.photo_url ? (
            <img src={member.photo_url} className="w-12 h-12 rounded-full object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-xl shrink-0">
              {user ? name.slice(0, 1) : <Ico name="me" size={24} />}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm truncate">
              {greet}, <b>{name}</b>
            </p>
            <p className="text-xs text-gray-500">
              {member ? ROLES[member.role] || member.role : user ? 'অতিথি' : 'লগইন করা নেই'}
            </p>
          </div>
        </div>

        <input
          className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#6349EB]"
          placeholder="সেটিংস বা অপশন খুঁজুন..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />

        {/* চেহারা */}
        <div className="space-y-1.5">
          <GroupTitle>চেহারা</GroupTitle>
          <div className="bg-white rounded-2xl border border-slate-200/70 p-3.5 space-y-3"
            style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold flex items-center gap-2">
                {dark ? <Moon size={17} className="text-[#6349EB]" /> : <Sun size={17} className="text-amber-500" />}
                {dark ? 'ডার্ক থিম' : 'মিন্ট হালকা থিম'}
              </span>
              <Switch on={dark} onClick={() => setDark(!dark)} />
            </div>
            <div className="flex gap-1 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setDark(false)}
                className={
                  'flex-1 py-1.5 rounded-lg text-xs font-bold transition ' +
                  (!dark ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')
                }
              >
                মিন্ট হালকা
              </button>
              <button
                type="button"
                onClick={() => setDark(true)}
                className={
                  'flex-1 py-1.5 rounded-lg text-xs font-bold transition ' +
                  (dark ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')
                }
              >
                ডার্ক
              </button>
            </div>
            <p className="text-[11px] text-gray-500">
              পছন্দটি এই ডিভাইসে সংরক্ষিত থাকে এবং পুরো অ্যাপে প্রয়োগ হয়।
            </p>
          </div>
        </div>

        {/* অনুদান আহ্বান */}
        <div className="rounded-2xl p-3.5 space-y-2 border border-amber-200" style={{ background: '#FFFBEB', color: '#5d4037' }}>
          <p className="font-bold text-sm flex items-center gap-2">
            <Ico name="heart" size={18} tint={0.5} /> অনুদানের হাত বাড়ান
          </p>
          <p className="text-[11px] opacity-80">আপনার ছোট দানও একজন অসহায় মানুষের পাশে দাঁড়ায়।</p>
          <button
            className="rounded-lg px-4 py-1.5 text-sm font-semibold"
            style={{ background: '#ffc107', color: '#3e2723' }}
            onClick={openDonate}
          >
            দান করুন
          </button>
        </div>

        {/* নিরাপত্তা */}
        <div className="space-y-1.5">
          <GroupTitle>নিরাপত্তা</GroupTitle>
          {(() => {
            const lockCfg = getAppLockConfig()
            return (
              <div className="rounded-2xl p-3.5 border border-emerald-200 bg-emerald-50/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => go(user ? 'me' : 'login')}
                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                >
                  <ShieldCheck size={18} className="text-emerald-700 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 truncate">
                      বায়োমেট্রিক ও পিন অ্যাপ লক
                    </span>
                    <span className="block text-[10px] text-slate-600 truncate">
                      {lockCfg.enabled
                        ? lockCfg.biometricEnabled
                          ? 'বায়োমেট্রিক + পিন সুরক্ষা চালু'
                          : 'পিন সুরক্ষা চালু আছে'
                        : 'সেটিংস থেকে চালু করুন'}
                    </span>
                  </span>
                </button>
                {lockCfg.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      setAppLockState(true)
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Lock size={12} />
                    <span>লক</span>
                  </button>
                )}
              </div>
            )
          })()}
        </div>

        {/* অ্যাপ ফিচার কন্ট্রোল সেকশন */}
        <AppFeatureControl compact />

        {/* অপশনসমূহ */}
        <div className="space-y-1.5">
          <GroupTitle>অপশন</GroupTitle>
          <div className="bg-white rounded-2xl border border-slate-200/70 p-1.5"
            style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
            {list.map(([icon, label, fn, badge]) => (
              <button
                key={label}
                onClick={fn}
                className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left text-sm hover:bg-slate-50"
              >
                <span className="w-6 flex justify-center">
                  <Ico name={icon} size={20} />
                </span>
                <span className="flex-1">{label}</span>
                {!!badge && (
                  <span
                    className="text-xs font-bold rounded-full px-2 py-0.5"
                    style={{ background: '#ffe082', color: '#5d4037' }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
            {list.length === 0 && <p className="text-xs text-gray-400 text-center py-2">কিছু পাওয়া যায়নি</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
