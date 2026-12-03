import { supabase } from './supabase'

/* নিজের টুল প্যাক — ব্যবহারকারী নিজে নাম দিয়ে প্যাক বানাতে পারেন:
   যেকোনো সংখ্যক টুল/ইসলামিক টাইল বেছে, নাম বদলে, সাজিয়ে রাখা যায়।
   - ব্যক্তিগত প্যাক: localStorage (`tool-packs-v1:<userId>`) — সম্পূর্ণ
     অফলাইনে কাজ করে, প্রতি অ্যাকাউন্টে আলাদা। সর্বোচ্চ ২০টি প্যাক।
   - সবার প্যাক (অ্যাডমিন): settings রো-এর features.tool_packs_global
     JSON-এ থাকে; সবাই দেখে, শুধু অ্যাডমিন বদলাতে পারেন। অফলাইনের জন্য
     সর্বশেষ পাওয়া তালিকা localStorage-এ ক্যাশ থাকে।
   - ডিভাইস-সিঙ্ক (ঐচ্ছিক): প্রকল্পের রুটে supabase-tool-packs.sql
     চালালে tool_packs টেবিল তৈরি হয়; টেবিল থাকলে প্যাক নিজে নিজে
     সিঙ্ক হয়, না থাকলে নীরবে শুধু এই ফোনেই থাকে (কোনো এরর দেখায় না)। */

export type PackItem = { ref: string; label?: string }
export type ToolPack = { id: string; name: string; items: PackItem[]; updatedAt: number; global?: boolean }

export const MAX_PACKS = 20
const LS_PREFIX = 'tool-packs-v1'
const GLOBAL_CACHE_KEY = 'tool-packs-global-cache-v1'
const SYNCED_KEY = 'tool-packs-synced-v1'

export function newPackId(): string {
  try {
    if ((crypto as any).randomUUID) return (crypto as any).randomUUID()
  } catch {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16)
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

const localKey = (uid?: string | null) => LS_PREFIX + ':' + (uid || 'guest')
const syncedKey = (uid?: string | null) => SYNCED_KEY + ':' + (uid || 'guest')

function cleanPack(p: any): ToolPack | null {
  if (!p || typeof p.name !== 'string' || !Array.isArray(p.items)) return null
  return {
    id: String(p.id || newPackId()),
    name: p.name,
    items: p.items.filter((i: any) => i && typeof i.ref === 'string').map((i: any) => ({ ref: i.ref, label: typeof i.label === 'string' && i.label ? i.label : undefined })),
    updatedAt: Number(p.updatedAt) || 0,
    global: !!p.global,
  }
}
const cleanList = (v: any): ToolPack[] => (Array.isArray(v) ? v.map(cleanPack).filter(Boolean) as ToolPack[] : [])

export function loadLocalPacks(uid?: string | null): ToolPack[] {
  try { return cleanList(JSON.parse(localStorage.getItem(localKey(uid)) || '[]')) } catch { return [] }
}
export function saveLocalPacks(uid: string | null | undefined, packs: ToolPack[]) {
  try { localStorage.setItem(localKey(uid), JSON.stringify(packs)) } catch {}
}
export function loadGlobalCache(): ToolPack[] {
  try { return cleanList(JSON.parse(localStorage.getItem(GLOBAL_CACHE_KEY) || '[]')) } catch { return [] }
}
export function saveGlobalCache(packs: ToolPack[]) {
  try { localStorage.setItem(GLOBAL_CACHE_KEY, JSON.stringify(packs)) } catch {}
}

/* ── ঐচ্ছিক সিঙ্ক (tool_packs টেবিল থাকলে) ─────────────────────
   টেবিল না থাকলে select-এ error আসে → enabled:false, কোনো বার্তা নয়। */
export type SyncResult = { enabled: boolean; packs: ToolPack[]; tableGlobals: ToolPack[] }

export async function syncToolPacks(uid: string | null | undefined, local: ToolPack[]): Promise<SyncResult> {
  if (!uid || !supabase) return { enabled: false, packs: local, tableGlobals: [] }
  try {
    const { data, error } = await supabase.from('tool_packs').select('id, name, items, is_global, updated_at')
    if (error) return { enabled: false, packs: local, tableGlobals: [] }
    const rows: any[] = data || []
    const remotePersonal = cleanList(rows.filter(r => !r.is_global).map(r => ({
      id: r.id, name: r.name, items: r.items, updatedAt: Date.parse(r.updated_at) || 0,
    })))
    const tableGlobals = cleanList(rows.filter(r => r.is_global).map(r => ({
      id: r.id, name: r.name, items: r.items, updatedAt: Date.parse(r.updated_at) || 0, global: true,
    })))
    /* মার্জ: id অনুযায়ী, যেটির updatedAt বেশি সেটি জেতে */
    const byId = new Map<string, ToolPack>()
    remotePersonal.forEach(p => byId.set(p.id, p))
    local.forEach(p => { const r = byId.get(p.id); if (!r || p.updatedAt >= r.updatedAt) byId.set(p.id, p) })
    /* মুছে ফেলা প্যাক: আগে সিঙ্ক হয়েছিল, এখন লোকালে নেই → সার্ভার থেকেও মুছুন */
    let prevSynced: string[] = []
    try { prevSynced = JSON.parse(localStorage.getItem(syncedKey(uid)) || '[]') } catch {}
    const localIds = new Set(local.map(p => p.id))
    const toDelete = prevSynced.filter(id => !localIds.has(id) && byId.has(id))
    const merged = [...byId.values()].filter(p => !toDelete.includes(p.id))
    /* পুশ: মার্জ করা তালিকা upsert */
    if (merged.length) {
      const payload = merged.map(p => ({
        id: p.id, user_id: uid, name: p.name, items: p.items,
        is_global: false, updated_at: new Date(p.updatedAt || Date.now()).toISOString(),
      }))
      const up = await supabase.from('tool_packs').upsert(payload, { onConflict: 'id' })
      if (up.error) return { enabled: false, packs: local, tableGlobals }
    }
    for (const id of toDelete) {
      await supabase.from('tool_packs').delete().eq('id', id)
    }
    try { localStorage.setItem(syncedKey(uid), JSON.stringify(merged.map(p => p.id))) } catch {}
    return { enabled: true, packs: merged, tableGlobals }
  } catch {
    return { enabled: false, packs: local, tableGlobals: [] }
  }
}
