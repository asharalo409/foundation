// শেয়ার্ড প্রক্সি হ্যান্ডলার — লোকাল Express (server.ts) আর Vercel
// serverless ফাংশন (api/news.ts ইত্যাদি) দুটোই এখান থেকে ব্যবহার করে,
// যাতে দুই জায়গার আচরণ এক থাকে। সব আপস্ট্রিম URL নির্দিষ্ট তালিকা
// (allowlist) থেকে আসে — ব্যবহারকারীর দেওয়া কোনো URL কখনো fetch হয় না।
import { Readable } from 'node:stream'

// ── নিরাপত্তা হেডার (সব রেসপন্সে) ────────────────────────────────
export function setSecurityHeaders(res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
}

// ── হালকা রেট লিমিট (ইন-মেমরি, প্রতি IP প্রতি মিনিটে ৬০টি) ─────
// বই/আজান প্রক্সি ব্যান্ডউইথ খরচ করে; স্বাভাবিক ব্যবহারে ৬০/মিনিট
// কখনোই বাধা হবে না, কিন্তু অপব্যবহারের গতি কমায়। Vercel-এ প্রতি
// instance-এ আলাদা গণনা — এটি মূল সুরক্ষা নয়, CDN ক্যাশই মূল।
const proxyHits = new Map<string, { count: number; resetAt: number }>()
function proxyRateLimited(req: any): boolean {
  try {
    const now = Date.now()
    const ip = String(req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || 'unknown').split(',')[0].trim()
    const rec = proxyHits.get(ip)
    if (!rec || now > rec.resetAt) {
      proxyHits.set(ip, { count: 1, resetAt: now + 60_000 })
      return false
    }
    rec.count += 1
    return rec.count > 60
  } catch {
    return false
  }
}

// GET ছাড়া অন্য মেথড নয়; রেট লিমিট ছাড়ালে 429। true = থামো।
function guardGet(req: any, res: any): boolean {
  setSecurityHeaders(res)
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    res.status(405).json({ error: 'Method not allowed' })
    return true
  }
  if (proxyRateLimited(req)) {
    res.status(429).json({ error: 'অনেক বেশি অনুরোধ — এক মিনিট পর আবার চেষ্টা করুন।' })
    return true
  }
  return false
}

// আপস্ট্রিম হেডার আসা পর্যন্ত অপেক্ষার সীমা; বডি স্ট্রিমিংয়ে সীমা নেই
// (বড় PDF/অডিও নামতে সময় লাগতে পারে)।
async function fetchUpstream(url: string, headers?: Record<string, string>) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 30_000)
  try {
    return await fetch(url, { signal: ctrl.signal, headers })
  } finally {
    clearTimeout(timer)
  }
}

// নির্দিষ্ট তালিকার ফাইল স্ট্রিম করা (বই/আজান/তেলাওয়াত)।
// বিষয়বস্তু সর্বজনীন ও id অনুযায়ী স্থির, তাই CDN/ব্রাউজার ক্যাশ করা যায়।
// CORS '*' রাখা হয়েছে কারণ এগুলোতে কোনো লগইন/ব্যক্তিগত তথ্য নেই এবং
// অ্যাপ অন্য origin (যেমন WebView) থেকেও ডাউনলোড করতে পারে।
async function streamAllowlistedFile(
  res: any,
  url: string,
  contentType: string,
) {
  try {
    const up = await fetchUpstream(url)
    if (!up.ok || !up.body) {
      res.status(502).json({ error: 'upstream failed' })
      return
    }
    res.setHeader('Content-Type', contentType)
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400')
    const len = up.headers.get('content-length')
    if (len) res.setHeader('Content-Length', len)
    Readable.fromWeb(up.body as any).pipe(res)
  } catch {
    if (!res.headersSent) res.status(502).json({ error: 'upstream failed' })
  }
}

// ── লাইভ সংবাদ (RSS) ─────────────────────────────────────────────
// ব্রাউজারের CORS এড়াতে সার্ভার দিক থেকে বাংলা সংবাদমাধ্যমের RSS ফিড
// আনা হয়। ফিডগুলো একে একে চেষ্টা করা হয়; সব ব্যর্থ হলে স্পষ্টভাবে
// "sample: true" চিহ্নিত নমুনা শিরোনাম ফেরত দেওয়া হয়।
interface NewsItem { title: string; link: string; pubDate: string; source: string }
interface NewsPayload { sample: boolean; source: string; fetchedAt: string; items: NewsItem[] }

const NEWS_FEEDS: { name: string; url: string }[] = [
  { name: 'BBC News বাংলা', url: 'https://feeds.bbci.co.uk/bengali/rss.xml' },
  { name: 'প্রথম আলো', url: 'https://www.prothomalo.com/feed' },
  { name: 'কালের কণ্ঠ', url: 'https://www.kalerkantho.com/rss.xml' },
]
const NEWS_CACHE_MS = 10 * 60 * 1000
let newsCache: { at: number; payload: NewsPayload } | null = null

