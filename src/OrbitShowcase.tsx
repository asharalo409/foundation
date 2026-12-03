import {
  Heart, Droplet, Users, FolderKanban, BookOpen, GraduationCap, Stethoscope, Sparkles,
} from 'lucide-react'
import { Ic } from './UI'

/* ঘূর্ণায়মান 3D অরবিট শোকেস — গ্যালারি ছবি থাকলে ছবির কার্ড,
   না থাকলে ফাউন্ডেশনের ফিচার কার্ড ঘোরে। Pure CSS 3D, কোনো লাইব্রেরি নয়। */

const FEATURES: [any, string, string, string][] = [
  [Heart, 'দান ও সহায়তা', 'অসহায়ের পাশে', 'linear-gradient(155deg,#C77DFF,#AF50FF 60%,#9B30E8)'],
  [Droplet, 'রক্তদান', 'জরুরি রক্তের ব্যবস্থা', 'linear-gradient(155deg,#f87171,#dc2626 60%,#991b1b)'],
  [Users, 'সদস্য পরিবার', 'একসাথে এগিয়ে চলা', 'linear-gradient(155deg,#a78bfa,#7c3aed 60%,#5b21b6)'],
  [FolderKanban, 'প্রকল্প', 'চলমান কার্যক্রম', 'linear-gradient(155deg,#fbbf24,#d97706 60%,#92400e)'],
  [BookOpen, 'ইসলামিক কর্নার', 'কুরআন, হাদিস, সালাত', 'linear-gradient(155deg,#38bdf8,#0284c7 60%,#075985)'],
  [GraduationCap, 'শিক্ষা সহায়তা', 'শিক্ষার্থীদের পাশে', 'linear-gradient(155deg,#34d399,#059669 60%,#065f46)'],
  [Stethoscope, 'চিকিৎসা সহায়তা', 'স্বাস্থ্যসেবায় এগিয়ে', 'linear-gradient(155deg,#f472b6,#db2777 60%,#9d174d)'],
  [Sparkles, 'স্বেচ্ছাসেবা', 'মানবতার সেবায়', 'linear-gradient(155deg,#facc15,#ca8a04 60%,#854d0e)'],
]

export default function OrbitShowcase({ photos = [], color = '#AF50FF', compact = false }: {
  photos?: { src: string; title?: string }[]
  color?: string
  compact?: boolean
}) {
  const pics = (photos || []).filter(p => p && p.src).slice(0, 8)
  const usePhotos = pics.length >= 4
  const n = usePhotos ? pics.length : FEATURES.length

  return (
    <div className={'orbit-stage' + (compact ? ' orbit-compact' : '')} role="img"
      aria-label="ফাউন্ডেশনের কার্যক্রমের ঘূর্ণায়মান 3D শোকেস">
      <div className="orbit-floor" />
      <div className="orbit-ring">
        {usePhotos
          ? pics.map((p, i) => (
              <div key={i} className="orbit-card" style={{ ['--a' as any]: (i * 360) / n + 'deg', background: '#0b3d24' }}>
                <img src={p.src} alt={p.title || ''} className="absolute inset-0 w-full h-full object-cover" />
                {p.title && (
                  <p className="absolute inset-x-0 bottom-0 z-[2] px-2 pb-2 pt-6 text-[11px] font-bold text-white leading-tight"
                    style={{ background: 'linear-gradient(180deg, transparent, rgba(0,0,0,.72))' }}>
                    {p.title}
                  </p>
                )}
              </div>
            ))
          : FEATURES.map(([Icon, title, sub, bg], i) => (
              <div key={title} className="orbit-card flex flex-col items-center justify-center gap-1.5 px-2 text-center text-white"
                style={{ ['--a' as any]: (i * 360) / n + 'deg', background: bg }}>
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center"
                  style={{ background: 'rgba(255,255,255,.2)', boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,.55), 0 8px 14px -6px rgba(0,0,0,.45)' }}>
                  <Icon className="w-6 h-6 relative" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.4))' }} />
                </span>
                <p className="font-extrabold text-[13px] leading-tight" style={{ textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>{title}</p>
                <p className="text-[10px] opacity-85 leading-tight">{sub}</p>
              </div>
            ))}
      </div>
      {/* মাঝখানের ভাসমান হৃদয় মেডেলিয়ন */}
      <div className="orbit-core">
        <span className="prem-float flex items-center justify-center rounded-full text-white"
          style={{
            width: compact ? 52 : 62, height: compact ? 52 : 62,
            background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,.75), ${color} 52%, #052e1b)`,
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,.7), inset 0 -10px 18px rgba(0,0,0,.35), 0 20px 34px -10px rgba(5,40,22,.65)',
            border: '1.5px solid rgba(255,255,255,.55)',
          }}>
          <Ic i={Heart} s={compact ? 24 : 28} className="relative" />
        </span>
      </div>
    </div>
  )
}
