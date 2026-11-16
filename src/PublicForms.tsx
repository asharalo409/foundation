import { useState } from 'react'
import { X } from 'lucide-react'
import { fmtDT } from './time'
import { markOwnBloodRequest, saveBloodMeta } from './BloodSystem'
import { playSound } from './sound'

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 bg-white outline-none focus:border-green-600'
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const AID = ['চিকিৎসা সহায়তা', 'শিক্ষা সহায়তা', 'খাদ্য সহায়তা', 'বন্যা/দুর্যোগ সহায়তা', 'শীতবস্ত্র', 'অন্যান্য']

const TITLES: Record<string, [string, string]> = {
  blood: ['রক্তের জন্য আবেদন', 'তথ্য জমা দিলেই কোনো অপেক্ষা ছাড়াই সাথে সাথে প্রকাশ পাবে। নির্ধারিত সময়ের ২৪ ঘন্টা পর স্বয়ংক্রিয়ভাবে মুছে যাবে।'],
  aid: ['সাহায্যের আবেদন', 'আপনার প্রয়োজনের কথা লিখুন। যাচাইয়ের পর আমরা যোগাযোগ করব।'],
  contact: ['আমাদের বার্তা পাঠান', 'প্রশ্ন, পরামর্শ বা অন্য যেকোনো কথা লিখুন।'],
}

