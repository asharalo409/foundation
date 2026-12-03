import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Globe, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { FAV_CATALOG, favById } from './favs'
import { MAX_PACKS, loadGlobalCache, loadLocalPacks, newPackId, saveGlobalCache, saveLocalPacks, syncToolPacks } from './toolPacks'
import type { PackItem, ToolPack } from './toolPacks'
import { Ic } from './UI'
import { playSound } from './sound'
import { bn } from './MiniTools'

/* টুল প্যাক — একটাই ডেটা মডেল (toolPacks.ts), একটাই এডিটর।
   সেটিংস (সাধারণ → আমার টুল প্যাক / অ্যাডমিন → সবার জন্য প্যাক) এবং
   টুলস পেজ — দুই জায়গা থেকেই একই এডিটর খোলে; বদল সাথে সাথে সব
   জায়গায় দেখা যায় ('tool-packs-changed' ইভেন্ট + localStorage)। */

const VIOLET = '#6349EB'
const inp = 'w-full border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:border-violet-500 text-sm'
const lbl = 'block text-xs font-bold text-gray-500 mb-1'
export const packChanged = () => { try { window.dispatchEvent(new CustomEvent('tool-packs-changed')) } catch {} }

export function usePackStore(ctx: any) {
  const uid: string | null = ctx?.user?.id || null
  const sb = ctx?.supabase
  const isAdmin = !!ctx?.isAdmin || !!ctx?.canAdmin
  const [personal, setPersonal] = useState<ToolPack[]>(() => loadLocalPacks(uid))
  const [globals, setGlobals] = useState<ToolPack[]>(() => loadGlobalCache())
  const [syncOn, setSyncOn] = useState(false)

  const settingsGlobals = useMemo(() => {
    const g = ctx?.settings?.features?.tool_packs_global
    return Array.isArray(g) ? g : null
  }, [ctx?.settings])

  useEffect(() => { setPersonal(loadLocalPacks(uid)) }, [uid])
  useEffect(() => {
    if (settingsGlobals) {
      const cleaned = settingsGlobals.filter((p: any) => p && typeof p.name === 'string' && Array.isArray(p.items))
        .map((p: any) => ({ id: String(p.id || ''), name: p.name, items: p.items, updatedAt: Number(p.updatedAt) || 0, global: true }))
      setGlobals(cleaned)
      saveGlobalCache(cleaned)
    }
  }, [settingsGlobals])

  useEffect(() => {
    let dead = false
    const run = async () => {
      const local = loadLocalPacks(uid)
      const res = await syncToolPacks(uid, local)
      if (dead) return
      setSyncOn(res.enabled)
      if (res.enabled) {
        setPersonal(res.packs)
        saveLocalPacks(uid, res.packs)
        if (res.tableGlobals.length) {
          setGlobals(prev => {
            const byId = new Map(prev.map(p => [p.id, p]))
            res.tableGlobals.forEach(p => byId.set(p.id, p))
            return [...byId.values()]
          })
        }
      }
    }
    run()
    const onCh = () => { setPersonal(loadLocalPacks(uid)) }
    window.addEventListener('tool-packs-changed', onCh)
    return () => { dead = true; window.removeEventListener('tool-packs-changed', onCh) }
  }, [uid])

  const savePersonal = (packs: ToolPack[]) => {
    setPersonal(packs)
    saveLocalPacks(uid, packs)
    packChanged()
    /* সুযোগ পেলেই সিঙ্ক (টেবিল থাকলে) — ব্যর্থ হলে নীরব */
    syncToolPacks(uid, packs).then(res => { if (res.enabled) setSyncOn(true) }).catch(() => {})
  }

  const saveGlobals = async (packs: ToolPack[]): Promise<boolean> => {
    if (!sb) { setGlobals(packs); saveGlobalCache(packs); return true }
    const cur = ctx?.settings?.features && typeof ctx.settings.features === 'object' ? ctx.settings.features : {}
    const next = { ...cur, tool_packs_global: packs }
    try { window.dispatchEvent(new CustomEvent('features-updated', { detail: next })) } catch {}
    const { error } = await sb.from('settings').update({ features: next }).eq('id', 1)
    if (error) return false
    setGlobals(packs)
    saveGlobalCache(packs)
    ctx?.reloadSettings?.()
    packChanged()
    return true
  }

  return { uid, personal, globals, savePersonal, saveGlobals, isAdmin, syncOn }
}

