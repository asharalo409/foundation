import { MINI_TOOLS } from './MiniTools'
import { EXTRA_TOOLS } from './MiniTools2'
import { MORE_TOOLS } from './MiniTools3'
import { MORE_TOOLS_4 } from './MiniTools4'
import { MORE_TOOLS_5 } from './MiniTools5'
import { MORE_TOOLS_6 } from './MiniTools6'
import { BOOK_TOOL } from './Books'

/* পছন্দ (পিন) — যেকোনো টুল বা ইসলামিক আইটেম হোমপেজে পিন করা যায়।
   তথ্য শুধু এই ডিভাইসে (localStorage) থাকে। পিনে চাপ দিলে সংশ্লিষ্ট
   পেজে গিয়ে ওই আইটেমটাই সরাসরি খুলে যায় (sessionStorage ডিপ-লিংক)। */

export type FavItem = { id: string; label: string; tab: 'tools' | 'islamic'; sub: string; kind: 'tool' | 'isl' }

const ISL_LABELS: Record<string, string> = {
  tracker: 'নামাজ ট্র্যাকার', calendar: 'নামাজের ক্যালেন্ডার', roza: 'রোযা', quran: 'কুরআন',
  hafezi: 'হাফেজি কুরআন', hadith: 'হাদিস', dua: 'দোয়া', asma: 'আসমাউল হুসনা', bookmarks: 'বুকমার্ক',
  tasbih: 'তাসবীহ', amol: 'আমল ট্র্যাকার', qibla: 'কিবলা', zakat: 'যাকাত', namaz: 'নামাজ শিক্ষা', tilawat: 'কুরআন তেলাওয়াত', books: 'কিতাবখানা',
  sunnah: 'সুন্নাহ', quiz: 'তালীম কুইজ', hajj: 'হজ্জ ও উমরা', mosque: 'মসজিদ খুঁজি',
  names: 'ইসলামিক নাম', days: 'গুরুত্বপূর্ণ দিন',
}

export const FAV_CATALOG: FavItem[] = [
  { id: 'tool:news', label: 'সংবাদ', tab: 'tools', sub: 'news', kind: 'tool' },
  { id: 'tool:holidays', label: 'সরকারি ছুটি', tab: 'tools', sub: 'holidays', kind: 'tool' },
  { id: 'tool:fx', label: 'ডলার-টাকার রেট', tab: 'tools', sub: 'fx', kind: 'tool' },
  { id: 'tool:disaster', label: 'ভূমিকম্প লাইভ', tab: 'tools', sub: 'disaster', kind: 'tool' },
  ...[...MINI_TOOLS, ...EXTRA_TOOLS, ...MORE_TOOLS, ...MORE_TOOLS_4, ...MORE_TOOLS_5, ...MORE_TOOLS_6, BOOK_TOOL].map(t => ({ id: 'tool:' + t.key, label: t.label, tab: 'tools' as const, sub: t.key, kind: 'tool' as const })),
  ...Object.entries(ISL_LABELS).map(([sub, label]) => ({ id: 'isl:' + sub, label, tab: 'islamic' as const, sub, kind: 'isl' as const })),
]

export const favById = (id: string) => FAV_CATALOG.find(f => f.id === id)

const KEY = 'fav-pins-v1'
export function getPins(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter(id => favById(id)) : []
  } catch { return [] }
}
export function setPins(ids: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)) } catch {}
  try { window.dispatchEvent(new CustomEvent('fav-pins')) } catch {}
}
export function togglePin(id: string): boolean {
  const cur = getPins()
  const has = cur.includes(id)
  setPins(has ? cur.filter(x => x !== id) : [...cur, id])
  return !has
}

/* পিনে চাপ → পেজ বদলানোর আগে ডিপ-লিংক রেখে যাও; গন্তব্য পেজ মাউন্টে পড়ে খুলবে */
export function openFav(item: FavItem) {
  try { sessionStorage.setItem(item.tab === 'tools' ? 'open-tool' : 'open-islamic', item.sub) } catch {}
}
export function takeDeepLink(kind: 'open-tool' | 'open-islamic'): string | null {
  try {
    const v = sessionStorage.getItem(kind)
    if (v) sessionStorage.removeItem(kind)
    return v
  } catch { return null }
}

/* টাইল সাজানোর ক্রম (বিভাগভিত্তিক) */
export function getOrder(storeKey: string): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}
export function setOrder(storeKey: string, o: Record<string, string[]>) {
  try { localStorage.setItem(storeKey, JSON.stringify(o)) } catch {}
}
export function applyOrder<T extends { key: string }>(tiles: T[], order?: string[]): T[] {
  if (!order || !order.length) return tiles
  const pos = new Map(order.map((k, i) => [k, i]))
  return [...tiles].sort((a, b) => (pos.get(a.key) ?? 999) - (pos.get(b.key) ?? 999))
}
