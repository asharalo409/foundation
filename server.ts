import express from 'express'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  handleChat,
  handleHealth,
  handleHealthSummary,
  handleLegacyParse,
  handleVisionLedger,
} from './api/_aiCore.js'
import {
  handleAzan,
  handleBook,
  handleHolidays,
  handleNews,
  handleQaudio,
  setSecurityHeaders,
} from './api/_proxyCore.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 3000)
const IS_PROD = process.env.NODE_ENV === 'production'

const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  setSecurityHeaders(res)
  next()
})
// AI রুটে রেট লিমিট — প্রতি IP প্রতি মিনিটে সর্বোচ্চ ১২টি অনুরোধ
const aiHits = new Map<string, { count: number; resetAt: number }>()
app.use('/api/ai', (req, res, next) => {
  const now = Date.now()
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim()
  const rec = aiHits.get(ip)
  if (!rec || now > rec.resetAt) {
    aiHits.set(ip, { count: 1, resetAt: now + 60_000 })
    return next()
  }
  rec.count += 1
  if (rec.count > 12) {
    return res.status(429).json({ error: 'অনেক বেশি অনুরোধ — এক মিনিট পর আবার চেষ্টা করুন।' })
  }
  next()
})

// বডি সাইজ সীমা: খাতার ছবি সবচেয়ে বড় (8mb), চ্যাট/ইম্পোর্টে ছবি
// থাকতে পারে (4mb — Vercel-এর 4.5mb প্ল্যাটফর্ম সীমার নিচে), বাকি 1mb।
app.use('/api/ai/vision-ledger', express.json({ limit: '8mb' }))
app.use(['/api/ai/chat', '/api/ai/legacy-parse'], express.json({ limit: '4mb' }))
app.use(express.json({ limit: '1mb' }))

app.get('/api/ai/health', handleHealth)
app.post('/api/ai/health-summary', handleHealthSummary)
app.post('/api/ai/chat', handleChat)
app.post('/api/ai/vision-ledger', handleVisionLedger)
app.post('/api/ai/legacy-parse', handleLegacyParse)

// সংবাদ/ছুটি/বই/আজান/তেলাওয়াত প্রক্সি — মূল লজিক api/_proxyCore.ts-এ,
// Vercel ফাংশনগুলোও (api/news.ts ইত্যাদি) একই হ্যান্ডলার ব্যবহার করে।
app.get('/api/news', handleNews)
app.get('/api/holidays', handleHolidays)
app.get('/api/book', handleBook)
app.get('/api/azan', handleAzan)
app.get('/api/qaudio', handleQaudio)

// JSON বডি পার্সিংয়ের ভুল (বেশি বড় বডি/ভাঙা JSON) — ভেতরের বিবরণ
// না দেখিয়ে পরিষ্কার JSON উত্তর।
app.use((err: any, _req: any, res: any, next: any) => {
  if (res.headersSent) return next(err)
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'অনুরোধটি অনেক বড়।' })
  }
  if (err instanceof SyntaxError) {
    return res.status(400).json({ error: 'ভুল অনুরোধ।' })
  }
  return res.status(500).json({ error: 'সার্ভারে সমস্যা হয়েছে।' })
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
