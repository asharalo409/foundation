// Web Audio API ভিত্তিক লাইটওয়েট সাউন্ড ইফেক্ট কন্ট্রোলার (কোনো বাইরের অডিও ফাইল ছাড়া)

export type SoundKind =
  | 'tap'
  | 'pop'
  | 'send'
  | 'receive'
  | 'success'
  | 'alert'
  | 'blood'
  | 'cord'
  | 'toggle'
  | 'delete'
  | 'error'

const SOUND_KEY = 'msf-sound-fx-v1'

let ctx: AudioContext | null = null
let lastSpecialAt = 0
let lastTapAt = 0
let globalInstalled = false
const listeners = new Set<(enabled: boolean) => void>()

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== '0'
  } catch {
    return true
  }
}

export function setSoundEnabled(next: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, next ? '1' : '0')
  } catch {}
  listeners.forEach(fn => {
    try { fn(next) } catch {}
  })
  if (next) playSound('toggle', true)
}

export function subscribeSound(fn: (enabled: boolean) => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    try {
      ctx = new AC()
    } catch {
      return null
    }
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function tone(
  ac: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peak = 0.08,
  endFreq?: number,
) {
  const now = ac.currentTime + startOffset
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.014, duration * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export function playSound(kind: SoundKind, force = false) {
  if (!force && !isSoundEnabled()) return
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()

  // বিশেষ সাউন্ডের ৬০ms এর মধ্যে বাড়তি 'tap' সাউন্ড এড়িয়ে যাওয়া
  if (kind === 'tap') {
    if (nowMs - lastSpecialAt < 65 || nowMs - lastTapAt < 45) return
    lastTapAt = nowMs
  } else {
    lastSpecialAt = nowMs
  }

  const ac = getAudioCtx()
  if (!ac) return

  try {
    switch (kind) {
      case 'tap':
        tone(ac, 560, 0, 0.04, 'sine', 0.038, 430)
        break

      case 'toggle':
        tone(ac, 460, 0, 0.055, 'triangle', 0.055, 690)
        break

      case 'pop':
        tone(ac, 360, 0, 0.08, 'sine', 0.068, 640)
        break

      case 'send':
        tone(ac, 440, 0, 0.065, 'sine', 0.055, 587)
        tone(ac, 659, 0.05, 0.1, 'sine', 0.06, 880)
        break

      case 'receive':
        tone(ac, 587.33, 0, 0.1, 'sine', 0.055)
        tone(ac, 880, 0.08, 0.15, 'sine', 0.06)
        break

      case 'success':
        tone(ac, 523.25, 0, 0.095, 'triangle', 0.065)
        tone(ac, 659.25, 0.07, 0.11, 'triangle', 0.07)
        tone(ac, 783.99, 0.145, 0.21, 'sine', 0.08)
        break

      case 'blood':
        tone(ac, 620, 0, 0.085, 'sine', 0.065)
        tone(ac, 740, 0.1, 0.11, 'sine', 0.075)
        tone(ac, 880, 0.21, 0.17, 'triangle', 0.065)
        break

      case 'alert':
        tone(ac, 698.46, 0, 0.095, 'sine', 0.065)
        tone(ac, 880, 0.11, 0.14, 'sine', 0.065)
        break

      case 'cord':
        tone(ac, 240, 0, 0.045, 'triangle', 0.075, 130)
        tone(ac, 520, 0.045, 0.09, 'sine', 0.055, 660)
        break

      case 'delete':
        tone(ac, 420, 0, 0.07, 'triangle', 0.055, 220)
        break

      case 'error':
        tone(ac, 260, 0, 0.085, 'sawtooth', 0.032, 210)
        tone(ac, 195, 0.095, 0.12, 'sawtooth', 0.032, 155)
        break
    }
  } catch {}
}

// অ্যাপের সব বাটন চাপে হালকা ট্যাপ সাউন্ড (passive লিসেনার সহ)
export function installGlobalClickSounds(): () => void {
  if (typeof document === 'undefined' || globalInstalled) return () => {}
  globalInstalled = true

  const onPointerDown = (e: PointerEvent) => {
    if (!isSoundEnabled()) return
    const target = e.target as HTMLElement | null
    if (!target) return
    const clickable = target.closest('button, a, [role="button"]') as HTMLElement | null
    if (!clickable || clickable.hasAttribute('disabled')) return
    if (clickable.getAttribute('aria-disabled') === 'true') return
    if (clickable.dataset.silent === '1') return
    // সামান্য দেরিতে প্লে করা যেন নির্দিষ্ট অ্যাকশন সাউন্ড থাকলে সেটাই অগ্রাধিকার পায়
    setTimeout(() => {
      playSound('tap')
    }, 12)
  }

  document.addEventListener('pointerdown', onPointerDown, { passive: true })
  return () => {
    document.removeEventListener('pointerdown', onPointerDown)
    globalInstalled = false
  }
}
