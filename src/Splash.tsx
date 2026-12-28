import { useEffect, useState } from 'react'

function brand(): { color?: string; name?: string; logo?: string } | null {
  try {
    const b: unknown = JSON.parse(localStorage.getItem('brand-v1') || 'null')
    return b && typeof b === 'object' ? (b as { color?: string; name?: string; logo?: string }) : null
  } catch { return null }
}

const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'

// সময়রেখা (মিলিসেকেন্ড) — ধীরে: অক্ষর সাজানো → ৩-৪টি প্রজাপতি → স্বাগতম → খোলা
const MIN_SHOW = 5000  // পুরো ধারাটা শেষ হতে প্রায় ৫ সেকেন্ড
const SEEN_SHOW = 2600 // একই সেশনে আবার এলে একটু ছোট, তবু পুরো ধারাটাই দেখা যাবে
const HARD = 9000      // যাই হোক, এর বেশি আটকে রাখব না

// বাংলা যুক্তাক্ষর ভাঙবে না — গ্রাফিম ধরে ধরে ভাগ করা
function graphemes(s: string): string[] {
  try {
    const seg = new (Intl as any).Segmenter('bn', { granularity: 'grapheme' })
    return Array.from(seg.segment(s), (x: any) => x.segment)
  } catch { return Array.from(s) }
}

