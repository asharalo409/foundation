import express from 'express'
import path from 'node:path'
import fs from 'node:fs'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import {
  handleChat,
  handleHealth,
  handleHealthSummary,
  handleLegacyParse,
  handleVisionLedger,
} from './api/_aiCore.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 3000)
const IS_PROD = process.env.NODE_ENV === 'production'

const app = express()
app.use(express.json({ limit: '20mb' }))

app.get('/api/ai/health', handleHealth)
app.post('/api/ai/health-summary', handleHealthSummary)
app.post('/api/ai/chat', handleChat)
app.post('/api/ai/vision-ledger', handleVisionLedger)
app.post('/api/ai/legacy-parse', handleLegacyParse)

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

app.get('/api/news', async (_req, res) => {
  try {
    if (newsCache && Date.now() - newsCache.at < NEWS_CACHE_MS) {
      return res.json(newsCache.payload)
    }
    const payload = await fetchNews()
    newsCache = { at: Date.now(), payload }
    res.json(payload)
  } catch {
    res.status(502).json({ sample: true, source: '', fetchedAt: new Date().toISOString(), items: [] })
  }
})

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

app.get('/api/holidays', async (_req, res) => {
  try {
    if (holidayCache && Date.now() - holidayCache.at < HOLIDAY_CACHE_MS) {
      return res.json(holidayCache.payload)
    }
    const payload = await fetchHolidays()
    holidayCache = { at: Date.now(), payload }
    res.json(payload)
  } catch {
    res.status(502).json({ sample: true, source: '', fetchedAt: new Date().toISOString(), items: [] })
  }
})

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
app.get('/api/book', async (req, res) => {
  const id = String(req.query.id || '')
  const path = BOOK_FILES[id]
  if (!path) return res.status(400).json({ error: 'bad request' })
  try {
    const url = 'https://archive.org/download/' + path.split('/').map(encodeURIComponent).join('/')
    const up = await fetch(url)
    if (!up.ok || !up.body) return res.status(502).json({ error: 'upstream failed' })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Access-Control-Allow-Origin', '*')
    const len = up.headers.get('content-length')
    if (len) res.setHeader('Content-Length', len)
    Readable.fromWeb(up.body as any).pipe(res)
  } catch {
    res.status(502).json({ error: 'upstream failed' })
  }
})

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
app.get('/api/azan', async (req, res) => {
  const id = String(req.query.id || '')
  const path = AZAN_FILES[id]
  if (!path) return res.status(400).json({ error: 'bad request' })
  try {
    const url = 'https://archive.org/download/' + path.split('/').map(encodeURIComponent).join('/')
    const up = await fetch(url)
    if (!up.ok || !up.body) return res.status(502).json({ error: 'upstream failed' })
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Access-Control-Allow-Origin', '*')
    const len = up.headers.get('content-length')
    if (len) res.setHeader('Content-Length', len)
    Readable.fromWeb(up.body as any).pipe(res)
  } catch {
    res.status(502).json({ error: 'upstream failed' })
  }
})

// ── কুরআন তেলাওয়াত অডিও প্রক্সি ────────────────────────────────
// cdn.islamic.network CORS হেডার পাঠায় না, তাই ব্রাউজার থেকে সরাসরি
// fetch() করে ডাউনলোড করা যায় না। এই প্রক্সি সার্ভার দিক থেকে ফাইলটি
// এনে নিজের CORS হেডারসহ পাঠায়। শুধু যাচাইকৃত কারী সংস্করণ অনুমোদিত।
const QAUDIO_EDITIONS = new Set(['ar.alafasy', 'ar.abdulbasitmurattal', 'ar.abdullahawadaljuhani', 'ar.abdullahbasfar', 'ar.azizalili'])
app.get('/api/qaudio', async (req, res) => {
  const e = String(req.query.e || '')
  const s = Number(req.query.s)
  if (!QAUDIO_EDITIONS.has(e) || !Number.isInteger(s) || s < 1 || s > 114) {
    return res.status(400).json({ error: 'bad request' })
  }
  try {
    const up = await fetch(`https://cdn.islamic.network/quran/audio-surah/128/${e}/${s}.mp3`)
    if (!up.ok || !up.body) return res.status(502).json({ error: 'upstream failed' })
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Access-Control-Allow-Origin', '*')
    const len = up.headers.get('content-length')
    if (len) res.setHeader('Content-Length', len)
    Readable.fromWeb(up.body as any).pipe(res)
  } catch {
    res.status(502).json({ error: 'upstream failed' })
  }
})

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  } else {
    const distDir = path.resolve(__dirname, 'dist')
    app.use(express.static(distDir, {
      setHeaders(res, filePath) {
        // Hashed build assets: cache hard. Entry HTML + service worker: never
        // serve stale, otherwise phones keep requesting chunks from old builds.
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        }
      },
    }))
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return next()
      const indexFile = path.join(distDir, 'index.html')
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        res.sendFile(indexFile)
      } else {
        res.status(404).send('Build output not found. Run npm run build first.')
      }
    })
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Manobseba Foundation + AI server running at http://0.0.0.0:${PORT}`)
  })
}

startServer().catch(err => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
