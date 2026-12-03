/* ═══ 3D MOTION ENGINE (রিল-অনুপ্রাণিত, হালকা ও নিরাপদ) ═══
   ১) .tilt3d কার্ড: ছোঁয়া/পয়েন্টার অনুযায়ী সর্বোচ্চ ~8° 3D ঝোঁক +
      আলোর ঝিলিক (glare), ছাড়লে spring-এ ফিরে আসে। টাচে শুধু চাপের
      সময়; লম্বালম্বি স্ক্রলে নিজে থেকে ছেড়ে দেয় — স্ক্রল/ট্যাপ আটকায় না।
   ২) [data-plx] স্তর: স্ক্রল + ডিভাইস-ঝোঁক অনুযায়ী parallax গভীরতা।
   শুধু transform/opacity; prefers-reduced-motion হলে পুরো বন্ধ। */

const MAX_TILT = 8

export function startMotion3d(): () => void {
  if (typeof document === 'undefined') return () => {}
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  if (reduce) return () => {}

  const cleanups: (() => void)[] = []
  const on = (t: any, ev: string, fn: any, opt?: any) => {
    t.addEventListener(ev, fn, opt)
    cleanups.push(() => t.removeEventListener(ev, fn, opt))
  }

  /* ───────── ১) TILT ───────── */
  let active: HTMLElement | null = null
  let hover: HTMLElement | null = null
  let pid = -1
  let downX = 0
  let downY = 0

  const findTilt = (t: EventTarget | null): HTMLElement | null => {
    const node = t as HTMLElement | null
    if (!node || typeof node.closest !== 'function') return null
    const el = node.closest('.tilt3d') as HTMLElement | null
    if (!el || el.closest('[data-notilt]')) return null
    return el
  }

  const apply = (el: HTMLElement, cx: number, cy: number) => {
    const r = el.getBoundingClientRect()
    if (r.width < 8 || r.height < 8) return
    const px = Math.max(-0.5, Math.min(0.5, (cx - r.left) / r.width - 0.5))
    const py = Math.max(-0.5, Math.min(0.5, (cy - r.top) / r.height - 0.5))
    el.classList.remove('tilt-back')
    el.style.transform =
      `perspective(720px) rotateX(${(-py * 2 * MAX_TILT).toFixed(2)}deg) rotateY(${(px * 2 * MAX_TILT).toFixed(2)}deg)`
    el.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%')
    el.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%')
    el.style.setProperty('--gl', '1')
  }

  const release = (el: HTMLElement | null) => {
    if (!el) return
    el.classList.add('tilt-back')
    el.style.transform = ''
    el.style.setProperty('--gl', '0')
    window.setTimeout(() => el.classList.remove('tilt-back'), 580)
  }

  on(document, 'pointerdown', (e: PointerEvent) => {
    if (e.button && e.button > 0) return
    const el = findTilt(e.target)
    if (!el) return
    active = el
    pid = e.pointerId
    downX = e.clientX
    downY = e.clientY
    apply(el, e.clientX, e.clientY)
  })

  on(document, 'pointermove', (e: PointerEvent) => {
    if (active && e.pointerId === pid) {
      const dx = e.clientX - downX
      const dy = e.clientY - downY
      /* লম্বালম্বি টান = স্ক্রল — ঝোঁক ছেড়ে দাও, স্ক্রল আটকাবে না */
      if (e.pointerType !== 'mouse' && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.3) {
        release(active)
        active = null
        return
      }
      apply(active, e.clientX, e.clientY)
      return
    }
    if (e.pointerType === 'mouse' && !active) {
      const el = findTilt(e.target)
      if (el !== hover) {
        release(hover)
        hover = el
      }
      if (hover) apply(hover, e.clientX, e.clientY)
    }
  }, { passive: true })

  const endPointer = (e: PointerEvent) => {
    if (active && e.pointerId === pid) {
      release(active)
      active = null
    }
  }
  on(document, 'pointerup', endPointer)
  on(document, 'pointercancel', endPointer)
  on(document, 'pointerleave', () => { release(hover); hover = null })

  /* ───────── ২) PARALLAX (data-plx) ───────── */
  let els: HTMLElement[] = []
  let raf = 0
  let ticking = false
  let gx = 0, gy = 0, tgx = 0, tgy = 0

  const scan = () => {
    els = Array.from(document.querySelectorAll('[data-plx]')) as HTMLElement[]
  }

  const update = () => {
    ticking = false
    const vh = window.innerHeight
    gx += (tgx - gx) * 0.06
    gy += (tgy - gy) * 0.06
    for (const el of els) {
      if (!el.isConnected) continue
      const r = el.getBoundingClientRect()
      if (r.bottom < -100 || r.top > vh + 100) continue
      const f = parseFloat(el.dataset.plx || '0.05')
      const off = (r.top + r.height / 2 - vh / 2) * -f
      const x = gx * f * 240
      const y = off + gy * f * 150
      const s = el.dataset.plxScale
      el.style.transform =
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` + (s ? ` scale(${s})` : '')
    }
    if (Math.abs(tgx - gx) > 0.002 || Math.abs(tgy - gy) > 0.002) requestTick()
  }
  const requestTick = () => {
    if (!ticking) {
      ticking = true
      raf = requestAnimationFrame(update)
    }
  }

  on(window, 'scroll', requestTick, { passive: true })
  on(window, 'resize', () => { scan(); requestTick() })
  on(window, 'deviceorientation', (e: DeviceOrientationEvent) => {
    if (e.gamma == null && e.beta == null) return
    tgx = Math.max(-1, Math.min(1, (e.gamma || 0) / 28))
    tgy = Math.max(-1, Math.min(1, ((e.beta || 40) - 40) / 28))
    requestTick()
  })

  let moTimer: any = 0
  const mo = new MutationObserver(() => {
    clearTimeout(moTimer)
    moTimer = setTimeout(() => { scan(); requestTick() }, 120)
  })
  mo.observe(document.body, { childList: true, subtree: true })
  cleanups.push(() => { mo.disconnect(); clearTimeout(moTimer); cancelAnimationFrame(raf) })

  scan()
  requestTick()

  return () => cleanups.forEach(fn => fn())
}