/* ── প্যাক এডিটর (নাম + টুল বাছাই + নাম বদল + সাজানো) ── */
export function PackEditor({ initial, onSave, onCancel }: {
  initial: ToolPack
  onSave: (p: ToolPack) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [items, setItems] = useState<PackItem[]>(initial.items)
  const [q, setQ] = useState('')
  const chosen = new Map(items.map(i => [i.ref, i]))
  const list = FAV_CATALOG.filter(f => !q || f.label.toLowerCase().includes(q.trim().toLowerCase()))

  const toggle = (ref: string) => {
    playSound('tap')
    setItems(prev => chosen.has(ref) ? prev.filter(i => i.ref !== ref) : [...prev, { ref }])
  }
  const move = (idx: number, dir: number) => {
    const j = idx + dir
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setItems(next)
  }
  const save = () => {
    if (!name.trim() || items.length === 0) return
    onSave({ ...initial, name: name.trim(), items, updatedAt: Date.now() })
  }

  return (
    <div className="space-y-3">
      <div>
        <label className={lbl}>প্যাকের নাম</label>
        <input className={inp} value={name} onChange={e => setName(e.target.value)} placeholder="যেমন: আমার পড়াশোনার টুলস" maxLength={60} />
      </div>
      {items.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/70 p-3 space-y-2 shadow-sm">
          <p className="text-xs font-extrabold text-gray-400">বাছাই করা ({bn(items.length)}টি) — নাম বদলাতে ও সাজাতে পারবেন</p>
          {items.map((it, idx) => (
            <div key={it.ref} className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0" style={{ background: VIOLET + '14', color: VIOLET }}>
                {it.ref.startsWith('isl:') ? 'ইসলামিক' : 'টুল'}
              </span>
              <input className={inp + ' !py-2 flex-1'} value={it.label ?? favById(it.ref)?.label ?? it.ref}
                onChange={e => setItems(items.map((x, j) => j === idx ? { ...x, label: e.target.value } : x))} />
              <button type="button" aria-label="উপরে" className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-30" disabled={idx === 0} onClick={() => move(idx, -1)}><Ic i={ChevronUp} s={15} /></button>
              <button type="button" aria-label="নিচে" className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-30" disabled={idx === items.length - 1} onClick={() => move(idx, 1)}><Ic i={ChevronDown} s={15} /></button>
              <button type="button" aria-label="বাদ দিন" className="w-8 h-8 rounded-lg border border-red-200 text-red-500 flex items-center justify-center shrink-0" onClick={() => toggle(it.ref)}><Ic i={X} s={15} /></button>
            </div>
          ))}
        </div>
      )}
      <div>
        <label className={lbl}>টুল/সেবা বাছুন (যত খুশি)</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 flex"><Ic i={Search} s={16} /></span>
          <input className={inp + ' !pl-9'} value={q} onChange={e => setQ(e.target.value)} placeholder="খুঁজুন — যেমন: যাকাত, ক্যালকুলেটর..." />
        </div>
      </div>
      <div className="max-h-80 overflow-y-auto divide-y border rounded-2xl bg-white">
        {list.map(f => {
          const on = chosen.has(f.id)
          return (
            <button key={f.id} type="button" onClick={() => toggle(f.id)}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-gray-50 min-h-[44px]">
              <span className="min-w-0">
                <span className="block text-[13px] font-bold truncate">{f.label}</span>
                <span className="block text-[10px] text-gray-400">{f.kind === 'tool' ? 'টুলস' : 'ইসলামিক কর্নার'}</span>
              </span>
              <span className={'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ' + (on ? 'text-white' : 'border-gray-300')}
                style={on ? { background: VIOLET, borderColor: VIOLET } : undefined}>{on ? <Ic i={Check} s={13} /> : ''}</span>
            </button>
          )
        })}
        {list.length === 0 && <p className="text-sm text-gray-400 text-center py-4">পাওয়া যায়নি</p>}
      </div>
      <div className="flex gap-2">
        <button type="button" className="flex-1 text-white rounded-xl py-3 font-bold disabled:opacity-40" style={{ background: VIOLET }}
          disabled={!name.trim() || items.length === 0} onClick={save}>প্যাক সেভ করুন</button>
        <button type="button" className="px-5 border rounded-xl py-3 font-bold bg-white" onClick={onCancel}>বাতিল</button>
      </div>
    </div>
  )
}

