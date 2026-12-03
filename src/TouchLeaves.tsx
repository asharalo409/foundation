import { useEffect, useRef } from 'react'

/* ═══ ছোঁয়ায় সাড়া দেওয়া ভাসমান পাপড়ি (lettra.dev-এর মতো) ═══
   হিরোর উপর দিয়ে পাপড়ি/পাতা ভেসে বেড়ায়; আঙুল কাছে এলে সরে যায়,
   টেনে নিলে হাওয়ার ঝাপটা খায়। হালকা: সর্বোচ্চ ২৪টি কণা, DPR ≤ 1.5,
   ট্যাব লুকালে থামে, reduced-motion হলে স্থির এক ফ্রেম। */

const PALETTE: [number, number, number][] = [
  [175, 80, 255],   // signal violet
  [199, 125, 255],  // lavender
  [245, 158, 11],   // gold
  [34, 181, 115],   // mint green
]

export default function TouchLeaves() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const parent = cv?.parentElement
    if (!cv || !parent) return
    const g = cv.getContext('2d')
    if (!g) return

    let W = 0
    let H = 0
    let raf = 0
    let last = 0
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, inside: false }

    type Leaf = {
      x: number; y: number; vx: number; vy: number
      s: number; rot: number; vr: number; ph: number
      c: [number, number, number]; a: number
    }
    let ps: Leaf[] = []

    const spawn = (anywhere = false): Leaf => ({
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -16,
      vx: (Math.random() - 0.5) * 0.16,
      vy: 0.14 + Math.random() * 0.3,
      s: 5 + Math.random() * 8,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.02,
      ph: Math.random() * 6.28,
      c: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      a: 0.35 + Math.random() * 0.4,
    })

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      W = parent!.clientWidth
      H = parent!.clientHeight
      cv!.width = Math.max(1, W * dpr)
      cv!.height = Math.max(1, H * dpr)
      g!.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!ps.length) ps = Array.from({ length: 22 }, () => spawn(true))
    }

    function draw(t: number) {
      g!.clearRect(0, 0, W, H)
      for (const p of ps) {
        /* ছোঁয়ার কাছ থেকে সরে যাওয়া + টানের হাওয়া */
        if (ptr.inside) {
          const dx = p.x - ptr.x
          const dy = p.y - ptr.y
          const d2 = dx * dx + dy * dy
          if (d2 < 12100 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = (1 - d / 110) * 0.55
            p.vx += (dx / d) * f + ptr.vx * 0.012
            p.vy += (dy / d) * f + ptr.vy * 0.012
          }
        }
        p.vx += Math.sin(t / 1600 + p.ph) * 0.0035
        p.vy += 0.0016
        /* নিজের স্বাভাবিক গতিতে ফেরা (ঘর্ষণ) */
        p.vx *= 0.985
        p.vy = p.vy * 0.985 + 0.16 * 0.015
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vr
        if (p.y > H + 18 || p.x < -24 || p.x > W + 24) Object.assign(p, spawn())
        g!.save()
        g!.translate(p.x, p.y)
        g!.rotate(p.rot + Math.sin(t / 900 + p.ph) * 0.35)
        g!.fillStyle = `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${p.a})`
        g!.beginPath()
        g!.ellipse(0, 0, p.s, p.s * 0.52, 0, 0, 6.283)
        g!.fill()
        g!.restore()
      }
    }

    function loop(t: number) {
      raf = requestAnimationFrame(loop)
      if (document.hidden || t - last < 33) return
      last = t
      draw(t)
    }

    const toLocal = (e: PointerEvent) => {
      const r = cv!.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      ptr.vx = x - ptr.x
      ptr.vy = y - ptr.y
      ptr.x = x
      ptr.y = y
      ptr.inside = x >= -30 && x <= W + 30 && y >= -30 && y <= H + 30
    }
    const onMove = (e: PointerEvent) => toLocal(e)
    const onDown = (e: PointerEvent) => {
      toLocal(e)
      /* চাপে হালকা ঝাপটা — কাছের পাপড়ি ছিটকে সরে */
      for (const p of ps) {
        const dx = p.x - ptr.x
        const dy = p.y - ptr.y
        const d = Math.hypot(dx, dy)
        if (d < 130 && d > 0.01) {
          p.vx += (dx / d) * 1.6
          p.vy += (dy / d) * 1.6 - 0.4
        }
      }
    }
    const onLeave = () => { ptr.inside = false; ptr.x = -9999; ptr.y = -9999 }

    size()
    const ro = new ResizeObserver(size)
    ro.observe(parent)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    if (reduce) draw(800)
    else raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <canvas ref={ref} aria-hidden
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 6 }} />
  )
}