export default function Splash({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show')
  const [b] = useState(brand)
  // একই সেশনে দ্বিতীয়বার এলে শুধু ছোট স্বাগতম
  const [seen] = useState(() => {
    try { return sessionStorage.getItem('sp-seen') === '1' } catch { return false }
  })
  const [minDone, setMinDone] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), seen ? SEEN_SHOW : MIN_SHOW)
    return () => clearTimeout(t)
  }, [])

  // তৈরি হলে ও ন্যূনতম সময় পার হলে বিদায়
  useEffect(() => {
    if (!minDone || !ready || phase !== 'show') return
    try { sessionStorage.setItem('sp-seen', '1') } catch {}
    const t = setTimeout(() => setPhase('fade'), seen ? 500 : 250)
    return () => clearTimeout(t)
  }, [minDone, ready])

  useEffect(() => {
    const m = setTimeout(() => setPhase(p => (p === 'show' ? 'fade' : p)), HARD)
    return () => clearTimeout(m)
  }, [])

  useEffect(() => {
    if (phase !== 'fade') return
    const c = setTimeout(() => setPhase('gone'), 500)
    return () => clearTimeout(c)
  }, [phase])

  if (phase === 'gone') return null

  const color = b?.color || '#6349EB'
  const name = b?.name || 'মানবসেবা ফাউন্ডেশন'
  const words = name.split(' ').map(w => graphemes(w)).filter(w => w.length)
  const letterList: { ch: string; w: number; j: number; gi: number }[] = []
  words.forEach((g, w) => g.forEach((ch, j) => letterList.push({ ch, w, j, gi: letterList.length })))
  const lStep = seen ? 0.075 : 0.19
  const lBase = seen ? 0.1 : 0.3
  const lDur = seen ? 0.5 : 0.9
  const nameDone = lBase + letterList.length * lStep + lDur
  const flyStart = Math.max(lBase + 0.2, nameDone - 0.55)
  const flyDur = seen ? 0.8 : 1.15
  // শেষ প্রজাপতি বসার পর স্বাগতম ওঠে
  const welcomeAt = flyStart + flyDur + 3 * 0.28 + 0.1

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center text-white overflow-hidden px-6"
      style={{
        background:
          'radial-gradient(720px 420px at 85% -10%, rgba(99,73,235,.38), transparent 60%),' +
          'radial-gradient(820px 520px at -10% 110%, rgba(175,80,255,.24), transparent 55%),' +
          'linear-gradient(165deg, #1D1238 0%, #0D0819 58%, #070510 100%)',
        opacity: phase === 'fade' ? 0 : 1,
        transition: 'opacity .5s ease',
        pointerEvents: phase === 'fade' ? 'none' : 'auto',
      }}
    >
      <style>{`
        @keyframes spx-ring-spin{to{transform:rotate(360deg)}}
        @keyframes spx-pulse{0%{transform:scale(1);opacity:.55}70%{transform:scale(1.45);opacity:0}100%{transform:scale(1.45);opacity:0}}
        @keyframes spx-heart{0%,100%{transform:scale(1)}25%{transform:scale(1.14)}45%{transform:scale(.96)}60%{transform:scale(1.08)}}
        @keyframes spx-rise{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:none}}
        @keyframes spx-fill{0%{transform:scaleX(0)}55%{transform:scaleX(.72)}100%{transform:scaleX(.94)}}
        @keyframes spx-shine{to{background-position:-200% 0}}
        @keyframes spx-glow{0%,100%{opacity:.5}50%{opacity:.95}}
        @keyframes spx-letter{0%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--rot)) scale(.55);filter:blur(4px)}55%{opacity:1;filter:blur(0)}100%{opacity:1;transform:none;filter:blur(0)}}
        @keyframes spx-fly{0%{transform:translate(42vw,-36vh) rotate(26deg) scale(.65);opacity:0}12%{opacity:1}48%{transform:translate(96px,-74px) rotate(-12deg) scale(.95)}72%{transform:translate(30px,-20px) rotate(7deg) scale(1)}88%{transform:translate(6px,-5px) rotate(-3deg)}100%{transform:translate(0,0) rotate(0deg) scale(1);opacity:1}}
        @keyframes spx-fly2{0%{transform:translate(-46vw,-30vh) rotate(-24deg) scale(.6);opacity:0}12%{opacity:1}50%{transform:translate(-80px,-60px) rotate(10deg) scale(.9)}78%{transform:translate(-18px,-12px) rotate(-6deg) scale(1)}100%{transform:translate(0,0) rotate(0deg) scale(1);opacity:1}}
        @keyframes spx-fly3{0%{transform:translate(-36vw,38vh) rotate(-18deg) scale(.6);opacity:0}12%{opacity:1}52%{transform:translate(-50px,60px) rotate(12deg) scale(.92)}80%{transform:translate(-10px,14px) rotate(-5deg) scale(1)}100%{transform:translate(0,0) rotate(0deg) scale(1);opacity:1}}
        @keyframes spx-fly4{0%{transform:translate(46vw,32vh) rotate(20deg) scale(.6);opacity:0}12%{opacity:1}50%{transform:translate(70px,50px) rotate(-11deg) scale(.92)}80%{transform:translate(14px,10px) rotate(5deg) scale(1)}100%{transform:translate(0,0) rotate(0deg) scale(1);opacity:1}}
        @keyframes spx-flap{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.45)}}
        @keyframes spx-flap-slow{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.78)}}
        @keyframes spx-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}
        .spx-a{animation-fill-mode:both}
        @media (prefers-reduced-motion:reduce){.spx-a{animation:none !important}}
      `}</style>

      {/* নরম ভাসমান আভা */}
      <div className="spx-a absolute rounded-full pointer-events-none"
        style={{ width: 340, height: 340, right: -110, top: -120, background: 'radial-gradient(circle, rgba(99,73,235,.35), transparent 65%)', filter: 'blur(24px)', animation: 'spx-glow 5s ease-in-out infinite' }} />
      <div className="spx-a absolute rounded-full pointer-events-none"
        style={{ width: 380, height: 380, left: -130, bottom: -140, background: 'radial-gradient(circle, rgba(175,80,255,.26), transparent 65%)', filter: 'blur(26px)', animation: 'spx-glow 6.5s ease-in-out infinite' }} />

      {/* লোগো — ঘূর্ণায়মান রিং ও পালসসহ */}
      <div className="spx-a relative w-[118px] h-[118px] flex items-center justify-center"
        style={{ animation: 'spx-rise .7s cubic-bezier(.22,1,.36,1) both' }}>
        <span className="spx-a absolute inset-0 rounded-[34px] pointer-events-none"
          style={{ border: '2px solid rgba(169,143,255,.5)', animation: 'spx-pulse 2.6s ease-out infinite' }} />
        <span className="absolute inset-0 rounded-[34px]"
          style={{
            background: `conic-gradient(from 0deg, transparent 0%, ${color} 30%, #AF50FF 48%, transparent 68%)`,
            animation: 'spx-ring-spin 2.8s linear infinite',
            opacity: .9,
          }} />
        <span className="absolute rounded-[30px] bg-white flex items-center justify-center overflow-hidden"
          style={{ inset: 5, boxShadow: '0 22px 40px -14px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.9)' }}>
          {b?.logo ? (
            <img src={b.logo} className="w-full h-full object-cover" alt="" />
          ) : (
            <svg viewBox="0 0 24 24" className="spx-a w-12 h-12" fill="#E11D63"
              style={{ animation: 'spx-heart 1.6s ease-in-out infinite' }}>
              <path d={HEART} />
            </svg>
          )}
        </span>
      </div>

      {/* নাম — অক্ষরগুলো এক এক করে উড়ে এসে জোড়া লাগে, শেষে প্রজাপতি এসে বসে */}
      <div className="relative mt-7">
        <h1 aria-label={name}
          className="text-[27px] sm:text-[32px] font-extrabold tracking-tight text-center leading-tight"
          style={{ textShadow: '0 2px 0 rgba(0,0,0,.25), 0 12px 26px rgba(0,0,0,.45)' }}>
          {letterList.map(({ ch, w, j, gi }) => {
            // অক্ষরগুলো এক এক করে চারদিক থেকে আসে — বাম, উপর, ডান, নিচ — পালাক্রমে
            const dir = gi % 4
            const dx = dir === 0 ? -(120 + j * 14) : dir === 2 ? 120 + j * 10 : 0
            const dy = dir === 1 ? -(125 + j * 8) : dir === 3 ? 118 : 0
            const rot = dir === 0 ? -9 : dir === 1 ? 12 : dir === 2 ? 9 : -12
            return (
              <span key={gi} className="inline">
                {gi > 0 && letterList[gi - 1].w !== w && <span className="inline-block" style={{ width: '.38em' }} />}
                <span aria-hidden="true" className="spx-a inline-block"
                  style={{
                    ['--dx' as any]: `${dx}px`,
                    ['--dy' as any]: `${dy}px`,
                    ['--rot' as any]: `${rot}deg`,
                    animation: `spx-letter ${lDur}s cubic-bezier(.22,1,.36,1) ${lBase + gi * lStep}s both`,
                  }}>
                  {ch}
                </span>
              </span>
            )
          })}
        </h1>

        {/* প্রজাপতিগুলো — চারদিক থেকে উড়ে এসে নামের চারপাশে বসে */}
        {[
          { anim: 'spx-fly', pos: { right: -16, top: -30 }, size: 46, delay: 0 },
          { anim: 'spx-fly2', pos: { left: -14, top: -26 }, size: 38, delay: 0.28 },
          { anim: 'spx-fly3', pos: { left: '36%', bottom: -26 }, size: 34, delay: 0.56 },
          { anim: 'spx-fly4', pos: { right: 4, top: 30 }, size: 36, delay: 0.84 },
        ].map((bf, bi) => (
          <span key={bi} className="spx-a absolute pointer-events-none" aria-hidden="true"
            style={{ ...bf.pos, width: bf.size, height: bf.size * 0.78, animation: `${bf.anim} ${flyDur}s cubic-bezier(.3,.6,.4,1) ${flyStart + bf.delay}s both` }}>
            <span className="spx-a block w-full h-full" style={{ animation: `spx-bob 2.6s ease-in-out ${flyStart + bf.delay + flyDur}s infinite` }}>
              <svg viewBox="0 0 64 48" className="w-full h-full" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.4))' }}>
                <defs>
                  <linearGradient id={`spxWg${bi}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#C77DFF" />
                    <stop offset="55%" stopColor="#AF50FF" />
                    <stop offset="100%" stopColor="#F472A0" />
                  </linearGradient>
                </defs>
                <g className="spx-a" style={{ transformBox: 'fill-box', transformOrigin: 'right center', animation: `spx-flap .34s ease-in-out ${flyStart + bf.delay}s 6, spx-flap-slow 1.6s ease-in-out ${flyStart + bf.delay + flyDur}s infinite` }}>
                  <path d="M30 19 C15 2 2 7 4 17 C5.5 25.5 17 26.5 30 23 Z" fill={`url(#spxWg${bi})`} />
                  <path d="M30 25.5 C18 25 8.5 31.5 12 38.5 C15 44 26.5 40 30 30.5 Z" fill={`url(#spxWg${bi})`} opacity=".85" />
                  <circle cx="13" cy="15" r="2.2" fill="#FFE3F1" opacity=".9" />
                  <circle cx="18" cy="33" r="1.7" fill="#FFE3F1" opacity=".85" />
                </g>
                <g className="spx-a" style={{ transformBox: 'fill-box', transformOrigin: 'left center', animation: `spx-flap .34s ease-in-out ${flyStart + bf.delay}s 6, spx-flap-slow 1.6s ease-in-out ${flyStart + bf.delay + flyDur}s infinite` }}>
                  <path d="M34 19 C49 2 62 7 60 17 C58.5 25.5 47 26.5 34 23 Z" fill={`url(#spxWg${bi})`} />
                  <path d="M34 25.5 C46 25 55.5 31.5 52 38.5 C49 44 37.5 40 34 30.5 Z" fill={`url(#spxWg${bi})`} opacity=".85" />
                  <circle cx="51" cy="15" r="2.2" fill="#FFE3F1" opacity=".9" />
                  <circle cx="46" cy="33" r="1.7" fill="#FFE3F1" opacity=".85" />
                </g>
                <path d="M30.5 12 C29 7 26 4.5 23.5 3.5 M33.5 12 C35 7 38 4.5 40.5 3.5" stroke="#2A1150" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                <ellipse cx="32" cy="24" rx="3.1" ry="10.5" fill="#2A1150" />
                <circle cx="32" cy="12.5" r="3.4" fill="#2A1150" />
              </svg>
            </span>
          </span>
        ))}
      </div>

      <p className="spx-a text-sm font-semibold tracking-wide mt-2.5 text-center"
        style={{ color: '#C9BDFF', animation: `spx-rise .7s cubic-bezier(.22,1,.36,1) ${nameDone + 0.1}s both` }}>
        মানুষের পাশে, মানবতার পাশে
      </p>

      {/* স্বাগতম — নাম সাজানো শেষ হলে ফুটে ওঠে */}
      <div className="spx-a flex items-center gap-3 mt-4" aria-hidden="true"
        style={{ animation: `spx-rise .8s cubic-bezier(.22,1,.36,1) ${welcomeAt}s both` }}>
        <span className="block h-px w-9" style={{ background: 'linear-gradient(90deg, transparent, #F5C86B)' }} />
        <span className="text-[16px] font-extrabold tracking-[.22em]"
          style={{ background: 'linear-gradient(90deg, #FFD98A, #F472A0, #C77DFF)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
          স্বাগতম
        </span>
        <span className="block h-px w-9" style={{ background: 'linear-gradient(90deg, #F5C86B, transparent)' }} />
      </div>

      {/* পালসিং হার্ট লোডার */}
      <div className="spx-a flex items-center gap-2 mt-7" style={{ animation: 'spx-rise .7s ease .36s both' }}>
        <svg viewBox="0 0 24 24" className="spx-a w-4 h-4" fill="#F472A0"
          style={{ animation: 'spx-heart 1.6s ease-in-out infinite' }}>
          <path d={HEART} />
        </svg>
        <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,.65)' }}>লোড হচ্ছে</span>
        <svg viewBox="0 0 24 24" className="spx-a w-4 h-4" fill="#F472A0"
          style={{ animation: 'spx-heart 1.6s ease-in-out .3s infinite' }}>
          <path d={HEART} />
        </svg>
      </div>

      {/* সরু প্রগ্রেস শিমার */}
      <div className="spx-a w-44 h-[5px] rounded-full overflow-hidden relative mt-4"
        style={{ background: 'rgba(255,255,255,.14)', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.3)', animation: 'spx-rise .7s ease .44s both' }}>
        <div className="h-full w-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, #6349EB, #AF50FF, #C77DFF)',
            backgroundSize: '200% 100%',
            transformOrigin: 'left',
            animation: `spx-fill ${seen ? SEEN_SHOW : MIN_SHOW}ms cubic-bezier(.25,.6,.35,1) both, spx-shine 1.3s linear infinite`,
          }} />
      </div>
    </div>
  )
}
