import { useEffect, useState } from 'react'
import {
  Building2, MapPin, Clock, Phone, MessageCircle, CheckCircle2, Droplet,
  Users, AlertCircle, X, Trash2, ExternalLink, HeartPulse, Check,
} from 'lucide-react'
import { fmtDT } from './time'
import { can } from './roles'
import { playSound } from './sound'

const OWN_KEY = 'msf-own-blood-reqs-v1'
const LOCAL_META_KEY = 'msf-blood-meta-v1'

export const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
export const telUrl = (p: string) => 'tel:' + (p || '').replace(/[^\d+]/g, '')
export const waUrl = (p: string) => {
  let d = (p || '').replace(/\D/g, '')
  if (d.startsWith('0')) d = '88' + d
  return 'https://wa.me/' + d
}
export const fbUrl = (u: string) => {
  const v = (u || '').trim()
  if (!v) return ''
  return /^https?:\/\//i.test(v) ? v : 'https://' + v.replace(/^\/+/, '')
}

export function getOwnBloodIds(): string[] {
  try {
    const raw = localStorage.getItem(OWN_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.map(String) : []
  } catch {
    return []
  }
}

export function markOwnBloodRequest(id?: string | null) {
  if (!id) return
  try {
    const prev = getOwnBloodIds()
    if (!prev.includes(id)) {
      localStorage.setItem(OWN_KEY, JSON.stringify([id, ...prev].slice(0, 40)))
    }
  } catch {}
}

export function isOwnBloodRequest(id?: string | null): boolean {
  if (!id) return false
  return getOwnBloodIds().includes(String(id))
}

export function saveBloodMeta(id: string, meta: Record<string, any>) {
  if (!id) return
  try {
    const raw = localStorage.getItem(LOCAL_META_KEY)
    const map = raw ? JSON.parse(raw) : {}
    map[id] = { ...(map[id] || {}), ...meta }
    localStorage.setItem(LOCAL_META_KEY, JSON.stringify(map))
  } catch {}
}

export function mergeBloodMeta<T extends Record<string, any>>(row: T): T {
  try {
    const raw = localStorage.getItem(LOCAL_META_KEY)
    const map = raw ? JSON.parse(raw) : {}
    const m = map[row.id]
    if (!m) return row
    return {
      ...row,
      patient_problem: row.patient_problem ?? m.patient_problem,
      needed_by: row.needed_by ?? m.needed_by,
      urgent: row.urgent ?? m.urgent,
      applicant_name: row.applicant_name ?? m.applicant_name,
      is_managed: row.is_managed ?? m.is_managed,
      managed_by: row.managed_by ?? m.managed_by,
    }
  } catch {
    return row
  }
}

export function getBloodExpiryMs(r: any): number {
  const anchor = r?.needed_by || r?.created_at
  if (!anchor) return Number.MAX_SAFE_INTEGER
  const ts = new Date(anchor).getTime()
  if (!Number.isFinite(ts)) return Number.MAX_SAFE_INTEGER
  return ts + 24 * 60 * 60 * 1000
}

export function isBloodExpired(r: any): boolean {
  return Date.now() > getBloodExpiryMs(r)
}

export function remainingTimeLabel(r: any): string {
  const leftMs = getBloodExpiryMs(r) - Date.now()
  if (leftMs <= 0) return 'সময় শেষ'
  const hrs = Math.floor(leftMs / 3600000)
  const mins = Math.floor((leftMs % 3600000) / 60000)
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24)
    return `${bn(days)} দিন ${bn(hrs % 24)} ঘন্টা বাকি`
  }
  if (hrs > 0) return `প্রায় ${bn(hrs)} ঘন্টা পর মুছবে`
  return `${bn(Math.max(1, mins))} মিনিট বাকি`
}

export async function filterAndCleanupBloodRequests(supabase: any, rows: any[]): Promise<any[]> {
  const merged = (rows || []).map(mergeBloodMeta)
  const expired = merged.filter(isBloodExpired)
  if (expired.length > 0 && supabase) {
    Promise.allSettled(
      expired.map(r => supabase.from('blood_requests').delete().eq('id', r.id)),
    ).catch(() => {})
  }
  return merged.filter(r => !isBloodExpired(r))
}

