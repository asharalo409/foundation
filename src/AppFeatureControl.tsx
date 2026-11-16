import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Megaphone,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  USER_FEATURE_ITEMS,
  getUserFeaturePrefs,
  isGlobalFeatureOn,
  isUserFeatureOn,
  resetUserFeaturePrefs,
  setUserFeaturePref,
  subscribeUserFeatures,
} from './features'
import { isSoundEnabled, setSoundEnabled, subscribeSound } from './sound'

function Switch({
  on,
  disabled,
  onClick,
  label,
}: {
  on: boolean
  disabled?: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors disabled:opacity-45"
      style={{
        background: on && !disabled ? '#16a34a' : '#cbd5e1',
        justifyContent: on && !disabled ? 'flex-end' : 'flex-start',
      }}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
    </button>
  )
}

export default function AppFeatureControl({ compact = false }: { compact?: boolean }) {
  const [soundOn, setSoundOn] = useState(isSoundEnabled)
  const [prefs, setPrefs] = useState<Record<string, boolean>>(getUserFeaturePrefs)
  const [showMore, setShowMore] = useState(!compact)

  useEffect(() => subscribeSound(setSoundOn), [])
  useEffect(() => {
    return subscribeUserFeatures(() => {
      setPrefs(getUserFeaturePrefs())
    })
  }, [])

  const coreItems = USER_FEATURE_ITEMS.filter(i => i.group === 'core')
  const homeItems = USER_FEATURE_ITEMS.filter(i => i.group === 'home')
  const hasCustomOff = Object.values(prefs).some(v => v === false)

  return (
    <div className="rounded-xl p-3 space-y-2.5 border border-slate-200 bg-slate-50/90 text-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold text-sm flex items-center gap-1.5 text-slate-900">
            <SlidersHorizontal size={16} className="text-emerald-700 shrink-0" />
            <span>অ্যাপ ফিচার কন্ট্রোল</span>
          </h3>
          <p className="text-[11px] text-slate-500">
            আপনার প্রয়োজন অনুযায়ী মডিউল ও সার্ভিস অন বা অফ করুন
          </p>
        </div>
        {hasCustomOff && (
          <button
            type="button"
            onClick={resetUserFeaturePrefs}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <RotateCcw size={12} />
            <span>সব চালু</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        {coreItems.map(item => {
          const globalOn = isGlobalFeatureOn(item.key)
          const userOn = prefs[item.key] !== undefined ? prefs[item.key] : isUserFeatureOn(item.key)
          const effectiveOn = globalOn && userOn
          const Icon = item.key === 'notice_ticker' ? Megaphone : Sparkles
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-2.5 bg-white rounded-lg px-2.5 py-2 border border-slate-200/80"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Icon size={16} className="text-emerald-700 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{item.label}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">
                    {globalOn ? item.desc : 'অ্যাডমিন প্যানেল থেকে সাময়িক বন্ধ আছে'}
                  </p>
                </div>
              </div>
              <Switch
                on={effectiveOn}
                disabled={!globalOn}
                label={item.label}
                onClick={() => setUserFeaturePref(item.key, !userOn)}
              />
            </div>
          )
        })}

        <div className="flex items-center justify-between gap-2.5 bg-white rounded-lg px-2.5 py-2 border border-slate-200/80">
          <div className="flex items-start gap-2 min-w-0">
            {soundOn ? (
              <Volume2 size={16} className="text-emerald-700 mt-0.5 shrink-0" />
            ) : (
              <VolumeX size={16} className="text-slate-400 mt-0.5 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">নোটিফিকেশন সাউন্ড</p>
              <p className="text-[10px] text-slate-500 leading-tight">
                বাটন ক্লিক, রক্তের অ্যালার্ট ও AI সাউন্ড ইফেক্ট
              </p>
            </div>
          </div>
          <Switch
            on={soundOn}
            label="নোটিফিকেশন সাউন্ড"
            onClick={() => setSoundEnabled(!soundOn)}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowMore(s => !s)}
        className="w-full flex items-center justify-between text-xs font-semibold text-emerald-800 px-1 py-1 hover:underline"
      >
        <span>হোম স্ক্রিনের অন্যান্য মডিউল ({homeItems.length}টি)</span>
        {showMore ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {showMore && (
        <div className="space-y-1.5 pt-0.5">
          {homeItems.map(item => {
            const globalOn = isGlobalFeatureOn(item.key)
            const userOn = prefs[item.key] !== undefined ? prefs[item.key] : isUserFeatureOn(item.key)
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2.5 bg-white rounded-lg px-2.5 py-2 border border-slate-200/70"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{item.label}</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {globalOn ? item.desc : 'অ্যাডমিন বন্ধ রেখেছেন'}
                  </p>
                </div>
                <Switch
                  on={globalOn && userOn}
                  disabled={!globalOn}
                  label={item.label}
                  onClick={() => setUserFeaturePref(item.key, !userOn)}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
