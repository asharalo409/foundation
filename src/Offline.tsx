import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, RefreshCw, WifiOff, X } from 'lucide-react'
import { playSound } from './sound'

export default function Extras() {
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [stale, setStale] = useState(false)

  useEffect(() => {
    let t: any = null
    const onStale = () => {
      setStale(true)
      clearTimeout(t)
      t = setTimeout(() => setStale(false), 8000)
    }
    const onOnline = () => setStale(false)
    window.addEventListener('offline-cache-used', onStale)
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(t)
      window.removeEventListener('offline-cache-used', onStale)
      window.removeEventListener('online', onOnline)
    }
  }, [])
  const [reconnected, setReconnected] = useState(false)
  const [checking, setChecking] = useState(false)
  const wasOfflineRef = useRef(false)
  const [evt, setEvt] = useState<any>(null)
  const [hide, setHide] = useState(() => {
    try {
      return localStorage.getItem('hideInstall') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    let timer: any = null
    const on = () => {
      setOnline(true)
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false
        setReconnected(true)
        playSound('success')
        clearTimeout(timer)
        timer = setTimeout(() => setReconnected(false), 4500)
      }
    }
    const off = () => {
      wasOfflineRef.current = true
      setReconnected(false)
      setOnline(false)
    }
    const bip = (e: any) => {
      e.preventDefault()
      setEvt(e)
    }
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    window.addEventListener('beforeinstallprompt', bip)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      window.removeEventListener('beforeinstallprompt', bip)
    }
  }, [])

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  function close() {
    setHide(true)
    try {
      localStorage.setItem('hideInstall', '1')
    } catch {}
  }

  async function install() {
    if (!evt) return
    evt.prompt()
    await evt.userChoice
    setEvt(null)
  }

  function retryCheck() {
    playSound('tap')
    setChecking(true)
    setTimeout(() => {
      const nowOnline = navigator.onLine
      setOnline(nowOnline)
      if (nowOnline && wasOfflineRef.current) {
        wasOfflineRef.current = false
        setReconnected(true)
        playSound('success')
        setTimeout(() => setReconnected(false), 4500)
      }
      setChecking(false)
    }, 500)
  }

  return (
    <>
      {online && stale && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 inset-x-3 sm:max-w-lg sm:mx-auto z-50 rounded-2xl bg-amber-600 text-white shadow-2xl px-4 py-3 flex items-center gap-2.5 text-xs font-bold"
        >
          <WifiOff size={16} className="shrink-0" />
          <span className="flex-1">অফলাইন — আগের তথ্য দেখানো হচ্ছে। ইন্টারনেট এলে নতুন তথ্য চলে আসবে।</span>
          <button type="button" onClick={() => setStale(false)} aria-label="বন্ধ" className="p-1 rounded-lg hover:bg-white/15">
            <X size={14} />
          </button>
        </div>
      )}

      {!online && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 inset-x-3 sm:max-w-lg sm:mx-auto z-50 rounded-2xl bg-amber-50 dark:bg-slate-900 border border-amber-300 dark:border-amber-700/70 shadow-2xl p-3.5 text-slate-900 dark:text-slate-100"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <WifiOff size={20} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-extrabold text-amber-900 dark:text-amber-300 leading-snug">
                আপনি বর্তমানে অফলাইনে আছেন
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                ডেটা সিঙ্ক্রোনাইজেশন বর্তমানে বন্ধ আছে। ইন্টারনেট সংযোগ আসার সাথে সাথেই তা স্বয়ংক্রিয়ভাবে পুনরায় শুরু হবে।
              </p>
            </div>
            <button
              type="button"
              onClick={retryCheck}
              disabled={checking}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 hover:bg-amber-700"
            >
              <RefreshCw size={13} className={checking ? 'animate-spin' : ''} />
              <span>যাচাই</span>
            </button>
          </div>
        </div>
      )}

      {online && reconnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 inset-x-3 sm:max-w-md sm:mx-auto z-50 rounded-2xl bg-emerald-700 text-white shadow-xl px-4 py-3 flex items-center gap-2.5 text-xs font-bold"
        >
          <CheckCircle2 size={18} className="shrink-0" />
          <span className="flex-1">ইন্টারনেট সংযোগ ফিরেছে — ডেটা সিঙ্ক্রোনাইজেশন পুনরায় শুরু হয়েছে।</span>
          <button
            type="button"
            onClick={() => setReconnected(false)}
            aria-label="বন্ধ"
            className="p-1 rounded-lg hover:bg-white/15"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {!standalone && !hide && evt && (
        <div className="fixed top-16 inset-x-3 z-40 max-w-md mx-auto bg-white border border-emerald-200 rounded-xl shadow-lg p-3 flex items-center gap-3">
          <p className="flex-1 text-sm font-semibold">অ্যাপটি ফোনে ইনস্টল করুন</p>
          <button
            className="bg-green-700 text-white rounded-lg px-3 py-1.5 text-sm font-semibold shrink-0"
            onClick={install}
          >
            ইনস্টল
          </button>
          <button type="button" className="text-gray-400 shrink-0 p-1" onClick={close} aria-label="বন্ধ">
            <X size={18} />
          </button>
        </div>
      )}

      {!standalone && !hide && !evt && ios && (
        <div className="fixed top-16 inset-x-3 z-40 max-w-md mx-auto bg-white border border-emerald-200 rounded-xl shadow-lg p-3 flex items-start gap-3">
          <p className="flex-1 text-xs">
            ইনস্টল করতে Safari-তে নিচের <b>শেয়ার</b> বাটন চেপে <b>"Add to Home Screen"</b> বাছুন।
          </p>
          <button type="button" className="text-gray-400 shrink-0 p-1" onClick={close} aria-label="বন্ধ">
            <X size={18} />
          </button>
        </div>
      )}
    </>
  )
}