export function isBloodManaged(r: any): boolean {
  return Boolean(r?.is_managed || String(r?.note || '').includes('[ম্যানেজ হয়েছে]'))
}

export function canManageBloodReq(r: any, member: any): boolean {
  if (!r) return false
  const isOfficer = can(member, '*') || can(member, 'manage_blood')
  const isVolunteer = Boolean(member && member.is_active !== false)
  const isCreator = Boolean(member?.id && r.created_by && member.id === r.created_by)
  return isOfficer || isVolunteer || isCreator || isOwnBloodRequest(r.id)
}

export async function toggleBloodManaged(supabase: any, r: any, member: any): Promise<any> {
  const nextVal = !isBloodManaged(r)
  const patch: any = {
    is_managed: nextVal,
    managed_at: nextVal ? new Date().toISOString() : null,
    managed_by: nextVal ? (member?.full_name || 'স্বেচ্ছাসেবক') : null,
  }
  saveBloodMeta(r.id, patch)
  const { error } = await supabase.from('blood_requests').update(patch).eq('id', r.id)
  if (error && /column|schema cache/i.test(error.message || '')) {
    const noteBase = String(r.note || '').replace(/\s*\[ম্যানেজ হয়েছে\]/g, '').trim()
    const nextNote = nextVal ? (noteBase ? noteBase + ' [ম্যানেজ হয়েছে]' : '[ম্যানেজ হয়েছে]') : noteBase
    await supabase.from('blood_requests').update({ note: nextNote || null }).eq('id', r.id)
    r = { ...r, note: nextNote || null }
  }
  playSound(nextVal ? 'success' : 'toggle')
  window.dispatchEvent(new CustomEvent('blood-updated'))
  return { ...r, ...patch }
}

const sinceDays = (s?: string) => (s ? Math.floor((Date.now() - new Date(s).getTime()) / 86400000) : 9999)
const isDonorReady = (d: any) => d.available !== false && sinceDays(d.last_donated) >= 90

