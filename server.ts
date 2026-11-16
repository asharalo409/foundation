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
    app.use(express.static(distDir))
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return next()
      const indexFile = path.join(distDir, 'index.html')
      if (fs.existsSync(indexFile)) {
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
