/* অফলাইন ক্যাশ — শেষ সফল ডেটা localStorage-এ রাখা হয়।
   নেট না থাকলে বা ফেচ ব্যর্থ হলে ক্যাশ থেকে দেখানো হয় এবং
   'offline-cache-used' ইভেন্ট ছোঁড়া হয়, যাতে Offline.tsx
   "অফলাইন — আগের তথ্য দেখানো হচ্ছে" ব্যানার দেখাতে পারে। */

const PREFIX = 'cache-v1:'
const ENABLED_KEY = 'offline-cache-on'

export function cacheEnabled(): boolean {
  try { return localStorage.getItem(ENABLED_KEY) !== '0' } catch { return true }
}
export function setCacheEnabled(on: boolean) {
  try { localStorage.setItem(ENABLED_KEY, on ? '1' : '0') } catch {}
}

export type Cached<T> = { at: number; data: T }

export function cacheSet<T>(key: string, data: T) {
  if (!cacheEnabled()) return
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data })) } catch {}
}

export function cacheGet<T>(key: string): Cached<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const p = JSON.parse(raw)
    return p && typeof p.at === 'number' ? (p as Cached<T>) : null
  } catch { return null }
}

export function markStaleUsed() {
  try { window.dispatchEvent(new CustomEvent('offline-cache-used')) } catch {}
}

/* ফেচ সফল হলে ক্যাশে রাখো; ব্যর্থ/খালি হলে ক্যাশ ফেরত দাও (থাকলে)।
   ফল: { data, stale } — stale=true মানে আগের তথ্য দেখানো হচ্ছে। */
export async function withCache<T>(
  key: string,
  fetcher: () => Promise<T | null | undefined>,
  isEmpty?: (d: T) => boolean,
): Promise<{ data: T | null; stale: boolean }> {
  try {
    const fresh = await fetcher()
    if (fresh != null && !(isEmpty && isEmpty(fresh))) {
      cacheSet(key, fresh)
      return { data: fresh, stale: false }
    }
    throw new Error('empty')
  } catch {
    const c = cacheGet<T>(key)
    if (c) {
      markStaleUsed()
      return { data: c.data, stale: true }
    }
    return { data: null, stale: false }
  }
}

export function clearAppCache() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(PREFIX)) keys.push(k)
    }
    keys.forEach(k => localStorage.removeItem(k))
  } catch {}
}

export function cacheSizeLabel(): string {
  let n = 0
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(PREFIX)) n++
    }
  } catch {}
  return String(n)
}
