import { useEffect, useRef, useState } from 'react'

/* ধাপে ধাপে সাজানো ডিজাইন — নম্বরযুক্ত ধাপ মার্কার, পাশে সংযোগ রেল,
   স্ক্রল করলে ধাপ অনুযায়ী সেকশন জোড়া লাগে/ভেসে ওঠে।
   সব অ্যানিমেশন transform/opacity দিয়ে। */

export const bnDigit = (n: number) => n.toLocaleString('bn-BD')

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function StepsStyle() {
  return (
    <style>{`
.step-sec{position:relative}
.step-line{position:absolute;left:19px;top:22px;bottom:-1.6rem;width:2px;border-radius:99px;z-index:0;opacity:.38;background:linear-gradient(180deg,var(--step-c,#AF50FF),color-mix(in srgb,var(--step-c,#AF50FF) 28%,transparent))}
.step-sec.is-last .step-line{display:none}
.step-disc{width:40px;height:40px;border-radius:999px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:17px;flex-shrink:0;position:relative;z-index:1;background:linear-gradient(150deg,var(--step-c,#AF50FF),color-mix(in srgb,var(--step-c,#AF50FF) 70%,#150A26));box-shadow:0 8px 18px -6px var(--step-c,#AF50FF),inset 0 1.5px 0 rgba(255,255,255,.5),0 0 0 4px color-mix(in srgb,var(--step-c,#AF50FF) 13%,transparent);transform:scale(.72);transition:transform .5s cubic-bezier(.34,1.45,.4,1)}
.step-sec.on .step-disc{transform:scale(1)}
.step-body{opacity:0;transform:translateY(24px);transition:opacity .55s ease,transform .6s cubic-bezier(.2,.8,.2,1)}
.step-sec.on .step-body{opacity:1;transform:none}
.step-lite .step-line{left:14px;top:16px;bottom:-1.6rem}
.step-lite .step-disc{width:30px;height:30px;font-size:13.5px}
@media (prefers-reduced-motion:reduce){.step-body{opacity:1;transform:none;transition:none}.step-disc{transform:none;transition:none}}
`}</style>
  )
}

export function StepSection({ n, title, sub, color = '#AF50FF', last = false, lite = false, hideHead = false, children }: any) {
  const ref = useRef<HTMLElement>(null)
  const [on, setOn] = useState(
    () => reducedMotion() || typeof IntersectionObserver === 'undefined'
  )
  useEffect(() => {
    if (on || !ref.current) return
    const io = new IntersectionObserver(
      es => {
        if (es.some(e => e.isIntersecting)) { setOn(true); io.disconnect() }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.01 }
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on])

  return (
    <section
      ref={ref}
      data-step-sec={n}
      className={'step-sec scroll-mt-32' + (on ? ' on' : '') + (last ? ' is-last' : '') + (lite ? ' step-lite' : '')}
      style={{ ['--step-c' as any]: color }}
    >
      <span className="step-line" aria-hidden="true" />
      {!hideHead && (
      <div className="relative z-[1] flex items-center gap-3 pb-4">
        <span className="step-disc">{bnDigit(n)}</span>
        <div className="min-w-0">
          <span
            className="pl-badge"
            style={{ color, borderColor: color + '55', background: color + '14' }}
          >
            ধাপ {bnDigit(n)}
          </span>
          <h2 className={(lite ? 'text-lg' : 'text-[22px]') + ' font-extrabold tracking-tight text-slate-900 leading-tight mt-1'}>
            {title}
          </h2>
          {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
        </div>
      </div>
      )}
      <div className={'step-body relative z-[1] ' + (lite ? 'space-y-4' : 'space-y-5')}>
        {children}
      </div>
    </section>
  )
}
