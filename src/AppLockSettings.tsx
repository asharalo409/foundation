import { useEffect, useState } from 'react'
import { Fingerprint, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react'
import {
  disableAppLock,
  getAppLockConfig,
  isWebAuthnSupported,
  registerBiometricPasskey,
  removeBiometricPasskey,
  setAppLockPin,
  setAppLockState,
  subscribeAppLock,
  toggleLockOnBackground,
} from './appLock'
import { playSound } from './sound'

export default function AppLockSettings({ userLabel = 'সদস্য' }: { userLabel?: string }) {
  const [cfg, setCfg] = useState(getAppLockConfig)
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribeAppLock(setCfg), [])

  const webAuthnReady = isWebAuthnSupported()

  async function savePin(e: any) {
    e.preventDefault()
    setMsg('')
    setErr('')
    const clean = pin.replace(/\D/g, '')
    if (clean.length < 4 || clean.length > 6) {
      playSound('error')
      setErr('৪ থেকে ৬ সংখ্যার একটি পিন দিন।')
      return
    }
    if (clean !== pin2.replace(/\D/g, '')) {
      playSound('error')
      setErr('দুই ঘরের পিন একরকম হয়নি।')
      return
    }
    setBusy(true)
    await setAppLockPin(clean)
    setBusy(false)
    setPin('')
    setPin2('')
    setMsg('অ্যাপ পিন লক সংরক্ষিত ও চালু হয়েছে।')
  }

  async function setupBiometric() {
    setMsg('')
    setErr('')
    setBusy(true)
    const res = await registerBiometricPasskey(userLabel)
    setBusy(false)
    if (res.ok) {
      setMsg('বায়োমেট্রিক (ফিঙ্গারপ্রিন্ট/ফেস) আনলক সফলভাবে যুক্ত হয়েছে।')
    } else if (res.error) {
      setErr(res.error)
    }
  }

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm flex items-center gap-1.5 text-slate-900">
            <ShieldCheck size={16} className="text-emerald-700" />
            <span>বায়োমেট্রিক ও পিন অ্যাপ লক</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            সংবেদনশীল সদস্য তথ্য, হিসাব ও অ্যাডমিন প্যানেল পিন বা ফিঙ্গারপ্রিন্ট দিয়ে সুরক্ষিত রাখুন।
          </p>
        </div>
        <span
          className={
            'text-[11px] font-bold shrink-0 ' +
            (cfg.enabled ? 'text-emerald-700' : 'text-slate-400')
          }
        >
          {cfg.enabled ? 'চালু আছে' : 'বন্ধ'}
        </span>
      </div>

      {/* পিন সেট / আপডেট ফর্ম */}
      <form onSubmit={savePin} className="space-y-2 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
        <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <KeyRound size={14} className="text-emerald-700" />
          <span>{cfg.pinHash ? 'পিন পরিবর্তন করুন' : 'নতুন পিন সেট করুন (৪–৬ সংখ্যা)'}</span>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="নতুন পিন *"
            className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white outline-none focus:border-emerald-600"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin2}
            onChange={e => setPin2(e.target.value.replace(/\D/g, ''))}
            placeholder="পিন নিশ্চিত করুন *"
            className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white outline-none focus:border-emerald-600"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[40px] rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
        >
          {cfg.pinHash ? 'নতুন পিন সংরক্ষণ করুন' : 'পিন দিয়ে অ্যাপ লক চালু করুন'}
        </button>
      </form>

      {/* বায়োমেট্রিক WebAuthn অংশ */}
      <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Fingerprint size={15} className="text-emerald-700" />
            <span>বায়োমেট্রিক আনলক (WebAuthn)</span>
          </p>
          <p className="text-[11px] text-slate-500">
            {cfg.biometricEnabled
              ? 'ডিভাইস ফিঙ্গারপ্রিন্ট বা ফেস লক যুক্ত করা আছে'
              : webAuthnReady
                ? 'ফিঙ্গারপ্রিন্ট বা ডিভাইস বায়োমেট্রিক যুক্ত করুন'
                : 'ব্রাউজার বায়োমেট্রিক সাপোর্ট সীমিত — পিন লক ব্যবহার করুন'}
          </p>
        </div>
        {cfg.biometricEnabled ? (
          <button
            type="button"
            onClick={() => {
              removeBiometricPasskey()
              setMsg('বায়োমেট্রিক লক সরানো হয়েছে।')
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Trash2 size={13} />
            <span>সরান</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={setupBiometric}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-700 text-emerald-700 text-xs font-bold hover:bg-emerald-50 disabled:opacity-50"
          >
            বায়োমেট্রিক যুক্ত করুন
          </button>
        )}
      </div>

      {/* অটো-লক ও তাৎক্ষণিক লক অপশন */}
      {cfg.enabled && (
        <div className="space-y-2 pt-1">
          <label className="flex items-center justify-between gap-2 text-xs text-slate-700 px-1">
            <span>ব্যাকগ্রাউন্ডে গেলে স্বয়ংক্রিয়ভাবে লক হবে</span>
            <input
              type="checkbox"
              checked={cfg.lockOnBackground}
              onChange={e => toggleLockOnBackground(e.target.checked)}
              className="w-4 h-4 accent-emerald-700"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                playSound('tap')
                setAppLockState(true)
              }}
              className="flex-1 min-h-[40px] rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Lock size={14} />
              <span>এখনই লক করুন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                disableAppLock()
                setMsg('অ্যাপ লক সম্পূর্ণ বন্ধ করা হয়েছে।')
              }}
              className="min-h-[40px] px-3 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
            >
              লক বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      {msg && <p className="text-xs font-semibold text-emerald-700">{msg}</p>}
      {err && <p className="text-xs font-semibold text-rose-600">{err}</p>}
    </div>
  )
}
