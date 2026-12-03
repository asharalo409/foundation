import { useEffect, useState } from 'react'
import { Newspaper, ExternalLink, Radio, X } from 'lucide-react'
import { Ic } from './UI'

// লাইভ সংবাদ অংশ — সার্ভারের /api/news থেকে RSS শিরোনাম আসে
interface NewsItem { title: string; link: string; pubDate: string; source: string }
interface NewsPayload { sample: boolean; source: string; fetchedAt: string; items: NewsItem[] }

const bnNum = (n: number) => Number(n || 0).toLocaleString('bn-BD')

function agoText(iso: string): string {
  const t = Date.parse(iso || '')
  if (Number.isNaN(t)) return ''
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000))
  if (mins < 1) return 'এইমাত্র'
  if (mins < 60) return bnNum(mins) + ' মিনিট আগে'
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return bnNum(hrs) + ' ঘণ্টা আগে'
  const days = Math.floor(hrs / 24)
  return bnNum(days) + ' দিন আগে'
}

export default function NewsSection() {
  const [data, setData] = useState<NewsPayload | null>(null)
  const [failed, setFailed] = useState(false)
  const [reading, setReading] = useState<NewsItem | null>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/news')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('news'))))
      .then((j: NewsPayload) => { if (alive) setData(j) })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])

  const items = data?.items || []

  return (
    <section className="mint-card p-4 sm:p-5 lg:p-6 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: '#AF50FF1a', color: '#AF50FF' }}>
            <Ic i={Newspaper} s={22} />
          </span>
          <div>
            <p className="text-xs font-bold flex items-center gap-1.5" style={{ color: '#AF50FF' }}>
              <Radio className="w-3.5 h-3.5" />
              <span>{data?.sample ? 'নমুনা শিরোনাম' : 'লাইভ সংবাদ'}</span>
            </p>
            <h2 className="text-lg lg:text-[22px] font-extrabold tracking-tight text-slate-900 leading-snug">
              আজকের প্রধান সংবাদ
            </h2>
          </div>
        </div>
        {data && !data.sample && data.source && (
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
            style={{ background: '#AF50FF14', color: '#7c3aed' }}>
            সূত্র: {data.source}
          </span>
        )}
        {data?.sample && (
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
            নমুনা — লাইভ ফিড মেলেনি
          </span>
        )}
      </div>

      {!data && !failed && (
        <div className="space-y-2">
          <div className="lp-sk rounded-xl h-14" />
          <div className="lp-sk rounded-xl h-14" />
          <div className="lp-sk rounded-xl h-14" />
          <p className="text-xs text-slate-400 text-center pt-1">সর্বশেষ সংবাদ লোড হচ্ছে…</p>
        </div>
      )}

      {(failed || (data && items.length === 0)) && (
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 text-center space-y-1.5">
          <p className="text-sm font-semibold text-slate-700">এই মুহূর্তে সংবাদ লোড করা যাচ্ছে না।</p>
          <p className="text-xs text-slate-500">ইন্টারনেট সংযোগ ঠিক থাকলে কিছুক্ষণ পর আবার চেষ্টা করুন, ইনশাআল্লাহ।</p>
        </div>
      )}

      {data && items.length > 0 && (
        <div className="divide-y divide-slate-100">
          {items.map((n, i) => (
            <button key={n.link + i} type="button" onClick={() => setReading(n)}
              className="group w-full flex items-start gap-3 py-3 first:pt-1 last:pb-0 text-left">
              <span className="mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-extrabold shrink-0"
                style={{ background: '#AF50FF14', color: '#AF50FF' }}>
                {bnNum(i + 1)}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold leading-relaxed text-slate-800 group-hover:text-[#7c3aed] transition-colors">
                  {n.title}
                </span>
                <span className="block text-[11px] text-slate-400 mt-0.5">
                  {n.source}{agoText(n.pubDate) ? ' • ' + agoText(n.pubDate) : ''}
                </span>
              </span>
              <ExternalLink className="w-4 h-4 mt-1 shrink-0 text-slate-300 group-hover:text-[#AF50FF] transition-colors" />
            </button>
          ))}
        </div>
      )}

      {/* অ্যাপের ভেতরেই খবর পড়ার প্যানেল */}
      {reading && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center" onClick={() => setReading(null)}>
          <div className="bg-white w-full max-w-2xl mx-auto rounded-t-3xl sm:rounded-3xl h-[92vh] sm:h-[86vh] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-start gap-3 p-4 border-b border-slate-100">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-[15px] leading-snug text-slate-900">{reading.title}</p>
                <p className="text-[11px] text-slate-400 mt-1">{reading.source}{agoText(reading.pubDate) ? ' • ' + agoText(reading.pubDate) : ''}</p>
              </div>
              <button type="button" aria-label="বন্ধ করুন" onClick={() => setReading(null)}
                className="min-w-[38px] min-h-[38px] rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                <X size={18} />
              </button>
            </div>
            <iframe title="সংবাদ" src={reading.link} className="flex-1 w-full border-0" />
            <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400 leading-snug">খবরটি এখানে না খুললে মূল সাইটে গিয়ে পড়ুন।</p>
              <a href={reading.link} target="_blank" rel="noopener noreferrer"
                className="shrink-0 text-xs font-bold px-3.5 py-2.5 rounded-full text-white" style={{ background: '#6349EB' }}>
                মূল সাইটে খুলুন
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
