import { useState } from 'react'
import { Lock, ShieldCheck } from 'lucide-react'
import { ROLES } from './Dashboard'
import { Ico } from './Icons'
import AppFeatureControl from './AppFeatureControl'
import { getAppLockConfig, setAppLockState } from './appLock'

function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-11 h-6 rounded-full p-0.5 flex shrink-0"
      style={{ background: on ? '#16a34a' : '#cbd5e1', justifyContent: on ? 'flex-end' : 'flex-start' }}
    >
      <span className="w-5 h-5 rounded-full" style={{ background: '#fff' }} />
    </button>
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
        className="absolute right-2 top-14 w-[92%] max-w-sm bg-white rounded-2xl shadow-2xl p-4 space-y-3 max-h-[82vh] overflow-y-auto border"
      >
        <div className="flex items-center gap-3">
          {member?.photo_url ? (
            <img src={member.photo_url} className="w-12 h-12 rounded-full object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-xl">
              {user ? name.slice(0, 1) : <Ico name="me" size={24} />}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm">
              {greet}, <b>{name}</b>
            </p>
            <p className="text-xs text-gray-500">
              {member ? ROLES[member.role] || member.role : user ? 'অতিথি' : 'লগইন করা নেই'}
            </p>
          </div>
        </div>

        <input
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
          placeholder="সেটিংস বা অপশন খুঁজুন..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />

        <div className="rounded-xl p-3 space-y-2" style={{ background: '#fff8e1', color: '#5d4037' }}>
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

        <div className="rounded-xl p-3" style={{ background: '#e3f2fd', color: '#0d47a1' }}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold flex items-center gap-2">
              <Ico name="moon" size={18} /> ডার্ক মোড
            </span>
            <Switch on={dark} onClick={() => setDark(!dark)} />
          </div>
        </div>

        {/* অ্যাপ লক (বায়োমেট্রিক ও পিন) দ্রুত অ্যাক্সেস */}
        {(() => {
          const lockCfg = getAppLockConfig()
          return (
            <div className="rounded-xl p-3 border border-emerald-200 bg-emerald-50/70 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => go(user ? 'me' : 'login')}
                className="flex items-center gap-2 text-left min-w-0 flex-1"
              >
                <ShieldCheck size={18} className="text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    বায়োমেট্রিক ও পিন অ্যাপ লক
                  </p>
                  <p className="text-[10px] text-slate-600 truncate">
                    {lockCfg.enabled
                      ? lockCfg.biometricEnabled
                        ? 'বায়োমেট্রিক + পিন সুরক্ষা চালু'
                        : 'পিন সুরক্ষা চালু আছে'
                      : 'সেটিংস থেকে চালু করুন'}
                  </p>
                </div>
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

        {/* অ্যাপ ফিচার কন্ট্রোল সেকশন */}
        <AppFeatureControl compact />

        <div>
          {list.map(([icon, label, fn, badge]) => (
            <button
              key={label}
              onClick={fn}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-left text-sm hover:bg-black/5"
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
  )
}
