import { useEffect, useState } from 'react'
import { Check, ShieldCheck, X } from 'lucide-react'
import { BGS, FONTS, PALETTES, loadFont } from './theme'
import { roleLabel } from './roles'
import { playSound } from './sound'

const SAMPLE = 'মানবতার পাশে দাঁড়ানোই আমাদের অঙ্গীকার'

export default function ThemeStudio({
  ui,
  setUi,
  eff,
  isAdmin,
  canEditTheme,
  settings,
  supabase,
  onClose,
  onSaved,
  color,
}: any) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [members, setMembers] = useState<any[]>([])
  const [editors, setEditors] = useState<string[]>(() =>
    Array.isArray(settings?.features?.theme_editors) ? settings.features.theme_editors : []
  )
  const [delegateMsg, setDelegateMsg] = useState('')

  useEffect(() => {
    Object.keys(FONTS).forEach(loadFont)
  }, [])

  useEffect(() => {
    setEditors(Array.isArray(settings?.features?.theme_editors) ? settings.features.theme_editors : [])
  }, [settings?.features?.theme_editors])

  useEffect(() => {
    if (!isAdmin) return
    supabase
      .from('public_members')
      .select('id, full_name, role, member_code, is_active')
      .order('full_name')
      .then(({ data }: any) => setMembers((data || []).filter((m: any) => m.is_active !== false)))
  }, [isAdmin])

  if (!canEditTheme && !isAdmin) return null

  const set = (k: string, v: string) => {
    playSound('tap')
    setUi({ ...ui, [k]: v })
  }

  async function saveDefault() {
    setBusy(true)
    setMsg('')

    // Try delegated RPC first so both Admin and Admin-authorized members can persist site-wide theme
    const rpcRes = await supabase.rpc('save_delegated_theme', {
      p_bg: eff.bg,
      p_font: eff.font,
      p_palette: eff.palette,
      p_glass: eff.glass,
    })

    if (!rpcRes.error) {
      setBusy(false)
      playSound('success')
      setMsg('সবার জন্য ডিফল্ট থিম হিসেবে সেভ হয়েছে।')
      onSaved?.()
      return
    }

    const { error } = await supabase
      .from('settings')
      .update({
        ui_bg: eff.bg,
        ui_font: eff.font,
        ui_palette: eff.palette,
        ui_glass: eff.glass,
      })
      .eq('id', 1)

    setBusy(false)
    if (error) {
      playSound('error')
      setMsg('এই ডিভাইসে থিম প্রয়োগ হয়েছে। সাইট-জুড়ে সেভ করতে অ্যাডমিন অনুমতি বা SQL আপডেট প্রয়োজন: ' + error.message)
      return
    }
    playSound('success')
    setMsg('সবার জন্য ডিফল্ট থিম হিসেবে সেভ হয়েছে।')
    onSaved?.()
  }

  async function toggleThemeEditor(memberId: string) {
    if (!isAdmin) return
    playSound('toggle')
    const exists = editors.includes(memberId)
    const nextEditors = exists ? editors.filter(id => id !== memberId) : [...editors, memberId]
    setEditors(nextEditors)

    const nextFeatures = {
      ...(settings?.features && typeof settings.features === 'object' ? settings.features : {}),
      theme_editors: nextEditors,
    }
    window.dispatchEvent(new CustomEvent('features-updated', { detail: nextFeatures }))
    const { error } = await supabase
      .from('settings')
      .update({ features: nextFeatures })
      .eq('id', 1)

    if (error) {
      setDelegateMsg('সংরক্ষণ ব্যর্থ: ' + error.message)
    } else {
      setDelegateMsg('থিম পরিবর্তনের অনুমতি হালনাগাদ হয়েছে।')
      onSaved?.()
      setTimeout(() => setDelegateMsg(''), 2500)
    }
  }

  const on = (b: boolean): any =>
    b ? { borderColor: color, boxShadow: `0 0 0 2px ${color}` } : undefined

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md mx-auto rounded-t-2xl sm:rounded-2xl p-4 space-y-4 max-h-[92vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-bold text-lg">থিম ও ব্যাকগ্রাউন্ড</h3>
            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <ShieldCheck size={13} />
              <span>{isAdmin ? 'অ্যাডমিন নিয়ন্ত্রণ' : 'অ্যাডমিন কর্তৃক অনুমোদিত'}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] rounded-full hover:bg-gray-100 text-gray-500 flex items-center justify-center"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <p className="text-xs text-gray-500">
          শুধু অ্যাডমিন ও অ্যাডমিনের অনুমতিপ্রাপ্ত সদস্যরাই থিম সেটিংস পরিবর্তন করতে পারেন। ট্যাপ করলেই প্রিভিউ দেখা যাবে।
        </p>

        <div className="space-y-2">
          <p className="font-bold text-sm">ব্যাকগ্রাউন্ড</p>
          <div className="grid grid-cols-2 gap-2">
            {BGS.map(([k, , name, desc]) => (
              <button
                key={k}
                type="button"
                onClick={() => set('bg', k)}
                className="border rounded-xl p-2.5 text-left space-y-0.5 min-h-[44px]"
                style={on(eff.bg === k)}
              >
                <div className="flex items-center gap-2">
                  <b className="text-sm">{name}</b>
                </div>
                <p className="text-[10px] text-gray-500 leading-snug">{desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-bold text-sm">ফন্ট</p>
          <div className="space-y-2">
            {Object.entries(FONTS).map(([k, f]) => (
              <button
                key={k}
                type="button"
                onClick={() => set('font', k)}
                className="w-full border rounded-xl p-3 text-left"
                style={on(eff.font === k)}
              >
                <p className="text-[11px] text-gray-500">{f.label}</p>
                <p
                  className="text-lg leading-snug"
                  style={{ fontFamily: `${f.head}, sans-serif`, fontWeight: 700 }}
                >
                  {SAMPLE}
                </p>
                <p className="text-sm text-gray-600" style={{ fontFamily: `${f.body}, sans-serif` }}>
                  প্রতিটি দান ও খরচের হিসাব আমরা সবার সামনে রাখি।
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-bold text-sm">রঙ</p>
          <div className="flex flex-wrap gap-3">
            {Object.entries(PALETTES).map(([k, p]) => {
              const c = p.main || '#087a43'
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => set('palette', k)}
                  className="flex flex-col items-center gap-1"
                >
                  <span
                    className="w-10 h-10 rounded-full border-2 border-white"
                    style={{
                      background: c,
                      boxShadow: eff.palette === k ? `0 0 0 3px ${c}` : '0 0 0 1px #cbd5e1',
                    }}
                  />
                  <span className="text-[10px]">{p.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-bold text-sm">কার্ডের ধরন</p>
          <div className="flex gap-2">
            {[
              ['flat', 'সাধারণ'],
              ['glass', 'কাচ (স্বচ্ছ)'],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => set('glass', k)}
                className="flex-1 border rounded-xl py-2.5 text-sm font-semibold min-h-[44px]"
                style={on(eff.glass === k)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className="flex-1 border rounded-xl py-2.5 text-sm font-semibold min-h-[44px]"
            onClick={() => setUi({})}
          >
            ডিফল্টে ফিরুন
          </button>
          <button
            type="button"
            className="flex-1 text-white font-semibold rounded-xl py-2.5 text-sm min-h-[44px]"
            style={{ background: color }}
            onClick={onClose}
          >
            প্রিভিউ ঠিক আছে
          </button>
        </div>

        {(isAdmin || canEditTheme) && (
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs text-gray-500">
              সবার জন্য প্রয়োগ: এখনকার বাছাই (ব্যাকগ্রাউন্ড, ফন্ট, রঙ, কার্ড) ফাউন্ডেশনের সকল ব্যবহারকারীর জন্য সংরক্ষিত হবে।
            </p>
            <button
              type="button"
              disabled={busy}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl py-2.5 min-h-[44px] disabled:opacity-50"
              onClick={saveDefault}
            >
              {busy ? 'সেভ হচ্ছে...' : 'সবার জন্য ডিফল্ট করুন'}
            </button>
            {msg && <p className="text-xs text-center font-semibold text-emerald-700">{msg}</p>}
          </div>
        )}

        {isAdmin && (
          <div className="border-t pt-3 space-y-2">
            <p className="font-bold text-sm">কাকে থিম পরিবর্তনের অনুমতি দেবেন?</p>
            <p className="text-xs text-gray-500">
              অ্যাডমিনের পাশাপাশি নিচের যেকোনো সদস্যকে নির্বাচন করলে তিনিও থিম সেটিংস পরিবর্তন করতে পারবেন।
            </p>
            <div className="max-h-44 overflow-y-auto divide-y border rounded-xl">
              {members
                .filter(m => m.role !== 'admin')
                .map(m => {
                  const granted = editors.includes(m.id)
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleThemeEditor(m.id)}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-gray-50 min-h-[44px]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{m.full_name}</p>
                        <p className="text-[10px] text-gray-500 truncate">
                          {roleLabel(m.role)}
                          {m.member_code ? ` · ${m.member_code}` : ''}
                        </p>
                      </div>
                      <span
                        className={
                          'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ' +
                          (granted
                            ? 'bg-green-600 border-green-600 text-white'
                            : 'border-gray-300 bg-white')
                        }
                      >
                        {granted && <Check size={14} strokeWidth={2.5} />}
                      </span>
                    </button>
                  )
                })}
            </div>
            {delegateMsg && (
              <p className="text-xs text-center font-semibold text-emerald-700">{delegateMsg}</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
