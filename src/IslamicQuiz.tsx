import { useMemo, useState } from 'react'
import { Check, X, RotateCcw, Trophy } from 'lucide-react'
import { bnDigits } from './prayer'

// ইসলামিক কুইজ — ১৫টি সুপরিচিত প্রশ্ন, স্কোরসহ।
interface Q { q: string; opts: string[]; a: number }

const QUESTIONS: Q[] = [
  { q: 'পবিত্র কুরআনের প্রথম সূরা কোনটি?', opts: ['সূরা আল-বাকারা', 'সূরা আল-ফাতিহা', 'সূরা ইয়াসিন', 'সূরা আল-ইখলাস'], a: 1 },
  { q: 'কুরআনের সবচেয়ে বড় (দীর্ঘতম) সূরা কোনটি?', opts: ['সূরা আলে ইমরান', 'সূরা আন-নিসা', 'সূরা আল-বাকারা', 'সূরা আল-মায়িদা'], a: 2 },
  { q: 'কুরআনে মোট সূরার সংখ্যা কত?', opts: ['১১০টি', '১১৪টি', '১১৬টি', '১২০টি'], a: 1 },
  { q: 'কুরআনের সবচেয়ে ছোট সূরা কোনটি?', opts: ['সূরা আল-ইখলাস', 'সূরা আন-নাস', 'সূরা আল-কাউসার', 'সূরা আল-আসর'], a: 2 },
  { q: 'প্রথম ওহী নাজিল হয়েছিল কোন গুহায়?', opts: ['সাওর গুহায়', 'হেরা গুহায়', 'উহুদ গুহায়', 'সাফা গুহায়'], a: 1 },
  { q: 'কোন রাতে কুরআন নাজিল হয়?', opts: ['লাইলাতুল বরাতে', 'লাইলাতুল মেরাজে', 'লাইলাতুল কদরে', 'আশুরার রাতে'], a: 2 },
  { q: 'ইসলামের মূল স্তম্ভ কয়টি?', opts: ['৪টি', '৫টি', '৬টি', '৭টি'], a: 1 },
  { q: 'দৈনিক পাঁচ ওয়াক্ত ফরজ নামাজ মোট কত রাকাত?', opts: ['১৫ রাকাত', '১৬ রাকাত', '১৭ রাকাত', '২০ রাকাত'], a: 2 },
  { q: 'ইসলামের প্রথম খলিফা কে ছিলেন?', opts: ['হযরত উমর (রাঃ)', 'হযরত আবু বকর (রাঃ)', 'হযরত উসমান (রাঃ)', 'হযরত আলী (রাঃ)'], a: 1 },
  { q: 'বদরের যুদ্ধে মুসলিম সৈন্যের সংখ্যা কত ছিল?', opts: ['৩১৩ জন', '৫০০ জন', '৭০০ জন', '১০০০ জন'], a: 0 },
  { q: 'হিজরি সনের প্রথম মাস কোনটি?', opts: ['রমজান', 'রজব', 'মুহাররম', 'শাবান'], a: 2 },
  { q: 'হযরত মুহাম্মদ (সাঃ) কোথায় জন্মগ্রহণ করেন?', opts: ['মদিনায়', 'মক্কায়', 'তায়েফে', 'জেদ্দায়'], a: 1 },
  { q: 'মুসলিমদের প্রথম হিজরত হয়েছিল কোন দেশে?', opts: ['মদিনায়', 'হাবশায় (আবিসিনিয়া)', 'ইয়েমেনে', 'শামে'], a: 1 },
  { q: 'জান্নাতের সর্বোচ্চ স্তরের নাম কী?', opts: ['জান্নাতুল মাওয়া', 'জান্নাতুন নাঈম', 'জান্নাতুল ফেরদাউস', 'দারুস সালাম'], a: 2 },
  { q: 'কোন সূরাকে "উম্মুল কুরআন" (কুরআনের মাতা) বলা হয়?', opts: ['সূরা ইয়াসিন', 'সূরা আল-ফাতিহা', 'সূরা আল-মুলক', 'সূরা আর-রহমান'], a: 1 },
]

const bn = (n: number) => bnDigits(String(n))

export default function IslamicQuiz() {
  const [round, setRound] = useState(0)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState(false)

  const qs = useMemo(() => {
    // প্রতিবার নতুন করে শুরু করলে প্রশ্নের ক্রম বদলে যায়
    const arr = [...QUESTIONS]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  const cur = qs[idx]

  function pick(i: number) {
    if (picked !== null) return
    setPicked(i)
    if (i === cur.a) setScore(s => s + 1)
  }
  function next() {
    if (idx + 1 >= qs.length) setDone(true)
    else { setIdx(idx + 1); setPicked(null) }
  }
  function restart() {
    setRound(r => r + 1)
    setIdx(0); setPicked(null); setScore(0); setDone(false)
  }

  if (done) {
    const pct = score / qs.length
    return (
      <div className="bg-white rounded-xl p-5 shadow-sm space-y-3 text-center">
        <Trophy className="mx-auto" size={44} color="#AF50FF" />
        <h3 className="font-bold text-lg">কুইজ শেষ!</h3>
        <p className="text-3xl font-extrabold" style={{ color: '#7c3aed' }}>
          {bn(score)} / {bn(qs.length)}
        </p>
        <p className="text-sm text-gray-600">
          {pct >= 0.8 ? 'মাশাআল্লাহ! অসাধারণ জ্ঞান।' : pct >= 0.5 ? 'আলহামদুলিল্লাহ, ভালো হয়েছে। আরও চর্চা করুন।' : 'দুঃখ নেই — শেখাটাই আসল। আবার চেষ্টা করুন, ইনশাআল্লাহ।'}
        </p>
        <button onClick={restart}
          className="inline-flex items-center gap-2 text-white font-semibold rounded-lg px-5 py-2.5"
          style={{ background: '#AF50FF' }}>
          <RotateCcw size={16} /> আবার খেলুন
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">ইসলামিক কুইজ</h3>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: '#AF50FF14', color: '#7c3aed' }}>
          স্কোর: {bn(score)}
        </span>
      </div>

      <div>
        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
          <span>প্রশ্ন {bn(idx + 1)} / {bn(qs.length)}</span>
          <span>{bn(Math.round(((idx) / qs.length) * 100))}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: (idx / qs.length) * 100 + '%', background: '#AF50FF' }} />
        </div>
      </div>

      <p className="font-semibold text-[15px] leading-relaxed">{cur.q}</p>

      <div className="space-y-2">
        {cur.opts.map((o, i) => {
          const isRight = picked !== null && i === cur.a
          const isWrong = picked === i && i !== cur.a
          return (
            <button key={i} onClick={() => pick(i)}
              className={'w-full text-left rounded-xl border px-3.5 py-3 text-sm font-medium flex items-center justify-between gap-2 transition ' +
                (isRight ? 'border-green-500 bg-green-50 text-green-800'
                  : isWrong ? 'border-red-400 bg-red-50 text-red-700'
                  : picked !== null ? 'border-slate-200 text-slate-500'
                  : 'border-slate-200 hover:border-violet-300 active:bg-violet-50')}>
              <span>{o}</span>
              {isRight && <Check size={17} className="text-green-600 shrink-0" />}
              {isWrong && <X size={17} className="text-red-500 shrink-0" />}
            </button>
          )
        })}
      </div>

      {picked !== null && (
        <button onClick={next}
          className="w-full text-white font-semibold rounded-lg py-2.5"
          style={{ background: '#AF50FF' }}>
          {idx + 1 >= qs.length ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন'}
        </button>
      )}
    </div>
  )
}
