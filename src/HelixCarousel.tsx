import { useEffect, useRef } from 'react'

/* পূর্ণ-স্ক্রিন উল্লম্ব হেলিক্স (সর্পিল) ক্যারোসেল —
   কার্ডগুলো একটি উল্লম্ব অক্ষের চারদিকে সর্পিলে সাজানো; পুরো হেলিক্স
   অবিরাম ঘোরে এবং প্রতিটি কার্ড নিচ থেকে ঢুকে পেঁচিয়ে উপরে উঠে
   ওপর দিয়ে বেরিয়ে যায় (নিরবচ্ছিন্ন লুপ)। সামনের কার্ড বড় ও
   স্পষ্ট, পেছনেরগুলো ম্লান। টেনে ঘোরানো যায় (জড়তা/ইনার্শিয়াসহ)।
   transform/opacity ছাড়া কিছু বদলায় না; ট্যাব লুকালে থামে;
   prefers-reduced-motion হলে স্থির গ্রিড-ঝলক। */

export type HelixItem = {
  id: string
  name: string
  sub: string
  img: string | null
  ini: string
  hue: number
}

const TURNS = 2 // পুরো উচ্চতায় সর্পিলের প্যাঁচের সংখ্যা
const BASE_SPEED = 0.011 // প্রতি সেকেন্ডে ফেজ অগ্রগতি (লুপের ভগ্নাংশ)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/* প্রান্তে মসৃণ ফেড — লুপের সিম আড়াল করে */
const edgeFade = (u: number) => {
  const e = 0.14
  return clamp01(u / e) * clamp01((1 - u) / e)
}

export default function HelixCarousel({
  items,
  onOpen,
}: {
  items: HelixItem[]
  onOpen: (id: string) => void
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const stateRef = useRef({ phase: 0, vel: 0, dragging: false, lastX: 0, lastY: 0, downX: 0, downY: 0, moved: false })
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) { last = t; return }
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      const s = stateRef.current
      const list = itemsRef.current
      const N = list.length
      if (!N) return
      if (!s.dragging && !reduced) {
        s.phase += BASE_SPEED * dt + s.vel * dt
        s.vel *= Math.pow(0.12, dt) // জড়তা ধীরে মিলিয়ে যায়
        if (Math.abs(s.vel) < 0.0005) s.vel = 0
      }
      const W = wrap.clientWidth
      const H = wrap.clientHeight
      const radius = Math.max(90, Math.min(170, W * 0.36))
      for (let i = 0; i < N; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        const u = ((i / N + s.phase) % 1 + 1) % 1 // 0..1 — নিচ থেকে ওপরে
        const y = (0.5 - u) * H * 0.92
        const a = u * 360 * TURNS
        const rad = (a * Math.PI) / 180
        const front = Math.cos(rad) // 1 = একদম সামনে
        const fade = edgeFade(u)
        const op = fade * (0.25 + 0.75 * clamp01((front + 1) / 2))
        const sc = 0.72 + 0.38 * clamp01((front + 1) / 2)
        el.style.transform =
          `translate(-50%,-50%) translateY(${y.toFixed(1)}px) rotateY(${a.toFixed(1)}deg) translateZ(${radius}px) scale(${sc.toFixed(3)})`
        el.style.opacity = op.toFixed(3)
        el.style.zIndex = String(100 + Math.round(front * 50))
        el.style.pointerEvents = op > 0.45 && front > 0.2 ? 'auto' : 'none'
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const s = stateRef.current
  const onDown = (e: React.PointerEvent) => {
    s.dragging = true
    s.moved = false
    s.lastX = e.clientX
    s.lastY = e.clientY
    s.downX = e.clientX
    s.downY = e.clientY
    s.vel = 0
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!s.dragging) return
    const wrap = wrapRef.current
    if (!wrap) return
    const dx = e.clientX - s.lastX
    const dy = e.clientY - s.lastY
    s.lastX = e.clientX
    s.lastY = e.clientY
    if (Math.abs(e.clientX - s.downX) + Math.abs(e.clientY - s.downY) > 6) s.moved = true
    const H = Math.max(240, wrap.clientHeight)
    /* touch-action: pan-y — উল্লম্ব টানে পেজ স্ক্রল হয় (ব্রাউজার নেয়),
       আনুভূমিক টানেই হেলিক্স ঘোরে; dy শুধু ছোট কর্ণ-টানের জন্য রাখা */
    const dPhase = (-dy / (H * 0.92)) + dx / (Math.max(200, wrap.clientWidth) * 2.2)
    s.phase += dPhase
    s.vel = dPhase * 60
  }
  const onUp = (e: React.PointerEvent) => {
    const wasDrag = s.moved
    s.dragging = false
    if (!wasDrag) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hidx]') as HTMLElement | null
      const id = el?.dataset?.hidx
      if (id) onOpen(id)
    }
  }

  if (items.length === 0) return null

  return (
    <div
      ref={wrapRef}
      className="relative w-full overflow-hidden select-none"
      style={{ height: 'min(76vh, 640px)', perspective: '1100px', touchAction: 'pan-y' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { s.dragging = false }}
    >
      <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
        {items.map((m, i) => (
          <div
            key={m.id}
            ref={el => { cardRefs.current[i] = el }}
            data-hidx={m.id}
            className="absolute left-1/2 top-1/2 w-[132px] cursor-pointer"
            style={{ transformStyle: 'preserve-3d', willChange: 'transform,opacity' }}
          >
            <div className="rounded-3xl overflow-hidden shadow-2xl ring-1 ring-black/10 bg-white">
              {m.img ? (
                <img src={m.img} alt={m.name} className="w-full h-[104px] object-cover pointer-events-none" draggable={false} />
              ) : (
                <div
                  className="w-full h-[104px] flex items-center justify-center text-white text-4xl font-black pointer-events-none"
                  style={{ background: `linear-gradient(140deg, hsl(${m.hue} 75% 58%), hsl(${(m.hue + 40) % 360} 70% 42%))` }}
                >
                  {m.ini}
                </div>
              )}
              <div className="px-2.5 py-2 text-center pointer-events-none">
                <p className="text-[12px] font-extrabold leading-tight truncate">{m.name}</p>
                <p className="text-[10px] text-gray-500 truncate">{m.sub}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* ওপর-নিচের নরম ফেড — কার্ড ঢোকা/বেরোনো মসৃণ দেখায় */}
      <div className="absolute inset-x-0 top-0 h-16 pointer-events-none bg-gradient-to-b from-white/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-16 pointer-events-none bg-gradient-to-t from-white/70 to-transparent" />
    </div>
  )
}
