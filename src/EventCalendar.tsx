import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { fmtDT } from './time'
import { can } from './roles'
import { playSound } from './sound'

const MONTHS_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
]
const DAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি']

const ETYPES: Record<string, { label: string; color: string }> = {
  meeting: { label: 'মিটিং / সভা', color: '#2563eb' },
  urgent: { label: 'জরুরি কার্যক্রম', color: '#dc2626' },
  plan: { label: 'আগামী পরিকল্পনা', color: '#059669' },
  field: { label: 'মাঠ কার্যক্রম / ত্রাণ', color: '#0891b2' },
  tournament: { label: 'ক্রীড়া / যুব কর্মসূচি', color: '#d97706' },
  cultural: { label: 'সামাজিক / সাংস্কৃতিক', color: '#7c3aed' },
  other: { label: 'অন্যান্য', color: '#475569' },
}

const RSVP_LOCAL_KEY = 'manobseba-event-rsvp-v1'
const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const dayKeyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const localInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/* আজ / আগামীকাল / কত দিন পর — তারিখের পাশে ছোট করে */
function relDay(iso: string) {
  const d = new Date(iso); if (!Number.isFinite(d.getTime())) return ''
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const t = new Date(); const b = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()
  const diff = Math.round((a - b) / 86400000)
  if (diff === 0) return 'আজ'
  if (diff === 1) return 'আগামীকাল'
  if (diff === -1) return 'গতকাল'
  return diff > 1 ? bn(diff) + ' দিন পর' : bn(-diff) + ' দিন আগে'
}

