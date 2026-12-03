import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

/* ═══ আসল 3D ঘূর্ণায়মান রিং ক্যারোসেল (রিল-স্টাইল) ═══
   কার্ড/ছবি 3D পরিসরে বৃত্তে সাজানো (preserve-3d, প্রতিটি কার্ড
   rotateY(কোণ) + translateZ(ব্যাসার্ধ))। নিজে নিজে ধীরে ঘোরে,
   আঙুল দিয়ে টেনে ঘোরানো যায় — ছাড়লে inertia নিয়ে গড়িয়ে থামে,
   তারপর আবার নিজের গতিতে ফেরে। সামনের কার্ড সবচেয়ে বড় ও স্পষ্ট,
   পাশের কার্ড কোণ হয়ে সরে যায়, পেছনেরগুলো আবছা।
   ট্যাপ: সামনের (বা যেকোনো) কার্ডে ট্যাপ করলে onTap(index)।
   পারফরম্যান্স: শুধু transform/opacity, rAF, ট্যাব লুকালে থামে। */

type Props = {
  items: any[]
  renderItem: (item: any, index: number) => ReactNode
  onTap?: (index: number) => void
  maxCardW?: number
  ratio?: number // cardH = cardW * ratio
  tilt?: number // রিংয়ের X-ঝোঁক (ডিগ্রি, ঋণাত্মক = কভারফ্লো ভঙ্গি)
  autoSpeed?: number // deg/frame @60fps
  glow?: string // পেছনের আভার রঙ
}

export default function RingCarousel({
  items,
  renderItem,
  onTap,
  maxCardW = 168,
  ratio = 1.3,
  tilt = -10,
  autoSpeed = 0.022,
  glow = 'rgba(175,80,255,.30)',
}: Props) {
  const n = items.length
  const stageRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const innerRefs = useRef<(HTMLDivElement | null)[]>([])
  const st = useRef({ a: 0, v: autoSpeed, drag: false, lastX: 0, moved: 0 })
  const [dims, setDims] = useState({ w: 150, r: 210 })

  const cardW = dims.w
  const cardH = Math.round(cardW * ratio)
  const stageH = cardH + 64
  const step = n > 0 ? 360 / n : 0

  /* মঞ্চের প্রস্থ মেপে কার্ডের আকার + ব্যাসার্ধ (ফোনের প্রস্থে মানানসই) */
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const sw = el.clientWidth || 340
      const w = Math.max(104, Math.min(maxCardW, Math.round(sw * 0.44)))
      const r = n < 2 ? 0 : Math.round((w / 2 + 14) / Math.tan(Math.PI / n))
      setDims(prev => (prev.w === w && prev.r === r ? prev : { w, r }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [n, maxCardW])

  useEffect(() => {
    st.current.v = autoSpeed
    if (n < 2) {
      if (ringRef.current)
        ringRef.current.style.transform = `translateZ(0px) rotateX(${tilt}deg) rotateY(0deg)`
      return
    }
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const auto = reduce ? 0 : autoSpeed
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(48, t - last)
      last = t
      if (document.hidden) return
      const s = st.current
      if (!s.drag) {
        /* inertia: ছাড়ার বেগ ধীরে নিজের গতিতে মিশে যায় */
        const f = 1 - Math.pow(1 - 0.045, dt / 16.7)
        s.v += (auto - s.v) * f
        s.a += s.v * dt
      }
      if (ringRef.current) {
        /* গতির দিকে হালকা ঝুঁকে পড়া — পদার্থবিদ্যার ছোঁয়া */
        const lean = Math.max(-5, Math.min(5, s.v * -55))
        ringRef.current.style.transform =
          `translateZ(${-dims.r}px) rotateX(${tilt + lean}deg) rotateY(${s.a}deg)`
      }
      for (let i = 0; i < n; i++) {
        const inner = innerRefs.current[i]
        if (!inner) continue
        const rel = Math.cos(((i * step + s.a) * Math.PI) / 180)
        const front = rel * 0.5 + 0.5
        inner.style.opacity = (0.38 + 0.62 * front).toFixed(3)
        inner.style.transform = `scale(${(0.9 + 0.17 * front).toFixed(3)})`
        inner.style.zIndex = String(Math.round(rel * 100) + 100)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [n, step, dims.r, tilt, autoSpeed])

  if (n === 0) return null

  return (
    <div
      ref={stageRef}
      style={{
        perspective: 1150, height: stageH, overflow: 'hidden', position: 'relative',
        touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
      }}
      onPointerDown={e => {
        const s = st.current
        s.drag = true
        s.lastX = e.clientX
        s.moved = 0
        s.v = 0
      }}
      onPointerMove={e => {
        const s = st.current
        if (!s.drag) return
        const dx = e.clientX - s.lastX
        s.lastX = e.clientX
        s.moved += Math.abs(dx)
        s.a += dx * 0.32
        s.v = Math.max(-0.55, Math.min(0.55, (dx * 0.32) / 16))
      }}
      onPointerUp={e => {
        const s = st.current
        s.drag = false
        if (s.moved < 8 && onTap) {
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
          const card = el ? (el.closest('[data-ridx]') as HTMLElement | null) : null
          if (card && card.dataset.ridx != null) onTap(Number(card.dataset.ridx))
        }
      }}
      onPointerCancel={() => { st.current.drag = false }}
      onPointerLeave={() => { st.current.drag = false }}
    >
      {/* পেছনের আভা + মেঝের ছায়া */}
      <div aria-hidden style={{
        position: 'absolute', left: '50%', top: '50%', width: '88%', paddingTop: '88%',
        transform: 'translate(-50%, -54%)', borderRadius: '50%', pointerEvents: 'none',
        background: `radial-gradient(circle, ${glow}, transparent 68%)`,
      }} />
      <div aria-hidden style={{
        position: 'absolute', left: '50%', bottom: 4, width: '72%', height: 32,
        transform: 'translateX(-50%)', borderRadius: '50%', pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(21,10,38,.38), transparent 65%)',
        filter: 'blur(5px)',
      }} />
      <div ref={ringRef}
        style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d' }}>
        {items.map((item, i) => (
          <div key={i} data-ridx={i}
            style={{
              position: 'absolute', left: 0, top: 0, width: cardW, height: cardH,
              marginLeft: -cardW / 2, marginTop: -cardH / 2,
              transform: n < 2 ? 'none' : `rotateY(${i * step}deg) translateZ(${dims.r}px)`,
            }}>
            <div ref={el => { innerRefs.current[i] = el }} className="ring3d-inner"
              style={{ width: '100%', height: '100%' }}>
              {renderItem(item, i)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