const xmlText = (block: string, tag: string): string => {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))
  if (!m) return ''
  let v = m[1].trim()
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/)
  if (cdata) v = cdata[1]
  return v
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseRss(xml: string, fallbackSource: string): NewsItem[] {
  const channelTitle = xmlText(xml.split(/<item[\s>]/i)[0] || '', 'title') || fallbackSource
  const items: NewsItem[] = []
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []
  for (const b of blocks) {
    const title = xmlText(b, 'title')
    const link = xmlText(b, 'link')
    const pubDate = xmlText(b, 'pubDate')
    if (title && link) items.push({ title, link, pubDate, source: channelTitle })
    if (items.length >= 10) break
  }
  return items
}

async function fetchNews(): Promise<NewsPayload> {
  for (const feed of NEWS_FEEDS) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 12000)
      const res = await fetch(feed.url, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ManobsebaFoundation/1.0)' },
      })
      clearTimeout(timer)
      if (!res.ok) continue
      const xml = await res.text()
      const items = parseRss(xml, feed.name)
      if (items.length > 0) {
        return { sample: false, source: items[0].source || feed.name, fetchedAt: new Date().toISOString(), items }
      }
    } catch { /* পরের ফিড চেষ্টা করা হবে */ }
  }
  // সব ফিড ব্যর্থ — নমুনা শিরোনাম, স্পষ্টভাবে sample চিহ্নিত
  const now = new Date().toISOString()
  return {
    sample: true,
    source: 'নমুনা শিরোনাম',
    fetchedAt: now,
    items: [
      { title: 'নমুনা: লাইভ সংবাদ ফিড এই মুহূর্তে পাওয়া যাচ্ছে না', link: 'https://www.bbc.com/bengali', pubDate: now, source: 'নমুনা' },
      { title: 'নমুনা: সংবাদ লোড হলে এখানে সর্বশেষ শিরোনাম দেখা যাবে', link: 'https://www.prothomalo.com', pubDate: now, source: 'নমুনা' },
      { title: 'নমুনা: শিরোনামে চাপ দিলে মূল সংবাদটি নতুন ট্যাবে খুলবে', link: 'https://www.kalerkantho.com', pubDate: now, source: 'নমুনা' },
    ],
  }
}

export async function handleNews(req: any, res: any) {
  if (guardGet(req, res)) return
  try {
    if (newsCache && Date.now() - newsCache.at < NEWS_CACHE_MS) {
      setNewsCacheHeader(res, newsCache.payload)
      return res.json(newsCache.payload)
    }
    const payload = await fetchNews()
    newsCache = { at: Date.now(), payload }
    setNewsCacheHeader(res, payload)
    res.json(payload)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ sample: true, source: '', fetchedAt: new Date().toISOString(), items: [] })
  }
}

function setNewsCacheHeader(res: any, payload: NewsPayload) {
  // আসল সংবাদ CDN-এ ১০ মিনিট; নমুনা (ফিড ব্যর্থ) মাত্র ১ মিনিট,
  // যাতে ফিড ফিরলেই দ্রুত আসল শিরোনাম দেখা যায়।
  res.setHeader(
    'Cache-Control',
    payload.sample
      ? 'public, s-maxage=60, stale-while-revalidate=60'
      : 'public, s-maxage=600, stale-while-revalidate=300',
  )
}

// ── সরকারি ছুটি (বাংলাদেশ) ───────────────────────────────────────
// Nager.Date (date.nager.at) থেকে বাংলাদেশের সরকারি ছুটির তালিকা আনা হয় —
// ফ্রি, কোনো API key লাগে না। ব্যর্থ হলে নির্দিষ্ট তারিখের ছুটিগুলোর
// সংরক্ষিত তালিকা ফেরত দেওয়া হয় (চাঁদ-নির্ভর ছুটি তাতে থাকে না)।
interface HolidayItem { date: string; nameBn: string; nameEn: string }
interface HolidayPayload { sample: boolean; source: string; fetchedAt: string; items: HolidayItem[] }

const HOLIDAY_CACHE_MS = 12 * 60 * 60 * 1000
let holidayCache: { at: number; payload: HolidayPayload } | null = null

