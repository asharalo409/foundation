import { useEffect, useMemo, useState } from 'react'
import { Droplets, Phone, MessageCircle, Trash2, Siren } from 'lucide-react'

// blood_requests insert mirrors src/Blood.tsx (RequestForm.save, ~line 395–420):
// full insert { blood_group, hospital, district, upazila, contact, patient_problem, needed_by,
// urgent, applicant_name, note, is_managed:false, created_by }; Blood.tsx falls back to a minimal
// insert if the schema-cache/column error appears — same fallback is applied here.
const KEY = 'blood-sos-board-v1'
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
const bn = (n: any) => Number(n || 0).toLocaleString('bn-BD')
const digits = (p: string) => String(p || '').replace(/\D/g, '').replace(/^880/, '0')

type SOS = { id: string; group: string; patient: string; hospital: string; area: string; phone: string; at: number; byId: string | null; byName: string }
function loadBoard(): SOS[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || [] } catch { return [] } }
function saveBoard(b: SOS[]) { try { localStorage.setItem(KEY, JSON.stringify(b)) } catch {} }
function ago(at: number) {
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000))
  if (mins < 1) return 'এইমাত্র'
  if (mins < 60) return bn(mins) + ' মিনিট আগে'
  const h = Math.floor(mins / 60)
  if (h < 24) return bn(h) + ' ঘণ্টা আগে'
  return bn(Math.floor(h / 24)) + ' দিন আগে'
}