export default function RequestModal({ supabase, kind, onClose, settings, member, onDone }: any) {
  const [f, setF] = useState<any>({
    name: member?.full_name || '',
    phone: member?.phone || '',
    email: member?.email || '',
    district: member?.district || '',
    upazila: member?.upazila || '',
    blood_group: '',
    hospital: '',
    needed_by: '',
    patient_problem: '',
    urgent: false,
    aid_type: '',
    amount_needed: '',
    subject: '',
    details: '',
    website: '',
  })
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))

  async function submit() {
    if (busy) return
    setMsg('')
    if (f.website) { setDone(true); return }

    const name = f.name.trim()
    const phone = f.phone.replace(/[^\d+]/g, '')
    if (name.length < 2) { playSound('error'); setMsg('আপনার নাম লিখুন'); return }
    if (kind === 'contact') {
      if (!phone && !f.email.trim()) { playSound('error'); setMsg('ফোন নম্বর বা ইমেইল দিন'); return }
      if (!f.details.trim()) { playSound('error'); setMsg('বার্তা লিখুন'); return }
    } else if (phone.length < 6) { playSound('error'); setMsg('সঠিক ফোন নম্বর দিন'); return }
    if (kind === 'blood') {
      if (!f.blood_group) { playSound('error'); setMsg('রক্তের গ্রুপ বাছাই করুন'); return }
      if (!f.hospital.trim()) { playSound('error'); setMsg('হাসপাতালের নাম লিখুন'); return }
      if (!f.patient_problem.trim()) { playSound('error'); setMsg('রোগীর সমস্যা কী, সংক্ষেপে লিখুন'); return }
    }
    if (kind === 'aid') {
      if (!f.aid_type) { playSound('error'); setMsg('সাহায্যের ধরন বাছাই করুন'); return }
      if (!f.details.trim()) { playSound('error'); setMsg('প্রয়োজনের বিবরণ লিখুন'); return }
    }

    const neededIso = f.needed_by ? new Date(f.needed_by).toISOString() : null
    const payload: any = {
      kind,
      name,
      phone: phone || null,
      email: f.email.trim() || null,
      district: f.district.trim() || null,
      upazila: f.upazila.trim() || null,
      details: f.details.trim() || null,
    }
    if (kind === 'blood') {
      payload.blood_group = f.blood_group
      payload.hospital = f.hospital.trim()
      payload.urgent = !!f.urgent
      payload.patient_problem = f.patient_problem.trim()
      payload.needed_by = neededIso
      payload.status = 'approved'
    }
    if (kind === 'aid') {
      payload.aid_type = f.aid_type
      payload.amount_needed = f.amount_needed ? Number(f.amount_needed) : null
    }
    if (kind === 'contact') payload.subject = f.subject.trim() || null

    setBusy(true)
    if (kind === 'blood') {
      const fullInsert: any = {
        blood_group: f.blood_group,
        hospital: f.hospital.trim(),
        district: f.district.trim() || null,
        upazila: f.upazila.trim() || null,
        contact: phone,
        patient_problem: f.patient_problem.trim(),
        needed_by: neededIso,
        urgent: !!f.urgent,
        applicant_name: name,
        note: f.details.trim() || null,
        is_managed: false,
        created_by: member?.id || null,
      }

      let res = await supabase.from('blood_requests').insert(fullInsert).select('*').single()
      if (res.error && /column|schema cache/i.test(res.error.message || '')) {
        const extra = [
          `সমস্যা: ${f.patient_problem.trim()}`,
          neededIso ? `প্রয়োজন: ${fmtDT(neededIso)}` : (f.urgent ? 'এখনই জরুরি' : ''),
          `আবেদনকারী: ${name}`,
          f.details.trim(),
        ].filter(Boolean).join(' · ')
        res = await supabase.from('blood_requests').insert({
          blood_group: f.blood_group,
          hospital: f.hospital.trim(),
          district: f.district.trim() || null,
          upazila: f.upazila.trim() || null,
          contact: phone,
          note: extra,
          created_by: member?.id || null,
        }).select('*').single()
      }

      if (res.error) {
        playSound('error')
        setBusy(false)
        setMsg('প্রকাশ হয়নি: ' + res.error.message)
        return
      }

      const createdId = res.data?.id
      if (createdId) {
        markOwnBloodRequest(createdId)
        saveBloodMeta(createdId, {
          patient_problem: f.patient_problem.trim(),
          needed_by: neededIso,
          urgent: !!f.urgent,
          applicant_name: name,
          is_managed: false,
        })
      }

      // রেকর্ড রাখার জন্য public_requests-এও লগ রাখা হচ্ছে (ব্যর্থ হলেও বাধা নেই)
      supabase.from('public_requests').insert({ ...payload, published_id: createdId || null }).then(() => {}, () => {})
      window.dispatchEvent(new CustomEvent('blood-updated'))
      playSound('blood')
      onDone?.(res.data)
      setBusy(false)
      setDone(true)
      return
    }

    const { error } = await supabase.from('public_requests').insert(payload)
    setBusy(false)
    if (error) { playSound('error'); setMsg('জমা হয়নি: ' + error.message); return }
    playSound('success')
    onDone?.()
    setDone(true)
  }

  const [title, sub] = TITLES[kind] || TITLES.contact

  return (
    <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center" onClick={onClose}>
      <div className="bg-white w-full max-w-md mx-auto rounded-t-2xl sm:rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="font-bold text-lg">{title}</h3>
            <p className="text-xs text-gray-500">{sub}</p>
          </div>
          <button type="button" aria-label="বন্ধ করুন" className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {done ? (
          <div className="text-center space-y-3 py-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-9 h-9 text-green-700" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5L20 7" />
              </svg>
            </div>
            <p className="font-bold">
              {kind === 'blood' ? 'রক্তের আবেদন সরাসরি প্রকাশিত হয়েছে!' : 'আবেদন জমা হয়েছে'}
            </p>
            <p className="text-sm text-gray-600">
              {kind === 'blood'
                ? 'এখন হোম পেজ ও রক্তদান বিভাগে সবাই দেখতে পাবেন। আবেদনকার্ডে চাপ দিলে রক্তদাতাদের নম্বর ও প্রোফাইল দেখতে পারবেন এবং ম্যানেজ হলে টিক দিতে পারবেন।'
                : kind === 'contact'
                  ? 'আপনার বার্তা আমরা পেয়েছি। শীঘ্রই উত্তর দেব।'
                  : 'আমাদের দায়িত্বশীলরা যাচাই করে আপনার দেওয়া নম্বরে যোগাযোগ করবেন।'}
            </p>
            {kind !== 'contact' && settings?.hotline && (
              <a href={'tel:' + settings.hotline}
                className="inline-block bg-red-600 text-white font-semibold rounded-lg px-5 py-2.5">
                জরুরি হলে কল করুন: {settings.hotline}
              </a>
            )}
            <button className="block w-full border rounded-lg py-2" onClick={onClose}>বন্ধ করুন</button>
          </div>
        ) : (
          <div className="space-y-2">
            <input className={input} placeholder={kind === 'blood' ? 'রোগীর বা আবেদনকারীর নাম *' : 'আপনার নাম *'}
              value={f.name} onChange={e => set('name', e.target.value)} />
            <input className={input} type="tel"
              placeholder={kind === 'contact' ? 'ফোন নম্বর (ইমেইল না দিলে আবশ্যক)' : 'যোগাযোগের ফোন নম্বর *'}
              value={f.phone} onChange={e => set('phone', e.target.value)} />
            {kind === 'contact' && (
              <input className={input} type="email" placeholder="ইমেইল (ঐচ্ছিক)"
                value={f.email} onChange={e => set('email', e.target.value)} />
            )}

            {kind === 'blood' && (
              <>
                <select className={input} value={f.blood_group} onChange={e => set('blood_group', e.target.value)}>
                  <option value="">রক্তের গ্রুপ *</option>
                  {GROUPS.map(g => <option key={g}>{g}</option>)}
                </select>
                <input className={input} placeholder="হাসপাতালের নাম *" value={f.hospital}
                  onChange={e => set('hospital', e.target.value)} />
                <input className={input} placeholder="রোগীর সমস্যা কী? * (যেমন: অপারেশন, ডেঙ্গু, থ্যালাসেমিয়া)" value={f.patient_problem} onChange={e => set('patient_problem', e.target.value)} />
                <div>
                  <label className="text-xs text-gray-500 block mb-1">
                    কখন রক্ত লাগবে? (তারিখ ও সময় — এই সময়ের ২৪ ঘন্টা পর মুছে যাবে)
                  </label>
                  <input className={input} type="datetime-local" value={f.needed_by}
                    onChange={e => set('needed_by', e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={f.urgent} onChange={e => set('urgent', e.target.checked)} />
                  এখনই জরুরি প্রয়োজন
                </label>
              </>
            )}

            {kind === 'aid' && (
              <>
                <select className={input} value={f.aid_type} onChange={e => set('aid_type', e.target.value)}>
                  <option value="">সাহায্যের ধরন *</option>
                  {AID.map(a => <option key={a}>{a}</option>)}
                </select>
                <input className={input} type="number" placeholder="আনুমানিক কত টাকা লাগবে (ঐচ্ছিক)"
                  value={f.amount_needed} onChange={e => set('amount_needed', e.target.value)} />
              </>
            )}

            {kind !== 'contact' && (
              <div className="grid grid-cols-2 gap-2">
                <input className={input} placeholder="জেলা" value={f.district}
                  onChange={e => set('district', e.target.value)} />
                <input className={input} placeholder="থানা/উপজেলা" value={f.upazila}
                  onChange={e => set('upazila', e.target.value)} />
              </div>
            )}

            {kind === 'contact' && (
              <input className={input} placeholder="বিষয়" value={f.subject}
                onChange={e => set('subject', e.target.value)} />
            )}

            <textarea className={input} rows={3}
              placeholder={kind === 'blood' ? 'অতিরিক্ত তথ্য (কত ব্যাগ লাগবে, কোন ওয়ার্ড ইত্যাদি)'
                : kind === 'aid' ? 'প্রয়োজনের বিবরণ *' : 'বার্তা *'}
              value={f.details} onChange={e => set('details', e.target.value)} />

            <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website}
              onChange={e => set('website', e.target.value)}
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />

            <button className="w-full bg-green-700 text-white font-semibold rounded-lg py-2.5 disabled:opacity-50"
              disabled={busy} onClick={submit}>
              {busy ? 'প্রকাশ হচ্ছে...' : kind === 'blood' ? 'এখনই প্রকাশ করুন' : 'আবেদন জমা দিন'}
            </button>
            {msg && <p className="text-sm text-center text-red-600">{msg}</p>}
            <p className="text-[11px] text-gray-400 text-center">
              {kind === 'blood'
                ? 'সঠিক তথ্য দিন। ভুয়া আবেদন দেবেন না।'
                : 'আপনার তথ্য শুধু আমাদের দায়িত্বশীলরা দেখবেন। ভুয়া আবেদন দেবেন না।'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