/* ── ম্যানেজার (সেটিংসে ব্যবহৃত): তালিকা + তৈরি/সম্পাদনা/মোছা ── */
export default function PackManager({ ctx, mode }: { ctx: any; mode: 'personal' | 'global' }) {
  const store = usePackStore(ctx)
  const packs = mode === 'personal' ? store.personal : store.globals
  const [editing, setEditing] = useState<ToolPack | null>(null)
  const [msg, setMsg] = useState('')
  const save = mode === 'personal' ? store.savePersonal : store.saveGlobals

  const doSave = async (p: ToolPack) => {
    const exists = packs.some(x => x.id === p.id)
    const next = exists ? packs.map(x => x.id === p.id ? p : x) : [...packs, p]
    const ok = await (save as any)(next)
    if (ok === false) { setMsg('সেভ ব্যর্থ হয়েছে — আবার চেষ্টা করুন।'); return }
    setEditing(null)
    setMsg('প্যাক সেভ হয়েছে ✓')
  }
  const doDelete = async (id: string) => {
    const ok = await (save as any)(packs.filter(p => p.id !== id))
    if (ok === false) setMsg('মোছা ব্যর্থ হয়েছে।')
  }

  if (editing) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-bold">{packs.some(p => p.id === editing.id) ? 'প্যাক সম্পাদনা' : 'নতুন প্যাক তৈরি'}</p>
        <PackEditor initial={editing} onSave={doSave} onCancel={() => setEditing(null)} />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {msg && <p className="text-sm font-bold text-center rounded-xl px-3 py-2" style={{ background: '#6349EB10', color: VIOLET }}>{msg}</p>}
      <div className="bg-white rounded-2xl border border-slate-200/70 p-4 space-y-2 shadow-sm">
        <p className="text-sm text-gray-600 leading-relaxed">
          {mode === 'personal'
            ? <>নিজের পছন্দের টুল দিয়ে নিজের নামে প্যাক বানান — টুলস পেজে এক চাপে সবগুলো পাবেন। প্যাক এই ফোনে সেভ থাকে, ইন্টারনেট ছাড়াই চলে। {store.syncOn ? 'সিঙ্ক চালু আছে — অন্য ডিভাইসেও প্যাক পৌঁছাবে।' : 'সিঙ্ক টেবিল চালু হলে (supabase-tool-packs.sql) প্যাক অন্য ডিভাইসেও যাবে।'}</>
            : <>অ্যাডমিন হিসেবে সবার জন্য প্যাক বানান — সব ব্যবহারকারী টুলস পেজে "সবার জন্য" ব্যাজসহ দেখতে পাবেন। শুধু অ্যাডমিনই বদলাতে/মুছতে পারবেন।</>}
        </p>
        <button type="button" disabled={packs.length >= MAX_PACKS}
          className="w-full text-white rounded-xl py-3 font-bold disabled:opacity-40 flex items-center justify-center gap-2"
          style={{ background: VIOLET }}
          onClick={() => { playSound('tap'); setEditing({ id: newPackId(), name: '', items: [], updatedAt: Date.now(), global: mode === 'global' }) }}>
          <Ic i={Plus} s={17} /> নতুন প্যাক তৈরি {packs.length >= MAX_PACKS ? `(সর্বোচ্চ ${bn(MAX_PACKS)}টি)` : ''}
        </button>
      </div>
      {packs.length === 0 && <p className="text-sm text-gray-400 text-center py-3">এখনো কোনো প্যাক নেই — উপরের বাটনে প্রথম প্যাকটি বানান।</p>}
      {packs.map(p => (
        <div key={p.id} className="bg-white rounded-2xl border border-slate-200/70 p-3.5 flex items-center gap-3 shadow-sm">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: VIOLET + '14', color: VIOLET }}>
            <Ic i={mode === 'global' ? Globe : Package} s={18} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-sm truncate">{p.name}</span>
            <span className="block text-[11px] text-gray-500">{bn(p.items.length)}টি টুল/সেবা</span>
          </span>
          <button type="button" aria-label="সম্পাদনা" className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0" onClick={() => setEditing(p)}><Ic i={Pencil} s={15} /></button>
          <button type="button" aria-label="মুছুন" className="w-9 h-9 rounded-xl border border-red-200 text-red-500 flex items-center justify-center shrink-0" onClick={() => doDelete(p.id)}><Ic i={Trash2} s={15} /></button>
        </div>
      ))}
    </div>
  )
}