export default function BloodSOS({ supabase, settings, member, isAdmin }: any) {
  const [board, setBoard] = useState<SOS[]>(loadBoard)
  const [f, setF] = useState({ group: 'O+', patient: '', hospital: '', phone: member?.phone || '' })
  const [msg, setMsg] = useState('')
  const [matchGroup, setMatchGroup] = useState('')
  const [donors, setDonors] = useState<any[]>([])
  const set = (k: string, v: string) => setF(s => ({ ...s, [k]: v }))

  const latest = board[0]
  const group = matchGroup || latest?.group || 'O+'
  const areaText = (latest?.area || latest?.hospital || '').toLowerCase()

  useEffect(() => {
    let alive = true
    ;(async () => {
      const merged = new Map<string, any>()
      try {
        const { data } = await supabase.from('blood_donors').select('*').eq('available', true).eq('blood_group', group)
        for (const d of data || []) if (d.phone) merged.set(digits(d.phone), { name: d.full_name, phone: d.phone, district: d.district, upazila: d.upazila })
      } catch {}
      try {
        const { data } = await supabase.from('public_members').select('*').eq('is_active', true).eq('blood_group', group)
        for (const m of data || []) if (m.phone && !merged.has(digits(m.phone))) merged.set(digits(m.phone), { name: m.full_name, phone: m.phone, district: m.district, upazila: m.upazila })
      } catch {}
      if (alive) setDonors([...merged.values()])
    })()
    return () => { alive = false }
  }, [supabase, group])

  const sorted = useMemo(() => {
    const score = (d: any) => {
      const up = String(d.upazila || '').toLowerCase(), di = String(d.district || '').toLowerCase()
      if (up && areaText.includes(up)) return 0
      if (di && areaText.includes(di)) return 1
      if (latest?.area && up && latest.area.toLowerCase().includes(up)) return 0
      return 2
    }
    return [...donors].sort((a, b) => score(a) - score(b))
  }, [donors, areaText, latest])

  async function post() {
    if (!f.group || !f.phone.trim()) { setMsg('রক্তের গ্রুপ ও যোগাযোগের নম্বর দিন'); return }
    const entry: SOS = {
      id: 'sos-' + Date.now().toString(36), group: f.group, patient: f.patient.trim(),
      hospital: f.hospital.trim(), area: f.hospital.trim(), phone: f.phone.trim(),
      at: Date.now(), byId: member?.id || null, byName: member?.full_name || '',
    }
    const next = [entry, ...board]; setBoard(next); saveBoard(next)
    setMatchGroup(f.group)
    // Mirror Blood.tsx fields; local board already saved, so any failure is non-fatal.
    try {
      const full: any = {
        blood_group: f.group, hospital: f.hospital.trim() || null,
        district: member?.district || null, upazila: member?.upazila || null,
        contact: f.phone.trim(), patient_problem: f.patient.trim() ? `রোগী: ${f.patient.trim()}` : 'জরুরি রক্ত প্রয়োজন (SOS বোর্ড)',
        needed_by: null, urgent: true, applicant_name: f.patient.trim() || member?.full_name || null,
        note: 'SOS বোর্ড থেকে পোস্ট করা', is_managed: false, created_by: member?.id || null,
      }
      let res = await supabase.from('blood_requests').insert(full)
      if (res?.error && /column|schema cache/i.test(res.error.message || '')) {
        await supabase.from('blood_requests').insert({
          blood_group: f.group, hospital: f.hospital.trim() || null,
          district: member?.district || null, upazila: member?.upazila || null,
          contact: f.phone.trim(), note: full.patient_problem, created_by: member?.id || null,
        })
      }
    } catch {}
    setF({ group: f.group, patient: '', hospital: '', phone: member?.phone || '' })
    setMsg('SOS পোস্ট হয়েছে — কাছের দাতাদের তালিকা নিচে দেখুন।')
  }
  function remove(id: string) { const next = board.filter(b => b.id !== id); setBoard(next); saveBoard(next) }

  return (
    <div className="space-y-3">
      <div className="pl-card p-4 sm:p-5 space-y-3 border-red-100">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-red-50 text-red-600"><Siren size={18} /></span>
          <h3 className="font-extrabold text-slate-900">রক্তদান SOS বোর্ড</h3>
          <span className="pl-badge pl-badge-red ml-auto">{bn(board.length)}টি সক্রিয়</span>
        </div>

        {board.map(b => (
          <div key={b.id} className="rounded-2xl border border-red-200 bg-red-50/60 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="pl-badge pl-badge-red text-sm !px-2.5 !py-1"><Droplets size={13} /> {b.group}</span>
              <span className="font-bold text-slate-800 text-sm">{b.patient || 'রোগীর জন্য জরুরি রক্ত'}</span>
              <span className="text-[11px] text-slate-400 ml-auto">{ago(b.at)}</span>
            </div>
            <p className="text-xs text-slate-600">{[b.hospital, b.area !== b.hospital ? b.area : ''].filter(Boolean).join(' • ') || 'এলাকা উল্লেখ নেই'}{b.byName ? ` • পোস্ট: ${b.byName}` : ''}</p>
            <div className="flex gap-2 pt-0.5">
              {b.phone && <a className="pl-btn pl-btn-primary !py-1.5 !px-3 text-xs" href={`tel:${digits(b.phone)}`}><Phone size={13} /> কল করুন</a>}
              {(isAdmin || (member?.id && b.byId === member.id)) &&
                <button className="pl-btn pl-btn-ghost !py-1.5 !px-3 text-xs !text-red-600" onClick={() => remove(b.id)}><Trash2 size={13} /> মুছুন</button>}
            </div>
          </div>
        ))}
        {board.length === 0 && <p className="text-sm text-slate-500 text-center py-1">বোর্ডে এখন কোনো SOS নেই। জরুরি প্রয়োজনে নিচে পোস্ট করুন।</p>}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <select className="pl-input" value={f.group} onChange={e => set('group', e.target.value)}>
            {GROUPS.map(g => <option key={g}>{g}</option>)}
          </select>
          <input className="pl-input" placeholder="যোগাযোগের নম্বর *" value={f.phone} onChange={e => set('phone', e.target.value)} />
          <input className="pl-input" placeholder="রোগীর নাম" value={f.patient} onChange={e => set('patient', e.target.value)} />
          <input className="pl-input" placeholder="হাসপাতাল / এলাকা" value={f.hospital} onChange={e => set('hospital', e.target.value)} />
        </div>
        <button className="pl-btn w-full text-white" style={{ background: 'linear-gradient(150deg,#f87171,#dc2626)' }} onClick={post}>
          <Siren size={15} /> SOS পোস্ট করুন
        </button>
        {msg && <p className="text-xs text-center font-semibold text-red-700">{msg}</p>}
        <p className="text-[11px] text-slate-400">বোর্ডটি এই ডিভাইসে সংরক্ষিত থাকে; পাশাপাশি blood_requests-এও পাঠানোর চেষ্টা করা হয় যাতে সবাই দেখতে পায়।</p>
      </div>

      <div className="pl-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-extrabold text-slate-900 text-sm">মিলে যাওয়া দাতা</h4>
          <select className="pl-input !w-auto ml-auto" value={group} onChange={e => setMatchGroup(e.target.value)}>
            {GROUPS.map(g => <option key={g}>{g}</option>)}
          </select>
        </div>
        {sorted.length === 0 ? <p className="text-sm text-slate-500 text-center py-2">{group} গ্রুপের উপলব্ধ দাতা পাওয়া যায়নি।</p> :
          sorted.map((d, i) => (
            <div key={digits(d.phone) + i} className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0">
              <span className="w-9 h-9 rounded-full bg-red-50 text-red-600 flex items-center justify-center font-bold text-sm shrink-0">{(d.name || '?').slice(0, 1)}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-800 truncate">{d.name}</span>
                <span className="block text-[11px] text-slate-400">{[d.upazila, d.district].filter(Boolean).join(', ') || 'এলাকা নেই'} • {group}</span>
              </span>
              <a className="pl-btn pl-btn-ghost !p-2" href={`tel:${digits(d.phone)}`} aria-label="কল"><Phone size={15} /></a>
              <a className="pl-btn pl-btn-ghost !p-2 !text-emerald-600" target="_blank" rel="noreferrer"
                href={`https://wa.me/88${digits(d.phone)}?text=${encodeURIComponent(`আসসালামু আলাইকুম, ${settings?.org_name || 'ফাউন্ডেশন'}-এর SOS বোর্ড থেকে বলছি — জরুরি ${group} রক্ত প্রয়োজন। আপনি কি দিতে পারবেন?`)}`} aria-label="WhatsApp"><MessageCircle size={15} /></a>
            </div>
          ))}
      </div>
    </div>
  )
}
