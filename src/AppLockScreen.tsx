import { useState } from 'react'
import { Delete, Fingerprint, Home, KeyRound, Lock, ShieldCheck } from 'lucide-react'
import { verifyAppLockPin, verifyBiometricPasskey, getAppLockConfig } from './appLock'
import { playSound } from './sound'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')

export default function AppLockScreen({
  color = '#087a43',
  orgName = 'মানবসেবা ফাউন্ডেশন',
  onUnlocked,
  onReturnHome,
}: {
  color?: string
  orgName?: string
  onUnlocked: () => void
  onReturnHome: () => void
}) {
  const cfg = getAppLockConfig()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function tryPin(nextPin: string) {
    if (!cfg.pinHash) return
    setBusy(true)
    const ok = await verifyAppLockPin(nextPin)
    setBusy(false)
    if (ok) {
      setErr('')
      setPin('')
      onUnlocked()
    } else {
      setErr('ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।')
      setPin('')
    }
  }

  function pressDigit(d: string) {
    if (busy || pin.length >= 6) return
    playSound('tap')
    setErr('')
    const next = pin + d
    setPin(next)
    // Auto-verify at 4 or 6 digits when matches length check smoothly
    if (next.length >= 4) {
      verifyAppLockPin(next).then(ok => {
        if (ok) {
          setPin('')
          onUnlocked()
        } else if (next.length === 6) {
          setErr('ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।')
          setPin('')
        }
      })
    }
  }

  function backspace() {
    playSound('tap')
    setErr('')
    setPin(p => p.slice(0, -1))
  }

  async function handleBiometric() {
    setBusy(true)
    setErr('')
    const res = await verifyBiometricPasskey()
    setBusy(false)
    if (res.ok) {
      onUnlocked()
    } else if (res.error) {
      setErr(res.error)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
        <div className="space-y-2">
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-white shadow-lg"
            style={{ background: color }}
          >
            <Lock size={26} />
          </div>
          <h2 className="text-lg font-extrabold">{orgName}</h2>
          <p className="text-xs text-slate-300 flex items-center justify-center gap-1">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>সদস্যদের সংবেদনশীল তথ্য সুরক্ষিত রয়েছে</span>
          </p>
        </div>

        {/* পিন ডিসপ্লে */}
        {cfg.pinHash && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2.5 h-8">
              {[0, 1, 2, 3, 4, 5].map(idx => (
                <span
                  key={idx}
                  className={
                    'w-3 h-3 rounded-full transition-all ' +
                    (idx < pin.length
                      ? 'bg-emerald-400 scale-110'
                      : idx < 4
                        ? 'bg-slate-600'
                        : 'bg-slate-800')
                  }
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 max-w-[250px] mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                <button
                  key={num}
                  type="button"
                  onClick={() => pressDigit(String(num))}
                  className="h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-base font-extrabold transition tabular-nums"
                >
                  {bn(num)}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBiometric}
                disabled={!cfg.biometricEnabled || busy}
                title="বায়োমেট্রিক আনলক"
                className="h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center transition"
              >
                <Fingerprint size={20} className="text-emerald-400" />
              </button>
              <button
                type="button"
                onClick={() => pressDigit('0')}
                className="h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-base font-extrabold transition tabular-nums"
              >
                {bn(0)}
              </button>
              <button
                type="button"
                onClick={backspace}
                aria-label="মুছুন"
                className="h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition"
              >
                <Delete size={19} />
              </button>
            </div>

            {pin.length >= 4 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => tryPin(pin)}
                className="w-full min-h-[42px] rounded-xl font-bold text-sm text-slate-950 flex items-center justify-center gap-1.5"
                style={{ background: '#34d399' }}
              >
                <KeyRound size={15} />
                <span>পিন যাচাই করুন</span>
              </button>
            )}
          </div>
        )}

        {cfg.biometricEnabled && (
          <button
            type="button"
            disabled={busy}
            onClick={handleBiometric}
            className="w-full min-h-[44px] rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-bold text-xs flex items-center justify-center gap-2 transition"
          >
            <Fingerprint size={17} />
            <span>{busy ? 'যাচাই হচ্ছে...' : 'ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক দিয়ে খুলুন'}</span>
          </button>
        )}

        {err && (
          <p className="text-xs font-semibold text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3 py-2">
            {err}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            playSound('tap')
            onReturnHome()
          }}
          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 pt-1"
        >
          <Home size={13} />
          <span>হোম পেজে ফিরে যান</span>
        </button>
      </div>
    </div>
  )
}