/* ── খোলা টুলের ভেতরে "প্যাকে যোগ করো" বাটন ── */
export function AddToPackButton({ ctx, toolRef }: { ctx: any; toolRef: string }) {
  const store = usePackStore(ctx)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState<ToolPack | null>(null)
  const inPack = (p: ToolPack) => p.items.some(i => i.ref === toolRef)

  const toggleIn = (p: ToolPack, global: boolean) => {
    const next = inPack(p)
      ? { ...p, items: p.items.filter(i => i.ref !== toolRef), updatedAt: Date.now() }
      : { ...p, items: [...p.items, { ref: toolRef }], updatedAt: Date.now() }
    if (global) store.saveGlobals(store.globals.map(x => x.id === p.id ? next : x))
    else store.savePersonal(store.personal.map(x => x.id === p.id ? next : x))
  }

  return (
    <>
      <button type="button" onClick={() => { playSound('tap'); setOpen(true) }}
        className="px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 bg-white"
        style={{ color: VIOLET, borderColor: VIOLET + '55' }}>
        <Ic i={Package} s={14} /> প্যাকে যোগ করো
      </button>
      {open && (
        <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-3" style={{ background: 'rgba(10,6,24,.55)' }} onClick={() => { setOpen(false); setCreating(null) }}>
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[82vh] overflow-y-auto p-4 space-y-3" onClick={e => e.stopPropagation()}>
            {creating ? (
              <>
                <p className="font-extrabold">নতুন প্যাক — এই টুলটি ভেতরে থাকবে</p>
                <PackEditor initial={creating}
                  onSave={p => {
                    if (p.global) store.saveGlobals([...store.globals, p])
                    else store.savePersonal([...store.personal, p])
                    setCreating(null); setOpen(false)
                  }}
                  onCancel={() => setCreating(null)} />
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="font-extrabold">কোন প্যাকে যোগ করবেন?</p>
                  <button type="button" aria-label="বন্ধ" onClick={() => setOpen(false)} className="w-8 h-8 rounded-lg border flex items-center justify-center"><Ic i={X} s={15} /></button>
                </div>
                {store.personal.length === 0 && store.globals.length === 0 && (
                  <p className="text-sm text-gray-500">এখনো কোনো প্যাক নেই — নতুন প্যাক বানিয়ে এই টুলটি যোগ করুন।</p>
                )}
                {store.personal.map(p => (
                  <button key={p.id} type="button" onClick={() => toggleIn(p, false)}
                    className="w-full flex items-center gap-3 border rounded-2xl px-3 py-2.5 text-left">
                    <span className="flex-1 min-w-0"><span className="block font-bold text-sm truncate">{p.name}</span>
                      <span className="block text-[11px] text-gray-500">{bn(p.items.length)}টি আইটেম</span></span>
                    <span className={'w-6 h-6 rounded-lg flex items-center justify-center border ' + (inPack(p) ? 'text-white' : 'border-gray-300')}
                      style={inPack(p) ? { background: VIOLET, borderColor: VIOLET } : undefined}>{inPack(p) ? <Ic i={Check} s={13} /> : ''}</span>
                  </button>
                ))}
                {store.isAdmin && store.globals.map(p => (
                  <button key={p.id} type="button" onClick={() => toggleIn(p, true)}
                    className="w-full flex items-center gap-3 border rounded-2xl px-3 py-2.5 text-left">
                    <span className="flex-1 min-w-0"><span className="block font-bold text-sm truncate">{p.name} <span className="text-[10px] text-white px-1.5 py-0.5 rounded-md" style={{ background: '#059669' }}>সবার জন্য</span></span>
                      <span className="block text-[11px] text-gray-500">{bn(p.items.length)}টি আইটেম</span></span>
                    <span className={'w-6 h-6 rounded-lg flex items-center justify-center border ' + (inPack(p) ? 'text-white' : 'border-gray-300')}
                      style={inPack(p) ? { background: VIOLET, borderColor: VIOLET } : undefined}>{inPack(p) ? <Ic i={Check} s={13} /> : ''}</span>
                  </button>
                ))}
                <button type="button" className="w-full text-white rounded-xl py-3 font-bold flex items-center justify-center gap-2" style={{ background: VIOLET }}
                  onClick={() => setCreating({ id: newPackId(), name: '', items: [{ ref: toolRef }], updatedAt: Date.now() })}>
                  <Ic i={Plus} s={16} /> নতুন প্যাক তৈরি
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
