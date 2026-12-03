import { useEffect, useState } from 'react'
import { Check, ShieldCheck, X, Sun, Moon, Palette, Type, Layers, Image as ImageIcon, Users, ChevronRight, ArrowLeft } from 'lucide-react'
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
  dark,
  setDark,
}: any) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [members, setMembers] = useState<any[]>([])
  const [editors, setEditors] = useState<string[]>(() =>
    Array.isArray(settings?.features?.theme_editors) ? settings.features.theme_editors : []
  )
  const [delegateMsg, setDelegateMsg] = useState('')
  const [section, setSection] = useState<string | null>(null)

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
    b ? { borderColor: color, boxShadow: `0 0 0 2px ${color}`, background: `${color}0d` } : undefined

  const mintOn = !dark && eff.palette === 'mint'
  const darkOn = !!dark
  const pickMint = () => { set('palette', 'mint'); setDark && setDark(false) }
  const pickDark = () => { set('palette', 'green'); setDark && setDark(true) }

  const Group = ({ icon, title, sub, children }: any) => (
    <section className="bg-white rounded-2xl border border-slate-200/70 p-3.5 sm:p-4 space-y-3"
      style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `${color}16`, color }}>{icon}</span>
        <div className="min-w-0">
          <h4 className="font-bold text-sm leading-tight">{title}</h4>
          {sub && <p className="text-[11px] text-gray-500 leading-tight">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  )

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center" onClick={onClose}>
      <div
        className="bg-slate-100 w-full max-w-md mx-auto rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto"
        style={{ boxShadow: '0 24px 48px -16px rgba(10,6,24,.5)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* হেডার */}
        <div className="sticky top-0 z-10 bg-slate-100/90 backdrop-blur px-4 pt-4 pb-2 flex justify-between items-start">
          <div>
            <h3 className="font-extrabold text-lg tracking-tight">থিম ও ব্যাকগ্রাউন্ড</h3>
            <p className="text-[11px] font-semibold flex items-center gap-1" style={{ color }}>
              <ShieldCheck size={13} />
              <span>{isAdmin ? 'অ্যাডমিন নিয়ন্ত্রণ' : 'অ্যাডমিন কর্তৃক অনুমোদিত'}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] rounded-full bg-white border border-slate-200/70 text-gray-500 flex items-center justify-center"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-4 pb-4 space-y-3">
          <p className="text-xs text-gray-500 px-0.5">
            শুধু অ্যাডমিন ও অ্যাডমিনের অনুমতিপ্রাপ্ত সদস্যরাই থিম সেটিংস পরিবর্তন করতে পারেন। ট্যাপ করলেই সাথে সাথে পুরো অ্যাপে প্রিভিউ দেখা যাবে।
          </p>

          {/* লাইভ প্রিভিউ */}
          <div className="rounded-2xl overflow-hidden border border-slate-200/70 bg-white"
            style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
            <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${color}, ${color}88, ${color})` }} />
            <div className="p-3.5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold shrink-0"
                style={{ background: `linear-gradient(150deg, ${color}dd, ${color})` }}>
                {(settings?.org_name || 'ম').slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm truncate" style={{ fontFamily: `${(FONTS[eff.font] || FONTS.classic).head}, sans-serif` }}>
                  {settings?.org_name || 'মানবসেবা ফাউন্ডেশন'}
                </p>
                <p className="text-[11px] text-gray-500 truncate">{SAMPLE}</p>
              </div>
              <span className="text-[11px] font-bold text-white px-3 py-1.5 rounded-full shrink-0" style={{ background: color }}>
                দান করুন
              </span>
            </div>
          </div>

          {/* সেটিংস তালিকা — একটায় ঢুকলে শুধু সেটাই খুলবে */}
          {section === null && (
            <div className="space-y-2">
              {([
                ['appearance', <Sun size={16} key="i" />, 'চেহারা', darkOn ? 'ডার্ক' : 'মিন্ট হালকা'],
                ['bg', <ImageIcon size={16} key="i" />, 'ব্যাকগ্রাউন্ড', (BGS.find(b => b[0] === eff.bg) || [])[2] || ''],
                ['palette', <Palette size={16} key="i" />, 'রঙ', PALETTES[eff.palette]?.label || ''],
                ['font', <Type size={16} key="i" />, 'ফন্ট', (FONTS[eff.font] || FONTS.classic).label],
                ['glass', <Layers size={16} key="i" />, 'কার্ডের ধরন', eff.glass === 'glass' ? 'কাচ (স্বচ্ছ)' : 'সাধারণ'],
                ...((isAdmin || canEditTheme) ? [['apply', <ShieldCheck size={16} key="i" />, 'সবার জন্য প্রয়োগ', 'সব ব্যবহারকারীর জন্য সেভ করুন']] : []),
                ...(isAdmin ? [['editors', <Users size={16} key="i" />, 'থিম পরিবর্তনের অনুমতি', 'কে থিম বদলাতে পারবেন']] : []),
              ] as any[]).map(([k, icon, title, cur]) => (
                <button key={k} type="button" onClick={() => { playSound('tap'); setSection(k) }}
                  className="w-full bg-white rounded-2xl border border-slate-200/70 p-3.5 flex items-center gap-3 text-left"
                  style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${color}16`, color }}>{icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold text-sm">{title}</span>
                    <span className="block text-[11px] text-gray-500 truncate">{cur}</span>
                  </span>
                  <ChevronRight size={18} className="text-gray-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {section !== null && (
            <button type="button" onClick={() => { playSound('tap'); setSection(null) }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200/70 text-sm font-bold">
              <ArrowLeft size={16} /> সব সেটিংস
            </button>
          )}

          {/* চেহারা */}
          {section === 'appearance' && (
          <Group icon={<Sun size={16} />} title="চেহারা" sub="একবার বাছলেই পুরো অ্যাপে প্রয়োগ হবে">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={pickMint}
                className="border rounded-2xl p-2 text-left bg-white" style={on(mintOn)}>
                <span className="block rounded-xl border border-slate-200 overflow-hidden">
                  <span className="block h-9" style={{ background: 'linear-gradient(140deg, #FFFFFF, #EFEBFD)' }} />
                  <span className="block px-2 py-1.5 space-y-1 bg-white">
                    <span className="block h-1.5 w-3/4 rounded-full" style={{ background: '#6349EB' }} />
                    <span className="block h-1.5 w-1/2 rounded-full bg-slate-200" />
                  </span>
                </span>
                <span className="flex items-center gap-1.5 mt-2 text-[13px] font-bold">
                  <Sun size={14} style={{ color: '#6349EB' }} /> মিন্ট হালকা
                  {mintOn && <Check size={14} style={{ color }} />}
                </span>
                <span className="block text-[10px] text-gray-500 mt-0.5">সাদা-ল্যাভেন্ডার পৃষ্ঠ, মিন্ট বেগুনি রঙ</span>
              </button>
              <button type="button" onClick={pickDark}
                className="border rounded-2xl p-2 text-left bg-white" style={on(darkOn)}>
                <span className="block rounded-xl border border-slate-700 overflow-hidden">
                  <span className="block h-9" style={{ background: 'linear-gradient(140deg, #17171B, #090909)' }} />
                  <span className="block px-2 py-1.5 space-y-1" style={{ background: '#101012' }}>
                    <span className="block h-1.5 w-3/4 rounded-full" style={{ background: '#AF50FF' }} />
                    <span className="block h-1.5 w-1/2 rounded-full" style={{ background: '#2A2A30' }} />
                  </span>
                </span>
                <span className="flex items-center gap-1.5 mt-2 text-[13px] font-bold">
                  <Moon size={14} style={{ color: '#AF50FF' }} /> ডার্ক
                  {darkOn && <Check size={14} style={{ color }} />}
                </span>
                <span className="block text-[10px] text-gray-500 mt-0.5">গাঢ় কালো পৃষ্ঠ, সিগন্যাল বেগুনি রঙ</span>
              </button>
            </div>
          </Group>
          )}

          {/* ব্যাকগ্রাউন্ড */}
          {section === 'bg' && (
          <Group icon={<ImageIcon size={16} />} title="ব্যাকগ্রাউন্ড" sub="পুরো অ্যাপের পেছনের দৃশ্য">
            <div className="grid grid-cols-2 gap-2">
              {BGS.map(([k, , name, desc]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set('bg', k)}
                  className="border rounded-xl p-2.5 text-left space-y-0.5 min-h-[44px] bg-white"
                  style={on(eff.bg === k)}
                >
                  <span className="flex items-center justify-between gap-2">
                    <b className="text-sm">{name}</b>
                    {eff.bg === k && <Check size={15} style={{ color }} />}
                  </span>
                  <p className="text-[10px] text-gray-500 leading-snug">{desc}</p>
                </button>
              ))}
            </div>
          </Group>
          )}

          {/* রঙ */}
          {section === 'palette' && (
          <Group icon={<Palette size={16} />} title="রঙ" sub="বাটন, লিংক ও হাইলাইটের প্রধান রঙ">
            <div className="flex flex-wrap gap-3">
              {Object.entries(PALETTES).map(([k, p]) => {
                const c = p.main || '#AF50FF'
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => set('palette', k)}
                    className="flex flex-col items-center gap-1 min-w-[52px]"
                  >
                    <span
                      className="swatch-3d w-10 h-10 rounded-full border-2 border-white flex items-center justify-center text-white"
                      style={{
                        background: c,
                        boxShadow: eff.palette === k ? `0 0 0 3px ${c}` : '0 0 0 1px #cbd5e1',
                      }}
                    >
                      {eff.palette === k && <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className="text-[10px]">{p.label}</span>
                  </button>
                )
              })}
            </div>
          </Group>
          )}

          {/* ফন্ট */}
          {section === 'font' && (
          <Group icon={<Type size={16} />} title="ফন্ট" sub="শিরোনাম ও লেখার ধরন">
            <div className="space-y-2">
              {Object.entries(FONTS).map(([k, f]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set('font', k)}
                  className="w-full border rounded-xl p-3 text-left bg-white"
                  style={on(eff.font === k)}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-gray-500">{f.label}</span>
                    {eff.font === k && <Check size={15} style={{ color }} />}
                  </span>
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
          </Group>
          )}

          {/* কার্ডের ধরন */}
          {section === 'glass' && (
          <Group icon={<Layers size={16} />} title="কার্ডের ধরন" sub="কার্ডের পৃষ্ঠ কেমন দেখাবে">
            <div className="flex gap-2">
              {[
                ['flat', 'সাধারণ'],
                ['glass', 'কাচ (স্বচ্ছ)'],
              ].map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set('glass', k)}
                  className="flex-1 border rounded-xl py-2.5 text-sm font-semibold min-h-[44px] bg-white flex items-center justify-center gap-1.5"
                  style={on(eff.glass === k)}
                >
                  {l}
                  {eff.glass === k && <Check size={15} style={{ color }} />}
                </button>
              ))}
            </div>
          </Group>
          )}

          {section === null && (
          <div className="flex gap-2">
            <button
              type="button"
              className="flex-1 bg-white border border-slate-200/80 rounded-xl py-2.5 text-sm font-semibold min-h-[44px]"
              onClick={() => setUi({})}
            >
              ডিফল্টে ফিরুন
            </button>
            <button
              type="button"
              className="flex-1 text-white font-semibold rounded-xl py-2.5 text-sm min-h-[44px] shadow-[0_10px_20px_-8px_rgba(20,10,50,.45)]"
              style={{ background: color }}
              onClick={onClose}
            >
              প্রিভিউ ঠিক আছে
            </button>
          </div>
          )}

          {(isAdmin || canEditTheme) && section === 'apply' && (
            <section className="bg-white rounded-2xl border border-amber-200 p-3.5 sm:p-4 space-y-2.5"
              style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
              <h4 className="font-bold text-sm">সবার জন্য প্রয়োগ</h4>
              <p className="text-xs text-gray-500">
                এখনকার বাছাই (ব্যাকগ্রাউন্ড, ফন্ট, রঙ, কার্ড) ফাউন্ডেশনের সকল ব্যবহারকারীর জন্য সংরক্ষিত হবে।
              </p>
              <button
                type="button"
                disabled={busy}
                className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl py-2.5 min-h-[44px] disabled:opacity-50 transition"
                onClick={saveDefault}
              >
                {busy ? 'সেভ হচ্ছে...' : 'সবার জন্য ডিফল্ট করুন'}
              </button>
              {msg && <p className="text-xs text-center font-semibold text-emerald-700">{msg}</p>}
            </section>
          )}

          {isAdmin && section === 'editors' && (
            <Group icon={<Users size={16} />} title="থিম পরিবর্তনের অনুমতি" sub="কোন সদস্যরা থিম বদলাতে পারবেন">
              <p className="text-xs text-gray-500">
                অ্যাডমিনের পাশাপাশি নিচের যেকোনো সদস্যকে নির্বাচন করলে তিনিও থিম সেটিংস পরিবর্তন করতে পারবেন।
              </p>
              <div className="max-h-44 overflow-y-auto divide-y border rounded-xl bg-white">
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
                        <span className="min-w-0">
                          <span className="block text-xs font-bold truncate">{m.full_name}</span>
                          <span className="block text-[10px] text-gray-500 truncate">
                            {roleLabel(m.role)}
                            {m.member_code ? ` · ${m.member_code}` : ''}
                          </span>
                        </span>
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
            </Group>
          )}
        </div>
      </div>
    </div>
  )
}
