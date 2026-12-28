import { useEffect, useRef, useState } from 'react'

type Slide = { img?: string; title: string; sub?: string; kind: 'image' | 'notice'; grad?: string }

export default function HeroSlider({ supabase, settings, color, onNav }: any) {
  // কভার ছবি settings থেকেই সঙ্গে সঙ্গে বসে — গ্যালারি/জরুরি ঘোষণার
  // ডাটাবেস কুয়েরি শেষ হওয়ার অপেক্ষা করে না (আগে এটাই দেরির মূল কারণ ছিল)।
  const coverSlide = (): Slide[] =>
    settings?.cover_url
      ? [{ img: settings.cover_url, title: settings.org_name || '', sub: settings.slogan || '', kind: 'image' }]
      : []
  const [slides, setSlides] = useState<Slide[]>(coverSlide)
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = useRef<number | null>(null)
  const resumeTimer = useRef<any>(null)
  const accent = color || settings?.theme_color || '#6349EB'

  useEffect(() => {
    let alive = true
    // কভার ছবি সবার আগে নামতে শুরু করুক
    if (settings?.cover_url && typeof document !== 'undefined') {
      const l = document.createElement('link')
      l.rel = 'preload'; l.as = 'image'; l.href = settings.cover_url
      ;(l as any).fetchPriority = 'high'
      document.head.appendChild(l)
    }
    // settings পরে এলে কভারটা তখনই সামনে বসিয়ে দাও, কুয়েরির অপেক্ষা ছাড়া
    setSlides(prev => {
      const cover = coverSlide()
      if (!cover.length) return prev
      const rest = prev.filter(s => s.img !== cover[0].img)
      return [...cover, ...rest]
    })
    ;(async () => {
      const out: Slide[] = [...coverSlide()]
      // দুই কুয়েরি একসাথে (আগে একটার পর একটা চলত), কভারকে আটকায় না
      const [gal, urg] = await Promise.all([
        supabase.from('notices').select('*').eq('kind', 'gallery').not('media_url', 'is', null).order('created_at', { ascending: false }).limit(5).then((r: any) => r, () => ({})),
        supabase.from('notices').select('*').eq('is_urgent', true).order('created_at', { ascending: false }).limit(1).then((r: any) => r, () => ({})),
      ])
      for (const n of gal?.data || []) out.push({ img: n.media_url, title: n.title || '', sub: n.body ? String(n.body).slice(0, 60) : '', kind: 'image' })
      const u = urg?.data?.[0]
      if (u) out.push({ title: u.title || '', sub: 'জরুরি ঘোষণা', kind: 'notice', grad: `linear-gradient(140deg,#7f1d1d,#dc2626 55%,${accent})` })
      if (alive) setSlides(out)
    })()
    return () => { alive = false }
  }, [supabase, settings?.cover_url])

  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (paused || reduced || slides.length < 2) return
    const t = setInterval(() => setIdx(i => (i + 1) % slides.length), 5500)
    return () => clearInterval(t)
  }, [paused, reduced, slides.length])
  useEffect(() => () => { if (resumeTimer.current) clearTimeout(resumeTimer.current) }, [])

  if (slides.length === 0) return null
  const goTo = (n: number) => setIdx(((n % slides.length) + slides.length) % slides.length)

  return (
    <div className="relative rounded-[24px] overflow-hidden h-52 sm:h-64 select-none"
      onTouchStart={e => { touchX.current = e.touches[0].clientX; setPaused(true) }}
      onTouchEnd={e => {
        const x = touchX.current; touchX.current = null
        if (x != null) {
          const d = e.changedTouches[0].clientX - x
          if (d > 40) goTo(idx - 1); else if (d < -40) goTo(idx + 1)
        }
        if (resumeTimer.current) clearTimeout(resumeTimer.current)
        resumeTimer.current = setTimeout(() => setPaused(false), 8000)
      }}>
      {slides.map((s, i) => (
        <div key={i} className="absolute inset-0 transition-opacity duration-700 cursor-pointer"
          style={{ opacity: i === idx ? 1 : 0, pointerEvents: i === idx ? 'auto' : 'none', background: s.grad || '#1b1440' }}
          onClick={() => onNav?.(s.kind === 'notice' ? 'notices' : 'gallery')}>
          {s.img && <img src={s.img} alt="" className="blur-up absolute inset-0 w-full h-full object-cover"
            loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'low'} decoding="async"
            onLoad={e => (e.currentTarget as HTMLImageElement).classList.add('loaded')} />}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(10,5,30,.72), rgba(10,5,30,.08) 55%, transparent)' }} />
          <div className="absolute left-3 right-3 bottom-3 sm:left-4 sm:bottom-4">
            <div className="pl-glass inline-block max-w-full rounded-2xl px-3.5 py-2.5">
              {s.sub === 'জরুরি ঘোষণা' && <span className="pl-badge pl-badge-red mb-1">জরুরি ঘোষণা</span>}
              <p className="font-extrabold text-slate-900 leading-snug truncate">{s.title}</p>
              {s.sub && s.sub !== 'জরুরি ঘোষণা' && <p className="text-[11px] text-slate-600 truncate">{s.sub}</p>}
            </div>
          </div>
        </div>
      ))}
      {slides.length > 1 && (
        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex gap-1.5 z-10">
          {slides.map((_, i) => (
            <button key={i} aria-label={`স্লাইড ${i + 1}`} onClick={e => { e.stopPropagation(); goTo(i) }}
              className="h-1.5 rounded-full bg-white transition-all duration-300"
              style={{ width: i === idx ? 22 : 7, opacity: i === idx ? 1 : 0.55 }} />
          ))}
        </div>
      )}
    </div>
  )
}
