import { useEffect, useMemo, useState } from 'react'
import { Bookmark, BookmarkCheck, MapPin, Search } from 'lucide-react'
import { hijri, HIJRI_BN, bnDigits, getLoc } from './prayer'
import { Ic } from './UI'
import { playSound } from './sound'

const bn = (n: number | string) => bnDigits(String(n))
const card = 'bg-white rounded-2xl p-4 shadow-sm space-y-2'
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }
const save = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

/* ── বুকমার্ক (দোয়া ও নামের) ─────────────────────────────── */
type Marks = { duas: number[]; names: number[] }
const getMarks = (): Marks => load('bookmarks-v1', { duas: [], names: [] })

function MarkBtn({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label="বুকমার্ক" onClick={() => { playSound('tap'); onClick() }}
      className={'w-8 h-8 rounded-full flex items-center justify-center shrink-0 ' + (on ? 'text-white' : 'text-slate-400 border border-slate-200')}
      style={on ? { background: '#6349EB' } : undefined}>
      <Ic i={on ? BookmarkCheck : Bookmark} s={16} />
    </button>
  )
}

/* ── দোয়া ─────────────────────────────────────────────────── */
export const DUAS: { t: string; ar: string; bn: string }[] = [
  { t: 'ঘুম থেকে উঠে', ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', bn: 'সকল প্রশংসা আল্লাহর, যিনি আমাদের মৃত্যুর (ঘুমের) পর জীবিত করলেন; তাঁর দিকেই পুনরুত্থান। (বুখারি)' },
  { t: 'ঘুমানোর আগে', ar: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', bn: 'হে আল্লাহ, আপনার নামেই আমি মৃত্যুবরণ করি (ঘুমাই) ও জীবিত হই (জাগি)। (বুখারি)' },
  { t: 'খাওয়ার শুরুতে', ar: 'بِسْمِ اللَّهِ وَعَلَى بَرَكَةِ اللَّهِ', bn: 'আল্লাহর নামে এবং আল্লাহর বরকতের ওপর (শুরু করছি)।' },
  { t: 'খাওয়ার শেষে', ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ', bn: 'সকল প্রশংসা আল্লাহর, যিনি আমাদের খাইয়েছেন, পান করিয়েছেন এবং মুসলিম বানিয়েছেন। (তিরমিজি)' },
  { t: 'বাড়ি থেকে বের হলে', ar: 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', bn: 'আল্লাহর নামে, আল্লাহর ওপর ভরসা করলাম; আল্লাহ ছাড়া কোনো শক্তি ও ক্ষমতা নেই। (আবু দাউদ)' },
  { t: 'বাড়িতে ঢুকলে', ar: 'بِسْمِ اللَّهِ وَلَجْنَا وَبِسْمِ اللَّهِ خَرَجْنَا وَعَلَى رَبِّنَا تَوَكَّلْنَا', bn: 'আল্লাহর নামে প্রবেশ করলাম, আল্লাহর নামে বের হয়েছিলাম এবং আমাদের রবের ওপর ভরসা করলাম।' },
  { t: 'মসজিদে ঢুকতে', ar: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', bn: 'হে আল্লাহ, আমার জন্য আপনার রহমতের দরজাগুলো খুলে দিন। (মুসলিম)' },
  { t: 'মসজিদ থেকে বের হতে', ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ', bn: 'হে আল্লাহ, আমি আপনার অনুগ্রহ প্রার্থনা করছি। (মুসলিম)' },
  { t: 'পিতামাতার জন্য', ar: 'رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا', bn: 'হে আমার রব, তাঁদের প্রতি দয়া করুন যেমন তাঁরা শৈশবে আমাকে লালন-পালন করেছেন। (সূরা ইসরা ১৭:২৪)' },
  { t: 'বিপদে পড়লে', ar: 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي وَأَخْلِفْ لِي خَيْرًا مِنْهَا', bn: 'আমরা আল্লাহরই এবং তাঁর কাছেই ফিরে যাব। হে আল্লাহ, আমার বিপদে আমাকে প্রতিদান দিন এবং এর চেয়ে উত্তম বিকল্প দিন। (মুসলিম)' },
  { t: 'জ্ঞান বৃদ্ধির', ar: 'رَّبِّ زِدْنِي عِلْمًا', bn: 'হে আমার রব, আমার জ্ঞান বাড়িয়ে দিন। (সূরা ত্বহা ২০:১১৪)' },
  { t: 'ঋণমুক্তি ও দুশ্চিন্তা', ar: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ', bn: 'হে আল্লাহ, আমি দুশ্চিন্তা ও শোক, অক্ষমতা ও অলসতা, কৃপণতা ও কাপুরুষতা, ঋণের বোঝা ও মানুষের জোর-জবরদস্তি থেকে আপনার আশ্রয় চাই। (বুখারি)' },
  { t: 'রিজিকের জন্য', ar: 'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ', bn: 'হে আল্লাহ, আপনার হালাল দিয়ে হারাম থেকে আমাকে যথেষ্ট করুন এবং আপনার অনুগ্রহে অন্যদের থেকে অমুখাপেক্ষী করুন। (তিরমিজি)' },
  { t: 'সকাল-সন্ধ্যার সুরক্ষা', ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', bn: 'আল্লাহর নামে — যাঁর নামের বরকতে আসমান-জমিনের কোনো কিছুই ক্ষতি করতে পারে না; তিনি সর্বশ্রোতা, সর্বজ্ঞ। (তিরমিজি)' },
]

export function Dua() {
  const [marks, setMarks] = useState<Marks>(getMarks)
  const toggle = (i: number) => {
    const n = { ...marks, duas: marks.duas.includes(i) ? marks.duas.filter(x => x !== i) : [...marks.duas, i] }
    setMarks(n); save('bookmarks-v1', n)
  }
  return (
    <div className="space-y-3">
      {DUAS.map((d, i) => (
        <div key={i} className={card}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-sm" style={{ color: '#6349EB' }}>{d.t}</p>
            <MarkBtn on={marks.duas.includes(i)} onClick={() => toggle(i)} />
          </div>
          <p className="text-[19px] leading-relaxed text-right font-medium" dir="rtl">{d.ar}</p>
          <p className="text-sm text-gray-600 leading-relaxed">{d.bn}</p>
        </div>
      ))}
    </div>
  )
}

/* ── আসমাউল হুসনা ─────────────────────────────────────────── */
export const ASMA: [string, string][] = [
  ['الرَّحْمَنُ', 'পরম দয়ালু'], ['الرَّحِيمُ', 'অতি দয়াশীল'], ['الْمَلِكُ', 'মহান বাদশাহ'], ['الْقُدُّوسُ', 'মহাপবিত্র'], ['السَّلَامُ', 'শান্তিদাতা'],
  ['الْمُؤْمِنُ', 'নিরাপত্তাদাতা'], ['الْمُهَيْمِنُ', 'রক্ষণাবেক্ষণকারী'], ['الْعَزِيزُ', 'পরাক্রমশালী'], ['الْجَبَّارُ', 'মহাপ্রতাপশালী'], ['الْمُتَكَبِّرُ', 'মহাগরিমাময়'],
  ['الْخَالِقُ', 'সৃষ্টিকর্তা'], ['الْبَارِئُ', 'উদ্ভাবক'], ['الْمُصَوِّرُ', 'আকৃতিদাতা'], ['الْغَفَّارُ', 'মহাক্ষমাশীল'], ['الْقَهَّارُ', 'মহাপরাক্রান্ত'],
  ['الْوَهَّابُ', 'মহাদাতা'], ['الرَّزَّاقُ', 'রিজিকদাতা'], ['الْفَتَّاحُ', 'মহাবিজয়ী/ফয়সালাকারী'], ['الْعَلِيمُ', 'সর্বজ্ঞ'], ['الْقَابِضُ', 'সংকোচনকারী'],
  ['الْبَاسِطُ', 'প্রসারণকারী'], ['الْخَافِضُ', 'অবনতকারী'], ['الرَّافِعُ', 'উন্নতকারী'], ['الْمُعِزُّ', 'সম্মানদাতা'], ['الْمُذِلُّ', 'অপমানকারী'],
  ['السَّمِيعُ', 'সর্বশ্রোতা'], ['الْبَصِيرُ', 'সর্বদ্রষ্টা'], ['الْحَكَمُ', 'মহাবিচারক'], ['الْعَدْلُ', 'পরিপূর্ণ ন্যায়বিচারক'], ['اللَّطِيفُ', 'সূক্ষ্মদর্শী/সদয়'],
  ['الْخَبِيرُ', 'সর্ববিষয়ে অবহিত'], ['الْحَلِيمُ', 'অতি ধৈর্যশীল'], ['الْعَظِيمُ', 'মহান/সুমহান'], ['الْغَفُورُ', 'পরম ক্ষমাশীল'], ['الشَّكُورُ', 'গুণগ্রাহী'],
  ['الْعَلِيُّ', 'সুমহান/সর্বোচ্চ'], ['الْكَبِيرُ', 'সুমহান/বৃহত্তম'], ['الْحَفِيظُ', 'মহারক্ষক'], ['الْمُقِيتُ', 'আহার্যদাতা'], ['الْحَسِيبُ', 'হিসাব গ্রহণকারী'],
  ['الْجَلِيلُ', 'মহিমাময়'], ['الْكَرِيمُ', 'মহা উদার'], ['الرَّقِيبُ', 'তত্ত্বাবধায়ক'], ['الْمُجِيبُ', 'দোয়া কবুলকারী'], ['الْوَاسِعُ', 'সর্বব্যাপী'],
  ['الْحَكِيمُ', 'মহাপ্রজ্ঞাময়'], ['الْوَدُودُ', 'অতি স্নেহশীল'], ['الْمَجِيدُ', 'মহাগৌরবময়'], ['الْبَاعِثُ', 'পুনরুত্থানকারী'], ['الشَّهِيدُ', 'সর্বসাক্ষী'],
  ['الْحَقُّ', 'মহাসত্য'], ['الْوَكِيلُ', 'কর্মবিধায়ক/উকিল'], ['الْقَوِيُّ', 'মহাশক্তিধর'], ['الْمَتِينُ', 'সুদৃঢ় শক্তিধর'], ['الْوَلِيُّ', 'অভিভাবক'],
  ['الْحَمِيدُ', 'সকল প্রশংসার অধিকারী'], ['الْمُحْصِي', 'সর্বগণনাকারী'], ['الْمُبْدِئُ', 'প্রথম সৃষ্টিকারী'], ['الْمُعِيدُ', 'পুনঃসৃষ্টিকারী'], ['الْمُحْيِي', 'জীবনদাতা'],
  ['الْمُمِيتُ', 'মৃত্যুদাতা'], ['الْحَيُّ', 'চিরঞ্জীব'], ['الْقَيُّومُ', 'চিরস্থায়ী/সব ধরে রাখেন'], ['الْوَاجِدُ', 'সবকিছু প্রাপ্ত'], ['الْمَاجِدُ', 'মহাগৌরবান্বিত'], ['الْوَاحِدُ', 'একক'],
  ['الصَّمَدُ', 'অমুখাপেক্ষী'], ['الْقَادِرُ', 'সর্বশক্তিমান'], ['الْمُقْتَدِرُ', 'পরিপূর্ণ ক্ষমতাবান'], ['الْمُقَدِّمُ', 'এগিয়ে দেন'], ['الْمُؤَخِّرُ', 'পিছিয়ে দেন'],
  ['الْأَوَّلُ', 'সবার আগে'], ['الْآخِرُ', 'সবার শেষে'], ['الظَّاهِرُ', 'প্রকাশ্য'], ['الْبَاطِنُ', 'গোপন/অদৃশ্য'], ['الْوَالِي', 'সর্বকর্তা'],
  ['الْمُتَعَالِي', 'সর্বোচ্চ মর্যাদাবান'], ['الْبَرُّ', 'পরম কল্যাণকারী'], ['التَّوَّابُ', 'তওবা কবুলকারী'], ['الْمُنْتَقِمُ', 'প্রতিশোধ গ্রহণকারী'], ['الْعَفُوُّ', 'মহাক্ষমাকারী'],
  ['الرَّؤُوفُ', 'পরম স্নেহশীল'], ['مَالِكُ الْمُلْكِ', 'সার্বভৌমত্বের মালিক'], ['ذُو الْجَلَالِ وَالْإِكْرَامِ', 'মহিমা ও সম্মানের অধিকারী'], ['الْمُقْسِطُ', 'ন্যায়বিচারকারী'], ['الْجَامِعُ', 'একত্রকারী'],
  ['الْغَنِيُّ', 'ঐশ্বর্যবান/অমুখাপেক্ষী'], ['الْمُغْنِي', 'ঐশ্বর্যদাতা'], ['الْمَانِعُ', 'প্রতিরোধকারী'], ['الضَّارُّ', 'ক্ষতিসাধনকারী'], ['النَّافِعُ', 'উপকারকারী'],
  ['النُّورُ', 'জ্যোতি'], ['الْهَادِي', 'পথপ্রদর্শক'], ['الْبَدِيعُ', 'অতুলনীয় স্রষ্টা'], ['الْبَاقِي', 'চিরস্থায়ী'], ['الْوَارِثُ', 'উত্তরাধিকারী (সবশেষে তিনিই)'],
  ['الرَّشِيدُ', 'সঠিক পথের দিশারী'], ['الصَّبُورُ', 'পরম ধৈর্যশীল'],
]

export function AsmaUlHusna() {
  const [q, setQ] = useState('')
  const list = ASMA.map((a, i) => ({ a, i })).filter(({ a }) => !q || a[1].includes(q))
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">আল্লাহর ৯৯টি গুণবাচক নাম — “আল্লাহর সুন্দর নামসমূহ রয়েছে, সেগুলো দিয়ে তাঁকে ডাকুন।” (সূরা আ’রাফ ৭:১৮০)</p>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="অর্থ দিয়ে খুঁজুন..."
          className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 bg-white outline-none" />
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {list.map(({ a: [ar, mean], i }) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200/60 shadow-sm p-2.5 text-center">
            <p className="text-[10px] font-bold" style={{ color: '#6349EB' }}>{bn(i + 1)}</p>
            <p className="text-[17px] leading-snug font-semibold" dir="rtl">{ar}</p>
            <p className="text-[11px] text-gray-600 leading-tight mt-0.5">{mean}</p>
          </div>
        ))}
      </div>
      {list.length === 0 && <p className="text-sm text-gray-400 text-center">পাওয়া যায়নি</p>}
    </div>
  )
}

/* ── নামাজ শিক্ষা ──────────────────────────────────────────── */
const RAKATS: [string, string, string, string, string][] = [
  ['ফজর', '২', '—', '২', '—'],
  ['যোহর', '৪', '—', '৪', '২ + ২ নফল'],
  ['আসর', '৪', '—', '৪', '—'],
  ['মাগরিব', '—', '—', '৩', '২'],
  ['এশা', '৪', '—', '৪', '২ + বিতর ৩'],
]
const STEPS: [string, string][] = [
  ['১. নিয়ত ও তাকবিরে তাহরিমা', 'কিবলামুখী হয়ে দাঁড়িয়ে নিয়ত করুন, দুই হাত কান পর্যন্ত উঠিয়ে “আল্লাহু আকবার” বলে বুকে বাঁধুন।'],
  ['২. সানা ও তিলাওয়াত', 'সানা পড়ুন, তারপর সূরা ফাতিহা ও অন্য সূরা/আয়াত তিলাওয়াত করুন।'],
  ['৩. রুকু', '“আল্লাহু আকবার” বলে রুকু করুন, পিঠ সমতল রাখুন, কমপক্ষে ৩ বার “সুবহানা রাব্বিয়াল আজিম” পড়ুন।'],
  ['৪. কাওমা', '“সামিআল্লাহু লিমান হামিদাহ” বলে সোজা দাঁড়ান, “রাব্বানা লাকাল হামদ” পড়ুন।'],
  ['৫. সিজদা', '“আল্লাহু আকবার” বলে সিজদায় যান — কপাল, নাক, দুই হাত, দুই হাঁটু ও দুই পায়ের আঙুল মাটিতে। ৩ বার “সুবহানা রাব্বিয়াল আ’লা” পড়ুন। দুই সিজদার মাঝে বসুন।'],
  ['৬. কায়দা (বৈঠক)', 'দুই রাকাত শেষে বসে আত্তাহিয়্যাতু পড়ুন; শেষ বৈঠকে দরুদ ও দোয়া মাসুরা পড়ুন।'],
  ['৭. সালাম', 'ডানে ও বামে “আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহ” বলে নামাজ শেষ করুন।'],
]
export function NamazShikkha() {
  return (
    <div className="space-y-3">
      <div className={card}>
        <p className="font-bold">পাঁচ ওয়াক্তের রাকাত সংখ্যা</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-center">
            <thead><tr className="text-xs text-gray-500"><th className="py-1 text-left">ওয়াক্ত</th><th>সুন্নত (আগে)</th><th>সুন্নত (পরে)</th><th>ফরজ</th><th>সুন্নত/নফল (পরে)</th></tr></thead>
            <tbody>
              {RAKATS.map(r => (
                <tr key={r[0]} className="border-t">
                  <td className="py-1.5 text-left font-bold">{r[0]}</td><td>{bn(r[1])}</td><td>{bn(r[2])}</td>
                  <td className="font-extrabold" style={{ color: '#6349EB' }}>{bn(r[3])}</td><td>{bn(r[4])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-gray-400">জুমার দিন যোহরের বদলে ২ রাকাত ফরজ জুমা আদায় হয়। বিতর নামাজ ওয়াজিব (হানাফি মাযহাব মতে)।</p>
      </div>
      {STEPS.map(([t, d]) => (
        <div key={t} className={card}>
          <p className="font-bold text-sm">{t}</p>
          <p className="text-sm text-gray-600 leading-relaxed">{d}</p>
        </div>
      ))}
      <div className={card}>
        <p className="font-bold text-sm">ওজুর ফরজ (৪টি)</p>
        <p className="text-sm text-gray-600">মুখমণ্ডল ধোয়া, দুই হাত কনুইসহ ধোয়া, মাথার চার ভাগের এক ভাগ মাসেহ করা, দুই পা গোড়ালিসহ ধোয়া।</p>
      </div>
    </div>
  )
}

/* ── সুন্নাহ ────────────────────────────────────────────────── */
const SUNNAHS: [string, string][] = [
  ['মিসওয়াক করা', 'প্রতিবার ওজু ও নামাজের আগে মিসওয়াক করা সুন্নত।'],
  ['ডান দিক থেকে শুরু', 'ভালো কাজ, খাওয়া, পোশাক পরা ডান দিক থেকে শুরু করা।'],
  ['বিসমিল্লাহ বলে খাওয়া', 'খাওয়ার আগে বিসমিল্লাহ, ডান হাতে ও নিজের সামনে থেকে খাওয়া।'],
  ['সালাম দেওয়া', 'পরিচিত-অপরিচিত সবাইকে আগে সালাম দেওয়া।'],
  ['জুমার দিন গোসল', 'জুমার দিন গোসল, সুগন্ধি ও পরিষ্কার পোশাক পরা।'],
  ['সোমবার ও বৃহস্পতিবার রোজা', 'নবীজি (সা.) এই দুই দিন রোজা রাখতেন।'],
  ['আইয়ামে বীজের রোজা', 'প্রতি হিজরি মাসের ১৩, ১৪, ১৫ তারিখ রোজা রাখা।'],
  ['শোয়ার আগে ওজু', 'ওজু করে, ডান কাতে শুয়ে ঘুমানোর দোয়া পড়া।'],
  ['অসুস্থের খোঁজ নেওয়া', 'অসুস্থ ব্যক্তিকে দেখতে যাওয়া ও দোয়া করা।'],
  ['হাসিমুখে কথা বলা', 'ভাইয়ের সাথে হাসিমুখে কথা বলাও সদকা। (তিরমিজি)'],
]
export function Sunnah() {
  const [done, setDone] = useState<string[]>(() => load('sunnah-' + new Date().toLocaleDateString('en-CA'), []))
  const toggle = (t: string) => {
    const n = done.includes(t) ? done.filter(x => x !== t) : [...done, t]
    setDone(n); save('sunnah-' + new Date().toLocaleDateString('en-CA'), n)
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">আজ কোন সুন্নতগুলো পালন করলেন, টিক দিন — তথ্য শুধু আপনার ফোনে থাকে।</p>
      <div className={card + ' !space-y-0 !p-0 overflow-hidden'}>
        {SUNNAHS.map(([t, d]) => (
          <button key={t} type="button" onClick={() => toggle(t)} className="w-full flex items-start gap-3 px-4 py-3 border-t first:border-t-0 text-left">
            <span className={'w-6 h-6 rounded-lg border-2 flex items-center justify-center text-white shrink-0 mt-0.5 ' + (done.includes(t) ? 'bg-green-600 border-green-600' : 'border-gray-300')}
              style={done.includes(t) ? { background: '#6349EB', borderColor: '#6349EB' } : undefined}>
              {done.includes(t) ? '✓' : ''}
            </span>
            <span>
              <span className={'block text-sm font-bold ' + (done.includes(t) ? 'line-through text-gray-400' : '')}>{t}</span>
              <span className="block text-xs text-gray-500 mt-0.5">{d}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ── গুরুত্বপূর্ণ দিন ──────────────────────────────────────── */
const DAYS: [number, number, string][] = [
  [1, 1, 'হিজরি নববর্ষ'], [1, 9, 'তাসুআ'], [1, 10, 'আশুরা'], [3, 12, 'ঈদে মিলাদুন্নবী (সা.)'],
  [7, 27, 'শবে মিরাজ (আনুমানিক)'], [8, 15, 'শবে বরাত (আনুমানিক)'], [9, 1, 'রমজান শুরু'],
  [9, 27, 'শবে কদর (আনুমানিক)'], [10, 1, 'ঈদুল ফিতর'], [12, 9, 'আরাফার দিন'], [12, 10, 'ঈদুল আজহা'],
]
export function ImportantDays() {
  const rows = useMemo(() => {
    const now = new Date()
    return DAYS.map(([hm, hd, name]) => {
      for (let add = 0; add < 400; add++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add)
        const h = hijri(d)
        if (h.m === hm && h.d === hd) return { name, date: d, left: add }
      }
      return { name, date: null as Date | null, left: -1 }
    }).filter(r => r.date).sort((a, b) => a.left - b.left)
  }, [])
  return (
    <div className="space-y-2.5">
      {rows.map(r => (
        <div key={r.name} className={card + ' flex items-center gap-3 !space-y-0'}>
          <span className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center text-white shrink-0"
            style={{ background: 'linear-gradient(150deg,#8B66FF,#6349EB)' }}>
            <span className="text-[15px] font-extrabold leading-none">{bn(r.date!.getDate())}</span>
            <span className="text-[8px] font-semibold opacity-90">{r.date!.toLocaleDateString('bn-BD', { month: 'short' })}</span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-sm">{r.name}</span>
            <span className="block text-xs text-gray-500">{r.date!.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </span>
          <span className="text-[11px] font-bold px-2 py-1 rounded-full shrink-0" style={{ background: '#6349EB14', color: '#6349EB' }}>
            {r.left === 0 ? 'আজ' : r.left === 1 ? 'কাল' : 'আর ' + bn(r.left) + ' দিন'}
          </span>
        </div>
      ))}
      <p className="text-[11px] text-gray-400 text-center">হিজরি তারিখ গাণিতিক হিসাবে; চাঁদ দেখার ওপর ১ দিন আগে-পিছে হতে পারে।</p>
    </div>
  )
}

/* ── ইসলামিক নাম ───────────────────────────────────────────── */
const NAMES: [string, string, string][] = [
  ['আব্দুল্লাহ', 'ছেলে', 'আল্লাহর বান্দা'], ['মুহাম্মদ', 'ছেলে', 'প্রশংসিত'], ['আহমদ', 'ছেলে', 'অধিক প্রশংসাকারী'],
  ['ইব্রাহিম', 'ছেলে', 'জাতির পিতা (নবীর নাম)'], ['ইউসুফ', 'ছেলে', 'আল্লাহ বৃদ্ধি করুন'], ['ওমর', 'ছেলে', 'দীর্ঘজীবী'],
  ['আলী', 'ছেলে', 'উচ্চ মর্যাদাবান'], ['হাসান', 'ছেলে', 'সুন্দর/উত্তম'], ['হুসাইন', 'ছেলে', 'ছোট্ট সুন্দর'],
  ['খালিদ', 'ছেলে', 'চিরস্থায়ী'], ['বিলাল', 'ছেলে', 'সিক্ত/তাজা'], ['সালমান', 'ছেলে', 'নিরাপদ'],
  ['আয়েশা', 'মেয়ে', 'জীবন্ত/সমৃদ্ধ'], ['ফাতিমা', 'মেয়ে', 'দুধ ছাড়ানো (নবীকন্যা)'], ['খাদিজা', 'মেয়ে', 'অপরিপক্ব জন্ম নেওয়া শিশু (নবীপত্নী)'],
  ['মারইয়াম', 'মেয়ে', 'আল্লাহর দাসী (ঈসা আ. এর মা)'], ['হাফসা', 'মেয়ে', 'সিংহশাবক'], ['জয়নাব', 'মেয়ে', 'সুগন্ধি গাছ'],
  ['সুমাইয়া', 'মেয়ে', 'উচ্চ মর্যাদার'], ['রুকাইয়া', 'মেয়ে', 'উন্নত/মন্ত্রপূত'], ['আমিনা', 'মেয়ে', 'বিশ্বস্ত/নিরাপদ'],
  ['নুসরাত', 'মেয়ে', 'সাহায্য/বিজয়'], ['তাসনিম', 'মেয়ে', 'জান্নাতের ঝরনা'], ['আরিফা', 'মেয়ে', 'জ্ঞানী'],
  ['রাহিম', 'ছেলে', 'দয়ালু'], ['সাকিব', 'ছেলে', 'উজ্জ্বল তারা'], ['তানভীর', 'ছেলে', 'আলোকিত'],
  ['ফারহান', 'ছেলে', 'আনন্দিত'], ['নাবিল', 'ছেলে', 'মহৎ/অভিজাত'], ['রাইয়ান', 'ছেলে', 'তৃপ্ত/জান্নাতের দরজা'],
]
export function IslamicNames() {
  const [q, setQ] = useState('')
  const [marks, setMarks] = useState<Marks>(getMarks)
  const toggle = (i: number) => {
    const n = { ...marks, names: marks.names.includes(i) ? marks.names.filter(x => x !== i) : [...marks.names, i] }
    setMarks(n); save('bookmarks-v1', n)
  }
  const list = NAMES.map((n, i) => ({ n, i })).filter(({ n }) => !q || n[0].includes(q) || n[2].includes(q))
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="নাম বা অর্থ খুঁজুন..."
          className="w-full border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 bg-white outline-none" />
      </div>
      <div className={card + ' !space-y-0 !p-0 overflow-hidden'}>
        {list.map(({ n: [name, g, mean], i }) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3 border-t first:border-t-0">
            <span className="flex-1 min-w-0">
              <span className="font-bold text-sm">{name}</span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md ml-2" style={{ background: g === 'ছেলে' ? '#3b82f614' : '#ec489914', color: g === 'ছেলে' ? '#2563eb' : '#db2777' }}>{g}</span>
              <span className="block text-xs text-gray-500 mt-0.5">{mean}</span>
            </span>
            <MarkBtn on={marks.names.includes(i)} onClick={() => toggle(i)} />
          </div>
        ))}
      </div>
      {list.length === 0 && <p className="text-sm text-gray-400 text-center">পাওয়া যায়নি</p>}
    </div>
  )
}

/* ── মসজিদ খুঁজি (OpenStreetMap Overpass — অ্যাপের ভেতরেই তালিকা) ── */
export function MosqueFinder() {
  const loc = getLoc()
  const [items, setItems] = useState<any[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let alive = true
    const q = `[out:json][timeout:20];node["amenity"="place_of_worship"]["religion"="muslim"](around:4000,${loc.lat},${loc.lng});out body 30;`
    fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('x'))))
      .then(j => {
        if (!alive) return
        const rows = (j.elements || []).map((e: any) => {
          const dx = (e.lat - loc.lat) * 111
          const dy = (e.lon - loc.lng) * 96
          return { name: e.tags?.name || 'মসজিদ', dist: Math.sqrt(dx * dx + dy * dy), lat: e.lat, lon: e.lon }
        }).sort((a: any, b: any) => a.dist - b.dist)
        setItems(rows)
      })
      .catch(() => { if (alive) { setErr('তালিকা আনা যায়নি — ইন্টারনেট সংযোগ দেখুন।'); setItems([]) } })
    return () => { alive = false }
  }, [loc.lat, loc.lng])
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">{loc.name}-এর আশেপাশে ৪ কিমির মধ্যে মসজিদ (OpenStreetMap তথ্য)। স্থান বদলাতে ইসলামিক কর্নারের উপরের স্থান বাটন ব্যবহার করুন।</p>
      {!items && <p className="text-sm text-gray-400">খোঁজা হচ্ছে...</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {items && items.length === 0 && !err && <p className="text-sm text-gray-400">এই এলাকায় ম্যাপে কোনো মসজিদ পাওয়া যায়নি।</p>}
      {items && items.map((m, i) => (
        <div key={i} className={card + ' flex items-center gap-3 !space-y-0'}>
          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#05966914', color: '#059669' }}>
            <Ic i={MapPin} s={19} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-sm truncate">{m.name}</span>
            <span className="block text-xs text-gray-500">প্রায় {bn(m.dist < 1 ? Math.round(m.dist * 1000) + ' মিটার' : m.dist.toFixed(1) + ' কিমি')} দূরে</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/* ── হজ্জ ও উমরা গাইড ──────────────────────────────────────── */
const HAJJ: [string, string][] = [
  ['ইহরাম', 'মিকাত থেকে ইহরাম বেঁধে হজ্জের নিয়ত ও তালবিয়া পড়ুন।'],
  ['৮ জিলহজ — মিনা', 'মিনায় অবস্থান, পাঁচ ওয়াক্ত নামাজ কসর করে আদায়।'],
  ['৯ জিলহজ — আরাফা', 'দুপুর থেকে সূর্যাস্ত পর্যন্ত আরাফার ময়দানে অবস্থান — এটাই হজ্জের মূল রুকন। সন্ধ্যায় মুজদালিফায় যাত্রা।'],
  ['মুজদালিফা', 'মাগরিব ও এশা একসাথে আদায়, খোলা আকাশের নিচে রাত্রিযাপন, কঙ্কর সংগ্রহ।'],
  ['১০ জিলহজ — জামারা ও কুরবানি', 'বড় জামারায় ৭টি কঙ্কর নিক্ষেপ, কুরবানি, মাথা মুণ্ডন/চুল কাটা, তারপর তাওয়াফে যিয়ারত।'],
  ['১১–১৩ জিলহজ — মিনা', 'প্রতিদিন তিন জামারায় কঙ্কর নিক্ষেপ ও মিনায় রাত্রিযাপন।'],
  ['বিদায়ী তাওয়াফ', 'মক্কা ছাড়ার আগে শেষ তাওয়াফ (তাওয়াফে বিদা)।'],
]
const UMRAH: [string, string][] = [
  ['ইহরাম ও নিয়ত', 'মিকাত থেকে ইহরাম বেঁধে উমরার নিয়ত করুন।'],
  ['তাওয়াফ', 'কাবা শরীফের চারদিকে ৭ চক্কর।'],
  ['মাকামে ইব্রাহিমে নামাজ', 'তাওয়াফের পর ২ রাকাত নামাজ।'],
  ['সাঈ', 'সাফা ও মারওয়ার মাঝে ৭ বার আসা-যাওয়া।'],
  ['হলক/কসর', 'মাথা মুণ্ডন বা চুল ছোট করে উমরা শেষ।'],
]
export function HajjGuide() {
  const [tab, setTab] = useState<'hajj' | 'umrah'>('hajj')
  const list = tab === 'hajj' ? HAJJ : UMRAH
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {([['hajj', 'হজ্জের ধাপ'], ['umrah', 'উমরার ধাপ']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={'flex-1 py-2.5 rounded-xl text-sm font-bold ' + (tab === k ? 'text-white' : 'bg-white border')}
            style={tab === k ? { background: '#6349EB' } : undefined}>{l}</button>
        ))}
      </div>
      {list.map(([t, d], i) => (
        <div key={t} className={card + ' flex gap-3 !space-y-0'}>
          <span className="w-8 h-8 rounded-full text-white flex items-center justify-center font-extrabold text-sm shrink-0" style={{ background: '#6349EB' }}>{bn(i + 1)}</span>
          <span>
            <span className="block font-bold text-sm">{t}</span>
            <span className="block text-sm text-gray-600 mt-0.5 leading-relaxed">{d}</span>
          </span>
        </div>
      ))}
      <p className="text-[11px] text-gray-400 text-center">এটি সংক্ষিপ্ত ধারণা মাত্র; যাত্রার আগে অভিজ্ঞ আলেম/মুয়াল্লিমের কাছ থেকে বিস্তারিত শিখে নিন।</p>
    </div>
  )
}

/* ── বুকমার্ক পেজ ──────────────────────────────────────────── */
export function Bookmarks() {
  const marks = getMarks()
  const duas = marks.duas.map(i => DUAS[i]).filter(Boolean)
  const names = marks.names.map(i => NAMES[i]).filter(Boolean)
  if (!duas.length && !names.length) {
    return (
      <div className={card + ' text-center !py-8'}>
        <p className="font-bold">কিছুই বুকমার্ক করা নেই</p>
        <p className="text-sm text-gray-500">দোয়া ও ইসলামিক নাম পেজে বুকমার্ক আইকনে চাপ দিলে এখানে জমা হবে।</p>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      {duas.map((d, i) => (
        <div key={'d' + i} className={card}>
          <p className="font-bold text-sm" style={{ color: '#6349EB' }}>{d.t}</p>
          <p className="text-[18px] leading-relaxed text-right" dir="rtl">{d.ar}</p>
          <p className="text-sm text-gray-600">{d.bn}</p>
        </div>
      ))}
      {names.map((n, i) => (
        <div key={'n' + i} className={card + ' !space-y-0 flex gap-2 items-baseline'}>
          <p className="font-bold text-sm">{n[0]}</p>
          <p className="text-xs text-gray-500">({n[1]}) — {n[2]}</p>
        </div>
      ))}
    </div>
  )
}
