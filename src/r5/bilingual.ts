/* MyMemory ফ্রি API দিয়ে বাংলা → ইংরেজি অনুবাদ — ব্যর্থ হলে '' (কখনো throw নয়) */
function timeoutSignal(ms: number): AbortSignal | undefined {
  try {
    if (typeof (AbortSignal as any).timeout === 'function') return (AbortSignal as any).timeout(ms)
  } catch {}
  try {
    const c = new AbortController()
    setTimeout(() => { try { c.abort() } catch {} }, ms)
    return c.signal
  } catch { return undefined }
}

export async function translateBnToEn(text: string): Promise<string> {
  try {
    if (!text || !text.trim()) return ''
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 450))}&langpair=bn|en`
    const r = await fetch(url, { signal: timeoutSignal(7000) })
    if (!r.ok) return ''
    const j: any = await r.json()
    const status = j?.responseStatus
    if (!(status === 200 || status === '200')) return ''
    const out = j?.responseData?.translatedText
    if (typeof out !== 'string' || !out.trim()) return ''
    if (/MYMEMORY WARNING|QUOTA|INVALID/i.test(out)) return ''
    if (out.trim() === text.trim()) return ''
    return out
  } catch { return '' }
}

let availCache: boolean | null = null
export async function myMemoryAvailable(): Promise<boolean> {
  if (availCache !== null) return availCache
  try {
    const probe = 'আসসালামু আলাইকুম'
    const out = await translateBnToEn(probe)
    availCache = !!out && out !== probe
  } catch { availCache = false }
  return availCache
}