export function BloodRequestCard({
  r,
  member,
  onSelect,
  onToggleManaged,
  onDelete,
  donorCount,
}: {
  r: any
  member?: any
  onSelect: (r: any) => void
  onToggleManaged: (r: any) => void
  onDelete?: (id: string) => void
  donorCount?: number
}) {
  const canTick = canManageBloodReq(r, member)
  const isOfficer = can(member, '*') || can(member, 'manage_blood')
  const managed = isBloodManaged(r)
  const conditionText =
    r.patient_problem ||
    (String(r.note || '').match(/সমস্যা:\s*([^·\n]+)/)?.[1]?.trim() || '')

  return (
    <div
      onClick={() => { playSound('pop'); onSelect(r) }}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { playSound('pop'); onSelect(r) } }}
      className={
        'mint-card bg-white p-4 transition cursor-pointer active:scale-[.99] space-y-2.5 ' +
        (managed ? 'bg-emerald-50/40' : '')
      }
    >
      <div className="flex items-start gap-3">
        <span
          className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-extrabold text-white shrink-0 shadow-sm"
          style={{ background: managed ? '#16a34a' : '#dc2626' }}
        >
          <span className="text-lg leading-none">{r.blood_group}</span>
          <span className="text-[9px] font-semibold opacity-90 mt-1">
            {managed ? 'ম্যানেজড' : r.urgent ? 'জরুরি' : 'অপেক্ষমাণ'}
          </span>
        </span>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-sm truncate flex items-center gap-1.5 text-slate-900">
              <Building2 className="w-4 h-4 text-red-600 shrink-0" />
              <span className="truncate">{r.hospital || 'হাসপাতাল উল্লেখ নেই'}</span>
            </p>
            <span
              className={
                'shrink-0 text-[11px] font-semibold whitespace-nowrap ' +
                (managed ? 'text-emerald-700' : 'text-red-700')
              }
            >
              {managed ? 'ম্যানেজ হয়েছে' : 'অপেক্ষমাণ'}
            </span>
          </div>

          <p className="text-xs rounded-lg px-2.5 py-1.5 bg-red-50 text-red-900 flex items-start gap-1.5">
            <HeartPulse className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-600" />
            <span>
              <b>রোগীর অবস্থা:</b> {conditionText || r.note || 'জরুরি রক্ত প্রয়োজন'}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" /> {[r.upazila, r.district].filter(Boolean).join(', ') || 'এলাকা উল্লেখ নেই'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
              <Clock className="w-3 h-3" />
              {r.needed_by ? `প্রয়োজন: ${fmtDT(r.needed_by)}` : `আবেদন: ${fmtDT(r.created_at)}`}
            </span>
          </div>

          {r.note && conditionText && !managed && (
            <p className="text-xs text-slate-600 line-clamp-2">{r.note}</p>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {r.contact && (
            <a
              href={telUrl(r.contact)}
              onClick={() => playSound('tap')}
              className="inline-flex items-center gap-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg px-3 py-2 min-h-[40px]"
            >
              <Phone className="w-3.5 h-3.5" /> {r.contact}
            </a>
          )}
          <button
            type="button"
            onClick={() => { playSound('pop'); onSelect(r) }}
            className="inline-flex items-center gap-1.5 border border-red-200 text-red-700 text-xs font-semibold rounded-lg px-3 py-2 min-h-[40px] bg-red-50/50"
          >
            <Users className="w-3.5 h-3.5" />
            {typeof donorCount === 'number'
              ? `${bn(donorCount)} জন দাতা দেখুন`
              : `${r.blood_group} দাতা খুঁজুন`}
          </button>
          <a
            href={'https://api.whatsapp.com/send?text=' + encodeURIComponent(
              '🩸 জরুরি রক্তের আবেদন\nরক্তের গ্রুপ: ' + r.blood_group +
              (r.hospital ? '\nহাসপাতাল: ' + r.hospital : '') +
              ([r.upazila, r.district].filter(Boolean).length ? '\nএলাকা: ' + [r.upazila, r.district].filter(Boolean).join(', ') : '') +
              (r.contact ? '\nযোগাযোগ: ' + r.contact : '') +
              '\n' + (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '')
            )}
            target="_blank" rel="noopener noreferrer"
            onClick={() => playSound('tap')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg px-3 py-2 min-h-[40px] text-white"
            style={{ background: '#25D366' }}
          >
            <MessageCircle className="w-3.5 h-3.5" /> শেয়ার
          </a>
        </div>

        <div className="flex items-center gap-2">
          {canTick && (
            <button
              type="button"
              onClick={() => onToggleManaged(r)}
              className={
                'inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 min-h-[40px] border transition ' +
                (managed
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-emerald-700 border-emerald-600 hover:bg-emerald-50')
              }
            >
              <Check className="w-3.5 h-3.5" />
              {managed ? 'ম্যানেজ হয়েছে' : 'ম্যানেজ টিক দিন'}
            </button>
          )}
          {onDelete && isOfficer && (
            <button
              type="button"
              onClick={() => onDelete(r.id)}
              title="মুছুন"
              className="text-xs text-red-600 p-1.5 rounded-lg hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-gray-400 flex items-center justify-between">
        <span>{remainingTimeLabel(r)}</span>
        {r.applicant_name && <span>আবেদনকারী: {r.applicant_name}</span>}
      </p>
    </div>
  )
}

export function BloodRequestDetailModal({
  supabase,
  request,
  member,
  onClose,
  onUpdated,
  onNav,
}: {
  supabase: any
  request: any
  member?: any
  onClose: () => void
  onUpdated?: (updated: any) => void
  onNav?: (tab: string) => void
}) {
  const [req, setReq] = useState(request)
  const [donors, setDonors] = useState<any[] | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setReq(request)
  }, [request])

  useEffect(() => {
    if (!request?.blood_group) return
    setDonors(null)
    Promise.all([
      supabase.from('blood_donors').select('*').eq('blood_group', request.blood_group),
      supabase.from('public_members').select('id, full_name, photo_url, role, district, is_active'),
      supabase.from('members').select('id, full_name, phone, blood_group, district, upazila, photo_url, is_active').eq('blood_group', request.blood_group),
    ]).then(([bdRes, pmRes, memRes]: any) => {
      const pmMap: Record<string, any> = {}
      ;(pmRes?.data || []).forEach((m: any) => { pmMap[m.id] = m })

      const seenPhones = new Set<string>()
      const list: any[] = []

      ;(bdRes?.data || []).forEach((d: any) => {
        const cleanPhone = String(d.phone || '').replace(/\D/g, '')
        if (cleanPhone) seenPhones.add(cleanPhone)
        const pm = d.member_id ? pmMap[d.member_id] : null
        list.push({
          ...d,
          photo_url: d.photo_url || pm?.photo_url || null,
          source: 'donor',
        })
      })

      if (!memRes?.error && Array.isArray(memRes?.data)) {
        memRes.data.forEach((m: any) => {
          if (m.is_active === false || !m.phone) return
          const cleanPhone = String(m.phone || '').replace(/\D/g, '')
          if (cleanPhone && seenPhones.has(cleanPhone)) return
          if (cleanPhone) seenPhones.add(cleanPhone)
          list.push({
            id: 'mem-' + m.id,
            member_id: m.id,
            full_name: m.full_name,
            blood_group: m.blood_group,
            district: m.district,
            upazila: m.upazila,
            phone: m.phone,
            photo_url: m.photo_url || pmMap[m.id]?.photo_url || null,
            available: true,
            total_donations: 0,
            source: 'member',
          })
        })
      }

      list.sort((a, b) => Number(isDonorReady(b)) - Number(isDonorReady(a)))
      setDonors(list)
    }).catch(() => setDonors([]))
  }, [request?.id, request?.blood_group])

  if (!req) return null
  const canTick = canManageBloodReq(req, member)
  const managed = Boolean(req.is_managed || String(req.note || '').includes('[ম্যানেজ হয়েছে]'))

  async function handleToggleManaged() {
    setBusy(true)
    const updated = await toggleBloodManaged(supabase, req, member)
    setReq(updated)
    setBusy(false)
    onUpdated?.(updated)
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-extrabold text-lg shrink-0"
              style={{ background: managed ? '#16a34a' : '#dc2626' }}
            >
              {req.blood_group}
            </span>
            <div>
              <h3 className="font-bold text-base leading-snug">
                {req.blood_group} রক্তের আবেদন ও দাতার তালিকা
              </h3>
              <p className="text-xs text-gray-500">
                {req.hospital || 'হাসপাতাল'} · {[req.upazila, req.district].filter(Boolean).join(', ') || 'এলাকা উল্লেখ নেই'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* রোগীর তথ্য ও সময় */}
        <div className="rounded-2xl border border-red-200 bg-red-50/50 p-3.5 space-y-1.5 text-xs">
          {req.patient_problem && (
            <p className="text-red-800">
              <b>রোগীর সমস্যা:</b> {req.patient_problem}
            </p>
          )}
          {req.applicant_name && (
            <p className="text-gray-700">
              <b>আবেদনকারী / রোগী:</b> {req.applicant_name}
            </p>
          )}
          <p className="text-amber-800 font-semibold flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {req.needed_by ? `রক্ত লাগবে: ${fmtDT(req.needed_by)}` : `প্রকাশের সময়: ${fmtDT(req.created_at)}`}
            <span className="text-[10px] font-normal text-gray-500 ml-1">({remainingTimeLabel(req)})</span>
          </p>
          {req.note && <p className="text-gray-600">{req.note}</p>}

          <div className="flex flex-wrap gap-2 pt-1.5">
            {req.contact && (
              <>
                <a
                  href={telUrl(req.contact)}
                  className="inline-flex items-center gap-1 bg-red-600 text-white font-semibold rounded-lg px-3 py-1.5"
                >
                  <Phone className="w-3.5 h-3.5" /> আবেদনকারীকে কল: {req.contact}
                </a>
                <a
                  href={waUrl(req.contact)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 border border-green-700 text-green-700 font-semibold rounded-lg px-3 py-1.5 bg-white"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> হোয়াটসঅ্যাপ
                </a>
              </>
            )}
            {canTick && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleManaged}
                className={
                  'inline-flex items-center gap-1 font-bold rounded-lg px-3 py-1.5 border transition ' +
                  (managed
                    ? 'bg-green-700 text-white border-green-700'
                    : 'bg-white text-green-700 border-green-600 hover:bg-green-50')
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {managed ? 'রক্ত ম্যানেজ হয়েছে' : 'ম্যানেজ হয়ে গেছে (টিক দিন)'}
              </button>
            )}
          </div>
        </div>

        {/* ম্যাচিং রক্তদাতার সংখ্যা ও প্রোফাইল */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm flex items-center gap-1.5">
              <Droplet className="w-4 h-4 text-red-600" />
              <span>{req.blood_group} গ্রুপের রক্তদাতা</span>
            </h4>
            {donors !== null && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                মোট {bn(donors.length)} জন
              </span>
            )}
          </div>

          {donors === null && (
            <p className="text-xs text-center text-gray-500 py-4">রক্তদাতাদের তথ্য খোঁজা হচ্ছে...</p>
          )}

          {donors !== null && donors.length === 0 && (
            <div className="rounded-xl border p-4 text-center space-y-2 bg-gray-50">
              <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
              <p className="text-sm font-semibold">এই মুহূর্তে {req.blood_group} গ্রুপের নিবন্ধিত দাতা তালিকায় নেই।</p>
              <p className="text-xs text-gray-500">
                আপনার গ্রুপ {req.blood_group} হলে রক্তদাতা হিসেবে নাম যুক্ত করে রোগীর পাশে দাঁড়ান।
              </p>
              {onNav && (
                <button
                  type="button"
                  onClick={() => { onClose(); onNav('blood') }}
                  className="inline-block bg-red-600 text-white text-xs font-semibold rounded-lg px-4 py-2"
                >
                  রক্তদাতা তালিকায় যুক্ত হোন
                </button>
              )}
            </div>
          )}

          {donors !== null && donors.length > 0 && (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {donors.map((d: any) => {
                const ready = isDonorReady(d)
                return (
                  <div key={d.id} className="rounded-xl border p-3 bg-white flex items-center gap-3">
                    {d.photo_url ? (
                      <img src={d.photo_url} alt={d.full_name} className="w-11 h-11 rounded-full object-cover shrink-0 border border-red-200" />
                    ) : (
                      <span className="w-11 h-11 rounded-full bg-red-100 text-red-700 font-bold flex items-center justify-center shrink-0">
                        {String(d.full_name || '?').slice(0, 1)}
                      </span>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-sm truncate">{d.full_name}</p>
                        <span
                          className={
                            'text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ' +
                            (ready ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')
                          }
                        >
                          {ready ? 'প্রস্তুত' : d.available === false ? 'ব্যস্ত' : 'অপেক্ষমাণ'}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 truncate">
                        {[d.upazila, d.district].filter(Boolean).join(', ') || 'এলাকা উল্লেখ নেই'}
                        {d.total_donations ? ` · ${bn(d.total_donations)} বার রক্তদান` : ''}
                      </p>
                      {d.phone && (
                        <p className="text-xs font-semibold text-gray-700 mt-0.5">{d.phone}</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      {d.phone && (
                        <a
                          href={telUrl(d.phone)}
                          className="inline-flex items-center justify-center gap-1 bg-green-700 text-white text-xs font-semibold rounded-lg px-2.5 py-1.5"
                        >
                          <Phone className="w-3 h-3" /> কল
                        </a>
                      )}
                      {(d.whatsapp || d.phone) && (
                        <a
                          href={waUrl(d.whatsapp || d.phone)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1 border border-green-700 text-green-700 text-[11px] font-semibold rounded-lg px-2 py-1"
                        >
                          <MessageCircle className="w-3 h-3" /> WA
                        </a>
                      )}
                      {d.facebook_url && (
                        <a
                          href={fbUrl(d.facebook_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1 border border-blue-600 text-blue-600 text-[11px] font-semibold rounded-lg px-2 py-1"
                        >
                          <ExternalLink className="w-3 h-3" /> FB
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