function loadLocalRsvps(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(RSVP_LOCAL_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

function saveLocalRsvps(map: Record<string, boolean>) {
  try {
    localStorage.setItem(RSVP_LOCAL_KEY, JSON.stringify(map))
  } catch {}
}

export default function EventCalendar({
  supabase,
  settings,
  member,
  user,
  onNav,
}: {
  supabase: any
  settings: any
  member: any
  user: any
  onNav: (tab: any) => void
}) {
  const accent = settings?.theme_color || '#AF50FF'
  const isMember = !!member && member.is_active !== false
  const canManageEvents =
    isMember &&
    (can(member, '*') ||
      can(member, 'manage_members') ||
      can(member, 'manage_settings') ||
      ['admin', 'president', 'general_secretary', 'sports', 'health'].includes(member?.role))

  const now = new Date()
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<string>('all')

  const [events, setEvents] = useState<any[]>([])
  const [att, setAtt] = useState<any[]>([])
  const [localRsvps, setLocalRsvps] = useState<Record<string, boolean>>(loadLocalRsvps)
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState(false)
  const [q, setQ] = useState('')
  const [showAllPast, setShowAllPast] = useState(false)
  const [msg, setMsg] = useState('')

  const [formRow, setFormRow] = useState<any>(null)
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    const [eRes, aRes] = await Promise.all([
      supabase.from('events').select('*').order('event_date', { ascending: true }),
      supabase.from('attendance').select('event_id, member_id, present'),
    ])
    if (eRes?.error) setLoadErr(true); else setLoadErr(false)
    setEvents(eRes?.data || [])
    setAtt(aRes?.data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const todayKey = dayKeyOf(now)

  // দিন অনুযায়ী ইভেন্ট ম্যাপ
  const eventsByDay = useMemo(() => {
    const map: Record<string, any[]> = {}
    events.forEach(ev => {
      if (!ev?.event_date) return
      const d = new Date(ev.event_date)
      if (!Number.isFinite(d.getTime())) return
      const key = dayKeyOf(d)
      if (!map[key]) map[key] = []
      map[key].push(ev)
    })
    return map
  }, [events])

  // ক্যালেন্ডার গ্রিডের দিনসমূহ
  const gridDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1)
    const startOffset = first.getDay() // 0 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: { key: string; day: number | null }[] = []
    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: `pad-s-${i}`, day: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const k = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ key: k, day: d })
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `pad-e-${cells.length}`, day: null })
    }
    return cells
  }, [viewYear, viewMonth])

  function shiftMonth(delta: number) {
    playSound('tap')
    setSelectedDay(null)
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  function jumpToday() {
    playSound('tap')
    const d = new Date()
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
    setSelectedDay(null)
  }

  function isMemberGoing(evId: string) {
    if (member?.id && att.some(a => a.event_id === evId && a.member_id === member.id && a.present)) {
      return true
    }
    return Boolean(localRsvps[evId])
  }

  function goingCount(evId: string) {
    const dbCount = att.filter(a => a.event_id === evId && a.present).length
    const hasDbSelf = member?.id && att.some(a => a.event_id === evId && a.member_id === member.id && a.present)
    return dbCount + (localRsvps[evId] && !hasDbSelf ? 1 : 0)
  }

  async function toggleRsvp(ev: any) {
    if (!isMember) {
      playSound('tap')
      setMsg('যোগ দেওয়ার আগ্রহ জানাতে অনুগ্রহ করে সদস্য হিসেবে লগইন করুন।')
      return
    }
    const currentlyGoing = isMemberGoing(ev.id)
    setMsg('')

    if (currentlyGoing) {
      const nextLocal = { ...localRsvps }
      delete nextLocal[ev.id]
      setLocalRsvps(nextLocal)
      saveLocalRsvps(nextLocal)

      await supabase.from('attendance').delete().match({ event_id: ev.id, member_id: member.id })
      setAtt(prev => prev.filter(a => !(a.event_id === ev.id && a.member_id === member.id)))
      playSound('tap')
      setMsg('আপনার যোগদানের আগ্রহ বাতিল করা হয়েছে।')
    } else {
      const { error } = await supabase.from('attendance').upsert(
        {
          event_id: ev.id,
          member_id: member.id,
          present: true,
          marked_by: member.id,
          marked_at: new Date().toISOString(),
        },
        { onConflict: 'event_id,member_id' }
      )
      if (error) {
        const nextLocal = { ...localRsvps, [ev.id]: true }
        setLocalRsvps(nextLocal)
        saveLocalRsvps(nextLocal)
      } else {
        setAtt(prev => [
          ...prev.filter(a => !(a.event_id === ev.id && a.member_id === member.id)),
          { event_id: ev.id, member_id: member.id, present: true },
        ])
      }
      playSound('success')
      setMsg(`"${ev.title}"-এ আপনার যোগদানের আগ্রহ সংরক্ষিত হয়েছে।`)
    }
  }

  async function deleteEvent(id: string) {
    const { error } = await supabase.from('events').delete().eq('id', id)
    setConfirmDelId(null)
    if (error) {
      playSound('error')
      setMsg('মুছে ফেলা যায়নি: ' + error.message)
      return
    }
    playSound('delete')
    load()
  }

  const filteredEvents = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const base = events.filter(ev => {
      if (typeFilter !== 'all' && ev.type !== typeFilter) return false
      if (needle && ![ev.title, ev.location, ETYPES[ev.type]?.label].join(' ').toLowerCase().includes(needle)) return false
      if (selectedDay) {
        const d = new Date(ev.event_date)
        return Number.isFinite(d.getTime()) && dayKeyOf(d) === selectedDay
      }
      return true
    })
    return base
  }, [events, typeFilter, selectedDay, q])

  const nowMs = Date.now() - 2 * 3600 * 1000
  const upcomingList = selectedDay
    ? filteredEvents
    : filteredEvents.filter(ev => new Date(ev.event_date).getTime() >= nowMs)
  const pastAll = selectedDay
    ? []
    : filteredEvents
        .filter(ev => new Date(ev.event_date).getTime() < nowMs)
        .slice()
        .reverse()
  const pastList = showAllPast ? pastAll : pastAll.slice(0, 8)

  const monthEventCount = events.filter(ev => {
    const d = new Date(ev.event_date)
    return Number.isFinite(d.getTime()) && dayKeyOf(d).startsWith(monthPrefix)
  }).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold flex items-center gap-1.5" style={{ color: accent }}>
            <CalendarDays size={14} />
            <span>আগামী পরিকল্পনা, মিটিং ও জরুরি কার্যক্রম</span>
          </p>
          <h2 className="text-xl font-bold">ইভেন্ট ক্যালেন্ডার</h2>
        </div>

        {canManageEvents && (
          <button
            type="button"
            onClick={() => {
              playSound('pop')
              setFormRow({})
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            style={{ background: accent }}
          >
            <Plus size={15} />
            <span>নতুন ইভেন্ট যোগ</span>
          </button>
        )}
      </div>

      {formRow && (
        <CalendarEventForm
          supabase={supabase}
          member={member}
          row={formRow.id ? formRow : null}
          defaultDay={selectedDay}
          accent={accent}
          onDone={() => {
            setFormRow(null)
            load()
          }}
          onCancel={() => setFormRow(null)}
        />
      )}

      {/* মাসিক ক্যালেন্ডার কার্ড */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="পূর্বের মাস"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="text-center">
            <h3 className="font-extrabold text-base">
              {MONTHS_BN[viewMonth]} {bn(viewYear)}
            </h3>
            <p className="text-[11px] text-slate-500 tabular-nums">
              এ মাসে নির্ধারিত ইভেন্ট: {bn(monthEventCount)} টি
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={jumpToday}
              className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              আজ
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="পরের মাস"
              className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* সপ্তাহের দিন */}
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500 pt-1">
          {DAYS_BN.map(d => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        {/* দিন গ্রিড */}
        <div className="grid grid-cols-7 gap-1">
          {gridDays.map(cell => {
            if (!cell.day) {
              return <div key={cell.key} className="min-h-[44px]" />
            }
            const dayEvs = eventsByDay[cell.key] || []
            const isToday = cell.key === todayKey
            const isSel = cell.key === selectedDay
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => {
                  playSound('tap')
                  setSelectedDay(prev => (prev === cell.key ? null : cell.key))
                }}
                className={
                  'min-h-[46px] rounded-xl flex flex-col items-center justify-center p-1 transition border tabular-nums ' +
                  (isSel
                    ? 'text-white border-transparent font-extrabold shadow-sm'
                    : isToday
                      ? 'border-emerald-500 bg-emerald-50/70 font-bold text-emerald-800'
                      : dayEvs.length > 0
                        ? 'border-slate-200 bg-slate-50/80 font-bold hover:border-emerald-300'
                        : 'border-transparent hover:bg-slate-50 text-slate-700')
                }
                style={isSel ? { background: accent } : undefined}
              >
                <span className="text-xs leading-none">{bn(cell.day)}</span>
                {dayEvs.length > 0 && (
                  <span className="flex items-center gap-0.5 mt-1">
                    {dayEvs.slice(0, 3).map((ev, idx) => (
                      <span
                        key={ev.id || idx}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: isSel ? '#fff' : ETYPES[ev.type]?.color || accent,
                        }}
                      />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {selectedDay && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
            <span className="font-semibold text-slate-600">
              নির্বাচিত তারিখ: {new Date(selectedDay).toLocaleDateString('bn-BD')}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="font-bold underline"
              style={{ color: accent }}
            >
              সব তারিখ দেখুন
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input type="search" value={q} onChange={e => setQ(e.target.value)}
          placeholder="ইভেন্টের নাম বা স্থান দিয়ে খুঁজুন..."
          className="w-full border border-slate-300 rounded-xl pl-9 pr-9 py-2.5 text-sm bg-white outline-none" />
        {q && (
          <button type="button" aria-label="খোঁজ মুছুন" onClick={() => setQ('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-0.5">
            <X size={16} />
          </button>
        )}
      </div>

      {loadErr && !loading && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
          <span>ইভেন্টের তথ্য আনা যায়নি।</span>
          <button type="button" onClick={load} className="underline font-bold shrink-0">আবার চেষ্টা করুন</button>
        </div>
      )}

      {/* ধরন ফিল্টার — যে ধরনের ইভেন্ট আছে শুধু সেগুলো, সংখ্যাসহ */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', `সব (${bn(events.length)})`],
            ...Object.entries(ETYPES)
              .filter(([k]) => events.some(ev => ev.type === k))
              .map(([k, v]) => [k, `${v.label} (${bn(events.filter(ev => ev.type === k).length)})`]),
          ] as [string, string][]
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              playSound('tap')
              setTypeFilter(k)
            }}
            className={
              'min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ' +
              (typeFilter === k ? 'text-white' : 'bg-white border border-slate-200 text-slate-700')
            }
            style={typeFilter === k ? { background: accent } : undefined}
          >
            {lbl}
          </button>
        ))}
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
          <span>{msg}</span>
          {!user && (
            <button
              type="button"
              onClick={() => onNav('login')}
              className="underline font-bold shrink-0"
            >
              লগইন করুন
            </button>
          )}
        </div>
      )}

      {/* আগামী ইভেন্ট তালিকা */}
      <div className="space-y-2.5">
        <h3 className="font-bold text-sm text-slate-700">
          {selectedDay ? 'এই দিনের কার্যক্রমসমূহ' : `আসন্ন ও পরিকল্পিত ইভেন্ট (${bn(upcomingList.length)} টি)`}
        </h3>

        {loading ? (
          <p className="text-center text-xs text-slate-500 py-6">ক্যালেন্ডার লোড হচ্ছে...</p>
        ) : upcomingList.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center border border-slate-200/70 space-y-2">
            <CalendarDays size={28} className="mx-auto text-slate-400" />
            <p className="text-sm font-semibold text-slate-600">
              {q.trim()
                ? 'এই খোঁজে কোনো ইভেন্ট মিলল না।'
                : selectedDay
                  ? 'নির্বাচিত তারিখে কোনো ইভেন্ট নেই।'
                  : 'আগামী দিনের জন্য এখনও কোনো ইভেন্ট নির্ধারিত নেই।'}
            </p>
            {canManageEvents && (
              <button
                type="button"
                onClick={() => setFormRow({})}
                className="text-xs font-bold underline"
                style={{ color: accent }}
              >
                + প্রথম ইভেন্ট যোগ করুন
              </button>
            )}
          </div>
        ) : (
          upcomingList.map(ev => {
            const d = new Date(ev.event_date)
            const meta = ETYPES[ev.type] || ETYPES.other
            const going = isMemberGoing(ev.id)
            const totalGoing = goingCount(ev.id)
            return (
              <div
                key={ev.id}
                className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-2.5"
              >
                <div className="flex gap-3">
                  <div
                    className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white shrink-0 tabular-nums"
                    style={{ background: meta.color }}
                  >
                    <span className="text-lg font-extrabold leading-none">{bn(d.getDate())}</span>
                    <span className="text-[10px] font-semibold mt-0.5">
                      {MONTHS_BN[d.getMonth()].slice(0, 4)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold" style={{ color: meta.color }}>
                        {meta.label}
                        <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">{relDay(ev.event_date)}</span>
                      </span>
                      {canManageEvents && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setFormRow(ev)}
                            aria-label="সম্পাদনা"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                          >
                            <Edit3 size={14} />
                          </button>
                          {confirmDelId === ev.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => deleteEvent(ev.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                              >
                                মুছুন
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelId(null)}
                                className="px-2 py-1 rounded-lg border text-[10px]"
                              >
                                বাতিল
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelId(ev.id)}
                              aria-label="মুছে ফেলুন"
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <h4 className="font-bold text-sm leading-snug">{ev.title}</h4>
                    <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> {fmtDT(ev.event_date)}
                      </span>
                      {ev.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} /> {ev.location}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {ev.description && (
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                    {ev.description}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <span className="text-xs text-slate-600 inline-flex items-center gap-1.5 tabular-nums">
                    <Users size={14} style={{ color: accent }} />
                    <span>যোগ দিতে আগ্রহী: <b>{bn(totalGoing)}</b> জন</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleRsvp(ev)}
                    className={
                      'min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ' +
                      (going
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-600 text-emerald-700 hover:bg-emerald-50')
                    }
                  >
                    {going && <Check size={14} strokeWidth={2.5} />}
                    <span>{going ? 'যোগদান নিশ্চিত' : 'যোগ দিতে আগ্রহী'}</span>
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* পূর্ববর্তী ইভেন্ট */}
      {pastList.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="font-bold text-sm text-slate-500">সম্পন্ন / পূর্ববর্তী কার্যক্রম ({bn(pastAll.length)} টি)</h3>
          <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-200/70">
            {pastList.map(ev => {
              const meta = ETYPES[ev.type] || ETYPES.other
              return (
                <div key={ev.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-700 truncate">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {meta.label} · {fmtDT(ev.event_date)}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums shrink-0">
                    {bn(goingCount(ev.id))} জন
                  </span>
                </div>
              )
            })}
          </div>
          {pastAll.length > 8 && (
            <button type="button" onClick={() => setShowAllPast(v => !v)}
              className="w-full py-2 text-xs font-bold underline" style={{ color: accent }}>
              {showAllPast ? 'কম দেখুন' : `আরও ${bn(pastAll.length - 8)} টি দেখুন`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function CalendarEventForm({
  supabase,
  member,
  row,
  defaultDay,
  accent,
  onDone,
  onCancel,
}: {
  supabase: any
  member: any
  row: any
  defaultDay: string | null
  accent: string
  onDone: () => void
  onCancel: () => void
}) {
  const initialDate = row?.event_date
    ? localInput(row.event_date)
    : defaultDay
      ? `${defaultDay}T10:00`
      : localInput()

  const [f, setF] = useState({
    title: row?.title || '',
    type: row?.type || 'meeting',
    event_date: initialDate,
    location: row?.location || '',
    description: row?.description || '',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function save(e: any) {
    e.preventDefault()
    if (!f.title.trim()) {
      setErr('ইভেন্টের শিরোনাম লিখুন।')
      return
    }
    setBusy(true)
    setErr('')
    const payload = {
      title: f.title.trim(),
      type: f.type,
      event_date: new Date(f.event_date).toISOString(),
      location: f.location.trim() || null,
      description: f.description.trim() || null,
    }
    const { error } = row
      ? await supabase.from('events').update(payload).eq('id', row.id)
      : await supabase.from('events').insert({ ...payload, created_by: member?.id || null })
    setBusy(false)
    if (error) {
      playSound('error')
      setErr('সংরক্ষণ ব্যর্থ: ' + error.message)
      return
    }
    playSound('success')
    onDone()
  }

  return (
    <form
      onSubmit={save}
      className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-200 space-y-2.5"
    >
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-sm">{row ? 'ইভেন্ট সম্পাদনা' : 'নতুন ইভেন্ট যোগ করুন'}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="বাতিল"
          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
        >
          <X size={16} />
        </button>
      </div>
      <input
        className="w-full min-h-[42px] border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
        placeholder="ইভেন্ট বা মিটিংয়ের শিরোনাম *"
        value={f.title}
        onChange={e => setF({ ...f, title: e.target.value })}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          className="w-full min-h-[42px] border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
          value={f.type}
          onChange={e => setF({ ...f, type: e.target.value })}
        >
          {Object.entries(ETYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          className="w-full min-h-[42px] border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
          value={f.event_date}
          onChange={e => setF({ ...f, event_date: e.target.value })}
        />
      </div>
      <input
        className="w-full min-h-[42px] border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
        placeholder="স্থান / মাধ্যম (যেমন: কেন্দ্রীয় কার্যালয় বা অনলাইন)"
        value={f.location}
        onChange={e => setF({ ...f, location: e.target.value })}
      />
      <textarea
        rows={2}
        className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-green-600"
        placeholder="সংক্ষিপ্ত পরিকল্পনা বা নির্দেশনা (ঐচ্ছিক)"
        value={f.description}
        onChange={e => setF({ ...f, description: e.target.value })}
      />
      {err && <p className="text-xs text-rose-600 font-semibold">{err}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="flex-1 min-h-[42px] text-white font-bold rounded-xl text-sm disabled:opacity-50"
          style={{ background: accent }}
        >
          {busy ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[42px] border border-gray-300 rounded-xl px-4 text-sm font-semibold"
        >
          বাতিল
        </button>
      </div>
    </form>
  )
}
