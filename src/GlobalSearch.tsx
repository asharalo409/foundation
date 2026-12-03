import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronRight,
  HeartHandshake,
  Loader2,
  Megaphone,
  Search,
  Users,
  X,
} from 'lucide-react'
import { fmtDT } from './time'
import VoiceSearchButton from './r5/voicesearch'
import { roleLabel } from './roles'
import type { Tab } from './menu'
import { playSound } from './sound'

type FilterKind = 'all' | 'notices' | 'members' | 'donations'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')
const KINDS: Record<string, string> = {
  notice: 'নোটিশ',
  resolution: 'রেজুলেশন',
  press: 'প্রেস রিলিজ',
  gallery: 'গ্যালারি',
}

export default function GlobalSearch({
  open,
  onClose,
  supabase,
  settings,
  isMember,
  go,
}: {
  open: boolean
  onClose: () => void
  supabase: any
  settings: any
  isMember: boolean
  go: (tab: Tab) => void
}) {
  const accent = settings?.theme_color || '#AF50FF'
  const inputRef = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [voiceMsg, setVoiceMsg] = useState('')
  const [filter, setFilter] = useState<FilterKind>('all')
  const [loading, setLoading] = useState(false)
  const [notices, setNotices] = useState<any[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [donations, setDonations] = useState<any[]>([])
  const [funds, setFunds] = useState<any[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!open) return
    setTimeout(() => inputRef.current?.focus(), 60)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)

    if (!loaded) {
      setLoading(true)
      Promise.all([
        supabase
          .from('notices')
          .select('id, title, body, kind, is_urgent, created_at')
          .neq('kind', 'gallery')
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('public_members')
          .select('id, full_name, role, member_code, district, photo_url, is_active')
          .order('full_name'),
        isMember
          ? supabase
              .from('members')
              .select('id, full_name, phone, member_code, district, blood_group, role, photo_url, is_active')
          : Promise.resolve({ data: [] }),
        supabase
          .from('donations')
          .select('id, amount, donor_name, member_id, fund_id, category, receipt_no, trx_id, method, donated_on, created_at')
          .order('created_at', { ascending: false })
          .limit(120),
        supabase.from('funds').select('id, name'),
      ])
        .then(([nRes, pmRes, mRes, dRes, fRes]: any) => {
          setNotices(nRes?.data || [])

          const byId = new Map<string, any>()
          ;(pmRes?.data || []).forEach((r: any) => {
            if (r?.id) byId.set(r.id, { ...r })
          })
          if (!mRes?.error && Array.isArray(mRes?.data)) {
            mRes.data.forEach((r: any) => {
              if (!r?.id) return
              const prev = byId.get(r.id) || {}
              byId.set(r.id, { ...prev, ...r })
            })
          }
          setMembers(Array.from(byId.values()))
          setDonations(dRes?.data || [])
          setFunds(fRes?.data || [])
          setLoaded(true)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }

    return () => window.removeEventListener('keydown', onKey)
  }, [open, loaded, isMember])

  const fundMap = useMemo(() => {
    const m: Record<string, string> = {}
    funds.forEach(f => {
      if (f?.id) m[f.id] = f.name
    })
    return m
  }, [funds])

  const memberMap = useMemo(() => {
    const m: Record<string, any> = {}
    members.forEach(x => {
      if (x?.id) m[x.id] = x
    })
    return m
  }, [members])

  const qNorm = q.trim().toLowerCase()
  const qDigits = qNorm.replace(/\D/g, '')

  const matchedNotices = useMemo(() => {
    if (!qNorm) return notices.slice(0, 6)
    return notices.filter(n => {
      const hay = `${n.title || ''} ${n.body || ''} ${KINDS[n.kind] || n.kind || ''}`.toLowerCase()
      return hay.includes(qNorm)
    })
  }, [notices, qNorm])

  const matchedMembers = useMemo(() => {
    if (!qNorm) return members.slice(0, 6)
    return members.filter(m => {
      const hay = `${m.full_name || ''} ${m.member_code || ''} ${m.district || ''} ${m.blood_group || ''} ${roleLabel(m.role)} ${m.phone || ''}`.toLowerCase()
      if (hay.includes(qNorm)) return true
      return Boolean(qDigits && String(m.phone || '').replace(/\D/g, '').includes(qDigits))
    })
  }, [members, qNorm, qDigits])

  const matchedDonations = useMemo(() => {
    const enriched = donations.map(d => {
      const mem = d.member_id ? memberMap[d.member_id] : null
      const donorName = mem?.full_name || d.donor_name || 'মানবিক দাতা'
      const fundName = fundMap[d.fund_id] || d.category || 'সাধারণ তহবিল'
      return { ...d, _donorName: donorName, _fundName: fundName }
    })
    if (!qNorm) return enriched.slice(0, 6)
    return enriched.filter(d => {
      const hay = `${d._donorName} ${d._fundName} ${d.receipt_no || ''} ${d.trx_id || ''} ${d.method || ''} ${d.amount || ''} ${d.donated_on || ''}`.toLowerCase()
      return hay.includes(qNorm)
    })
  }, [donations, memberMap, fundMap, qNorm])

  if (!open) return null

  function openNotice() {
    playSound('tap')
    onClose()
    go(isMember ? 'notices' : 'home')
  }

  function openMember(id: string) {
    playSound('tap')
    try {
      sessionStorage.setItem('open-member', id)
    } catch {}
    window.dispatchEvent(new CustomEvent('open-member-detail', { detail: id }))
    onClose()
    go(isMember ? 'members' : 'login')
  }

  function openDonation() {
    playSound('tap')
    onClose()
    go(isMember ? 'finance' : 'home')
  }

  const totalCount =
    matchedNotices.length + matchedMembers.length + matchedDonations.length

  const showNotices = filter === 'all' || filter === 'notices'
  const showMembers = filter === 'all' || filter === 'members'
  const showDonations = filter === 'all' || filter === 'donations'

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center p-3 sm:pt-12"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="অ্যাপজুড়ে অনুসন্ধান"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[86vh]"
      >
        {/* সার্চ ইনপুট */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              ref={inputRef}
              type="search"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="নোটিশ, সদস্যের নাম/আইডি/ফোন বা অনুদানের রসিদ খুঁজুন..."
              className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-emerald-600"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ('')}
                aria-label="লেখা মুছুন"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <VoiceSearchButton
            onResult={text => { setVoiceMsg(''); setQ(text) }}
            onUnsupported={() => setVoiceMsg('এই ব্রাউজারে কণ্ঠে খোঁজা সমর্থিত নয় — লিখে খুঁজুন।')}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>
        {voiceMsg && <p className="px-3 py-1.5 text-xs text-amber-600 bg-amber-50">{voiceMsg}</p>}

        {/* ক্যাটাগরি ট্যাব */}
        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex gap-1.5 overflow-x-auto">
          {(
            [
              ['all', `সব (${bn(totalCount)})`],
              ['notices', `নোটিশ (${bn(matchedNotices.length)})`],
              ['members', `সদস্য (${bn(matchedMembers.length)})`],
              ['donations', `অনুদান (${bn(matchedDonations.length)})`],
            ] as [FilterKind, string][]
          ).map(([k, lbl]) => {
            const active = filter === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  playSound('tap')
                  setFilter(k)
                }}
                className={
                  'min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition tabular-nums ' +
                  (active
                    ? 'text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300')
                }
                style={active ? { background: accent } : undefined}
              >
                {lbl}
              </button>
            )
          })}
        </div>

        {/* ফলাফল তালিকা */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {loading && !loaded ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 size={22} className="animate-spin text-emerald-600" />
              <span>তথ্য খোঁজা হচ্ছে...</span>
            </div>
          ) : (
            <>
              {!qNorm && (
                <p className="text-[11px] text-slate-500">
                  সাম্প্রতিক ও গুরুত্বপূর্ণ রেকর্ডগুলো নিচে দেওয়া হয়েছে। নির্দিষ্ট কিছু খুঁজতে উপরে লিখুন।
                </p>
              )}

              {showNotices && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Megaphone size={14} style={{ color: accent }} />
                    <span>নোটিশ ({bn(matchedNotices.length)})</span>
                  </p>
                  {matchedNotices.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">মিল পাওয়া যায়নি</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {matchedNotices.slice(0, filter === 'all' ? 5 : 25).map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={openNotice}
                          className="w-full min-h-[52px] px-3 py-2.5 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold truncate">
                              {n.is_urgent ? 'জরুরি · ' : ''}
                              {n.title}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {KINDS[n.kind] || 'ঘোষণা'} · {fmtDT(n.created_at)}
                            </p>
                          </div>
                          <ChevronRight size={16} className="text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showMembers && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Users size={14} style={{ color: accent }} />
                    <span>সদস্য মণ্ডলী ({bn(matchedMembers.length)})</span>
                  </p>
                  {matchedMembers.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">কোনো সদস্য পাওয়া যায়নি</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {matchedMembers.slice(0, filter === 'all' ? 5 : 30).map(m => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => openMember(m.id)}
                          className="w-full min-h-[54px] px-3 py-2.5 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                        >
                          {m.photo_url ? (
                            <img
                              src={m.photo_url}
                              alt={m.full_name}
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <span
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
                              style={{ background: accent }}
                            >
                              {(m.full_name || '?').slice(0, 1)}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold truncate">{m.full_name}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {roleLabel(m.role)}
                              {m.member_code ? ` · ${m.member_code}` : ''}
                              {m.district ? ` · ${m.district}` : ''}
                              {m.phone ? ` · ${m.phone}` : ''}
                            </p>
                          </div>
                          <ChevronRight size={16} className="text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showDonations && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <HeartHandshake size={14} style={{ color: accent }} />
                    <span>অনুদান রেকর্ড ({bn(matchedDonations.length)})</span>
                  </p>
                  {matchedDonations.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">কোনো অনুদান রেকর্ড পাওয়া যায়নি</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {matchedDonations.slice(0, filter === 'all' ? 5 : 30).map(d => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={openDonation}
                          className="w-full min-h-[54px] px-3 py-2.5 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold truncate">{d._donorName}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {d._fundName}
                              {d.receipt_no ? ` · রসিদ: ${d.receipt_no}` : ''}
                              {d.method ? ` · ${d.method}` : ''}
                              {d.donated_on ? ` · ${new Date(d.donated_on).toLocaleDateString('bn-BD')}` : ''}
                            </p>
                          </div>
                          <span className="text-sm font-extrabold tabular-nums shrink-0" style={{ color: accent }}>
                            {taka(d.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
