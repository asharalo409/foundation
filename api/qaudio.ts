// কুরআন তেলাওয়াত অডিও প্রক্সি (Vercel) — cdn.islamic.network CORS দেয় না,
// তাই ডাউনলোডের জন্য সার্ভার দিক থেকে এনে CORS হেডারসহ পাঠানো হয়।
import { Readable } from 'node:stream'

const EDITIONS = new Set(['ar.alafasy', 'ar.abdulbasitmurattal', 'ar.abdullahawadaljuhani', 'ar.abdullahbasfar', 'ar.azizalili'])

export default async function handler(req: any, res: any) {
  const e = String(req.query?.e || '')
  const s = Number(req.query?.s)
  if (!EDITIONS.has(e) || !Number.isInteger(s) || s < 1 || s > 114) {
    res.status(400).json({ error: 'bad request' })
    return
  }
  try {
    const up = await fetch(`https://cdn.islamic.network/quran/audio-surah/128/${e}/${s}.mp3`)
    if (!up.ok || !up.body) { res.status(502).json({ error: 'upstream failed' }); return }
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Access-Control-Allow-Origin', '*')
    const len = up.headers.get('content-length')
    if (len) res.setHeader('Content-Length', len)
    Readable.fromWeb(up.body as any).pipe(res)
  } catch {
    res.status(502).json({ error: 'upstream failed' })
  }
}