const FALLBACK_HOLIDAYS: HolidayItem[] = [
  { date: '2026-02-21', nameBn: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস', nameEn: 'International Mother Language Day' },
  { date: '2026-03-26', nameBn: 'স্বাধীনতা ও জাতীয় দিবস', nameEn: 'Independence and National Day' },
  { date: '2026-04-14', nameBn: 'পহেলা বৈশাখ (বাংলা নববর্ষ)', nameEn: 'Bengali New Year' },
  { date: '2026-05-01', nameBn: 'মে দিবস', nameEn: 'May Day' },
  { date: '2026-08-05', nameBn: 'জুলাই গণঅভ্যুত্থান দিবস', nameEn: 'July Mass Uprising Day' },
  { date: '2026-12-16', nameBn: 'বিজয় দিবস', nameEn: 'Victory Day' },
  { date: '2026-12-25', nameBn: 'বড়দিন', nameEn: "Christmas Day" },
  { date: '2027-02-21', nameBn: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস', nameEn: 'International Mother Language Day' },
  { date: '2027-03-26', nameBn: 'স্বাধীনতা ও জাতীয় দিবস', nameEn: 'Independence and National Day' },
  { date: '2027-04-14', nameBn: 'পহেলা বৈশাখ (বাংলা নববর্ষ)', nameEn: 'Bengali New Year' },
  { date: '2027-05-01', nameBn: 'মে দিবস', nameEn: 'May Day' },
  { date: '2027-12-16', nameBn: 'বিজয় দিবস', nameEn: 'Victory Day' },
  { date: '2027-12-25', nameBn: 'বড়দিন', nameEn: "Christmas Day" },
]

async function fetchHolidays(): Promise<HolidayPayload> {
  try {
    const years = [new Date().getFullYear(), new Date().getFullYear() + 1]
    const all: HolidayItem[] = []
    for (const y of years) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 12000)
      const res = await fetch(`https://date.nager.at/api/v3/publicholidays/${y}/BD`, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ManobsebaFoundation/1.0)' },
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error('nager ' + res.status)
      const rows: any[] = await res.json()
      for (const r of rows) {
        if (r && r.date && (r.types || []).includes('Public')) {
          all.push({ date: String(r.date), nameBn: String(r.localName || r.name || ''), nameEn: String(r.name || '') })
        }
      }
    }
    if (all.length > 0) {
      all.sort((a, b) => a.date.localeCompare(b.date))
      return { sample: false, source: 'Nager.Date', fetchedAt: new Date().toISOString(), items: all }
    }
  } catch { /* সংরক্ষিত তালিকা ব্যবহার হবে */ }
  return { sample: true, source: 'সংরক্ষিত তালিকা', fetchedAt: new Date().toISOString(), items: FALLBACK_HOLIDAYS }
}

export async function handleHolidays(req: any, res: any) {
  if (guardGet(req, res)) return
  try {
    if (holidayCache && Date.now() - holidayCache.at < HOLIDAY_CACHE_MS) {
      setHolidayCacheHeader(res, holidayCache.payload)
      return res.json(holidayCache.payload)
    }
    const payload = await fetchHolidays()
    holidayCache = { at: Date.now(), payload }
    setHolidayCacheHeader(res, payload)
    res.json(payload)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ sample: true, source: '', fetchedAt: new Date().toISOString(), items: [] })
  }
}

function setHolidayCacheHeader(res: any, payload: HolidayPayload) {
  // ছুটির তালিকা প্রায় বদলায় না — CDN-এ ১২ ঘণ্টা; সংরক্ষিত তালিকা
  // (আপস্ট্রিম ব্যর্থ) ৫ মিনিট, যাতে আসল তালিকা দ্রুত ফিরে আসে।
  res.setHeader(
    'Cache-Control',
    payload.sample
      ? 'public, s-maxage=300, stale-while-revalidate=300'
      : 'public, s-maxage=43200, stale-while-revalidate=3600',
  )
}

// ── কিতাবখানা বই প্রক্সি ───────────────────────────────────────
// archive.org-এর ডাউনলোড সার্ভার CORS হেডার পাঠায় না, তাই ব্রাউজার
// থেকে সরাসরি fetch() করে বই নামানো যায় না। এই প্রক্সি শুধুমাত্র
// যাচাই করা তালিকার (src/booksData.ts-এর সঙ্গে মিলিয়ে) বই পাঠায়।
const BOOK_FILES: Record<string, string> = {
  'riyadus-salihin-bangla': 'riyadus-salihin-bangla/Riyadus-Salihin-Bangla.pdf',
  'bukhari-tawheed-1': 'sahih-al-bukhari-tawheed-publications-vol.-1/Sahih-Al-Bukhari_Tawheed-Publications_Vol.1_text.pdf',
  'bukhari-tawheed-2': '02.BukhariTawheedPublicationPart2/02. Bukhari_Tawheed_Publication_Part2.pdf',
  'muslim-bic-1': 'sahih-muslim-bangla-volume-1-8/Sahih Muslim Bangla Translation By Bangladesh Islamic Center/sahih-muslim-part-01-(boimate.com).pdf',
  'raheeq-makhtum': 'ar-raheequl-makhtoom-bangla/Ar_Raheequl_Makhtoom_Bangla.pdf',
  'tafsir-ibn-kathir-1-3': 'TafsirIbnKathir-011st2ndAnd3rdPart/TafsirIbnKathir1st2ndAnd3rdPart.pdf',
  'hisnul-muslim': '20200506_20200506_1725/শব্দে শব্দে হিসনুল মুসলিম - সাঈদ ইবনে আলী আল-কাহতানী.pdf',
  'fiqhus-sunnah-1': '20260721_20260721_0411/ফিকহুস সুন্নাহ ১ম খন্ড - সাইয়্যেদ সাবেক.pdf',
  'bukhari-english-1': 'hadith-sahih-al-bukhari-english/Hadith-Sahih al Bukhari-English-Vol-1-1-875.pdf',
  'tajrid-sarih-ar': 'at-tajrid-as-sarih-imam-az-zoubeydi_202408/At-tajrîd As-Sarîh - Imam az-Zoubeydi_text.pdf',
}

