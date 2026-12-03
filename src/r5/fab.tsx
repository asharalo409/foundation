import { useState } from 'react'
import { Heart, Megaphone, MoonStar, Plus, ShieldCheck, Users, Wrench } from 'lucide-react'

/* দ্রুত মেনু (FAB) — খুললে শুধু ছোট ছোট পিল-বাটন ভেসে ওঠে;
   পেছনে হালকা স্বচ্ছ আঁধারি পর্দা (রঙিন প্যানেল নয়), চাপ দিলে বন্ধ। */
export default function QuickFab({ go, onDonate, color, isAdmin }: { go: (tab: any) => void; onDonate: () => void; color: string; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false)
  const act = (fn: () => void) => { fn(); setOpen(false) }

  const items: { label: string; icon: any; fn: () => void }[] = [
    { label: 'দান করুন', icon: Heart, fn: onDonate },
    { label: 'নোটিশ', icon: Megaphone, fn: () => go('notices') },
    { label: 'সদস্য মণ্ডলী', icon: Users, fn: () => go('members') },
    { label: 'টুলস', icon: Wrench, fn: () => go('tools') },
    { label: 'ইসলামিক কর্নার', icon: MoonStar, fn: () => go('islamic') },
    ...(isAdmin ? [{ label: 'অ্যাডমিন', icon: ShieldCheck, fn: () => go('admin') }] : []),
  ]

  return (
    <>
      {open && (
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 44,
            background: 'rgba(13, 8, 28, 0.28)',
            backdropFilter: 'blur(2px)',
            WebkitBackdropFilter: 'blur(2px)',
          }}
        />
      )}
      <div style={{ position: 'fixed', right: 16, bottom: 104, zIndex: 45 }} className="flex flex-col items-end gap-2">
        {open && items.map((it, i) => {
          const Icon = it.icon
          return (
            <button
              key={it.label}
              type="button"
              aria-label={it.label}
              onClick={() => act(it.fn)}
              className="flex items-center gap-2 rounded-full bg-white pl-3 pr-3.5 py-2 shadow-lg border border-slate-200/80 text-slate-700"
              style={{
                opacity: open ? 1 : 0,
                transform: open ? 'translateY(0) scale(1)' : 'translateY(8px) scale(0.9)',
                transition: `opacity .18s ease ${i * 35}ms, transform .18s ease ${i * 35}ms`,
              }}
            >
              <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: `${color}1a`, color }}>
                <Icon size={15} />
              </span>
              <span className="text-xs font-bold whitespace-nowrap">{it.label}</span>
            </button>
          )
        })}
        <button type="button" aria-label={open ? 'দ্রুত মেনু বন্ধ করুন' : 'দ্রুত মেনু খুলুন'} aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="rounded-full text-white shadow-lg flex items-center justify-center"
          style={{ width: 56, height: 56, background: `linear-gradient(150deg, ${color}, ${color}CC)` }}>
          <Plus size={26} style={{ transform: open ? 'rotate(45deg)' : 'rotate(0deg)', transition: 'transform .2s ease' }} />
        </button>
      </div>
    </>
  )
}