export async function handleBook(req: any, res: any) {
  if (guardGet(req, res)) return
  const id = String(req.query?.id || '')
  // hasOwn: 'constructor'/'__proto__' জাতীয় id যেন তালিকার বাইরে থেকে
  // কিছু না পায় — শুধু উপরের নির্দিষ্ট id গুলোই চলবে।
  if (!Object.prototype.hasOwnProperty.call(BOOK_FILES, id)) {
    res.status(400).json({ error: 'bad request' })
    return
  }
  const filePath = BOOK_FILES[id]
  const url = 'https://archive.org/download/' + filePath.split('/').map(encodeURIComponent).join('/')
  await streamAllowlistedFile(res, url, 'application/pdf')
}

// ── অ্যালার্ম আজান প্রক্সি ──────────────────────────────────────
// বইয়ের মতোই: archive.org CORS দেয় না, তাই যাচাই করা আজানগুলো
// (src/alarmSounds.ts-এর তালিকা অনুযায়ী) এই প্রক্সি দিয়ে নামানো হয়।
const AZAN_FILES: Record<string, string> = {
  'azan:makkah-fajr': 'fajr1/AZAN Sheikh Farooq Abdul Rahman Hadhrawi 30 November Fajr Via Islami City.mp3',
  'azan:makkah-isha': '3913MakkahIshaAdhanSheikhNayf/3-9-13 Makkah Isha Adhan Sheikh Nayf.mp3',
  'azan:madinah-isha': 'December162021MadeenahIsha/16thDec2021MadeenahIshaSheikhAhmadalHudhaify.mp3',
  'azan:mishary-fajr': 'adhan-call-to-prayer-mishary-rashid-alafasy-fajr-maqam-hijaz-hd-320-kbps-1/Adhan (Call to prayer) _ Mishary Rashid Alafasy _ Fajr _ Maqam Hijaz ᴴᴰ (320 kbps) (1).mp3',
  'azan:haram-asr': 'August12012Adhaan/SheikhNumaan_Asr_8-1-12_32kbps.mp3',
}

export async function handleAzan(req: any, res: any) {
  if (guardGet(req, res)) return
  const id = String(req.query?.id || '')
  if (!Object.prototype.hasOwnProperty.call(AZAN_FILES, id)) {
    res.status(400).json({ error: 'bad request' })
    return
  }
  const filePath = AZAN_FILES[id]
  const url = 'https://archive.org/download/' + filePath.split('/').map(encodeURIComponent).join('/')
  await streamAllowlistedFile(res, url, 'audio/mpeg')
}

// ── কুরআন তেলাওয়াত অডিও প্রক্সি ────────────────────────────────
// cdn.islamic.network CORS হেডার পাঠায় না, তাই ব্রাউজার থেকে সরাসরি
// fetch() করে ডাউনলোড করা যায় না। এই প্রক্সি সার্ভার দিক থেকে ফাইলটি
// এনে নিজের CORS হেডারসহ পাঠায়। শুধু যাচাইকৃত কারী সংস্করণ অনুমোদিত।
const QAUDIO_EDITIONS = new Set(['ar.alafasy', 'ar.abdulbasitmurattal', 'ar.abdullahawadaljuhani', 'ar.abdullahbasfar', 'ar.azizalili'])

export async function handleQaudio(req: any, res: any) {
  if (guardGet(req, res)) return
  const e = String(req.query?.e || '')
  const s = Number(req.query?.s)
  if (!QAUDIO_EDITIONS.has(e) || !Number.isInteger(s) || s < 1 || s > 114) {
    res.status(400).json({ error: 'bad request' })
    return
  }
  await streamAllowlistedFile(res, `https://cdn.islamic.network/quran/audio-surah/128/${e}/${s}.mp3`, 'audio/mpeg')
}
