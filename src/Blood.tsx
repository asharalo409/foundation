import { useEffect, useState } from 'react'
import { fmtDT } from './time'
import BloodSOS from './r5/sos'
import { can } from './roles'
import { Ic } from './UI'
import {
  Droplet, CheckCircle2, Check, UserPlus, Phone, Settings2,
  MapPin, Clock, MessageCircle, ExternalLink,
} from 'lucide-react'
import {
  BloodRequestCard, BloodRequestDetailModal,
  filterAndCleanupBloodRequests, toggleBloodManaged,
  markOwnBloodRequest, saveBloodMeta,
} from './BloodSystem'

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 bg-white outline-none focus:border-green-600'
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const bn = (n: number) => n.toLocaleString('bn-BD')
const dt = (s: string) => new Date(s).toLocaleDateString('bn-BD')
const since = (s?: string) =>
  s ? Math.floor((Date.now() - new Date(s).getTime()) / 86400000) : 9999
const tel = (p: string) => 'tel:' + (p || '').replace(/[^\d+]/g, '')
const wa = (p: string) => {
  let d = (p || '').replace(/\D/g, '')
  if (d.startsWith('0')) d = '88' + d
  return 'https://wa.me/' + d
}
const fbUrl = (u: string) => {
  const v = (u || '').trim()
  if (!v) return ''
  return /^https?:\/\//i.test(v) ? v : 'https://' + v.replace(/^\/+/, '')
}

export default function Blood({ supabase, member, user, settings, onNav }: any) {
  const [donors, setDonors] = useState<any[]>([])
  const [reqs, setReqs] = useState<any[]>([])
  const [nums, setNums] = useState<any>({})
  const [g, setG] = useState('all')
  const [q, setQ] = useState('')
  const [form, setForm] = useState('none')
  const [selectedReq, setSelectedReq] = useState<any>(null)

  const isAdmin = can(member, '*')
  const isHealth = can(member, 'manage_blood')
  const own = donors.find(d => d.member_id === member?.id)

  async function load() {
    const [d, r, s] = await Promise.all([
      (member ? supabase.from('blood_donors') : supabase.from('blood_donors_public')).select('*').order('full_name'),
      supabase.from('blood_requests').select('*').order('created_at', { ascending: false }).limit(20),
      supabase.from('settings').select('sos_phone, oxygen_phone, hotline').eq('id', 1).single(),
    ])
    setDonors(d.data || [])
    const activeReqs = await filterAndCleanupBloodRequests(supabase, r.data || [])
    setReqs(activeReqs)
    setNums(s.data || {})
  }
  useEffect(() => {
    load()
    const h = () => load()
    window.addEventListener('blood-updated', h)
    return () => window.removeEventListener('blood-updated', h)
  }, [])

  const sos = nums.sos_phone || nums.hotline || settings?.hotline
  const ready = (d: any) => d.available && since(d.last_donated) >= 90

  const list = donors
    .filter(d => g === 'all' || d.blood_group === g)
    .filter(d => !q || [d.full_name, d.district, d.upazila].join(' ').includes(q))
    .sort((a, b) => Number(ready(b)) - Number(ready(a)))

  const donorCountsByGroup = donors.reduce((acc: Record<string, number>, d: any) => {
    if (d.blood_group) acc[d.blood_group] = (acc[d.blood_group] || 0) + 1
    return acc
  }, {})

  async function toggleAvail() {
    await supabase.from('blood_donors').update({ available: !own.available }).eq('id', own.id)
    load()
  }
  async function removeDonor(id: string) {
    if (!confirm('তালিকা থেকে সরাবেন?')) return
    await supabase.from('blood_donors').delete().eq('id', id)
    load()
  }
  async function removeReq(id: string) {
    if (!confirm('রিকোয়েস্টটি মুছবেন?')) return
    await supabase.from('blood_requests').delete().eq('id', id)
    load()
  }
  async function handleToggleManaged(r: any) {
    const updated = await toggleBloodManaged(supabase, r, member)
    setReqs(prev => prev.map(x => (x.id === r.id ? updated : x)))
    if (selectedReq?.id === r.id) setSelectedReq(updated)
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold text-red-600"><Ic i={Droplet} /> জরুরি রক্তদান ও ২৪/৭ লাইফলাইন</p>
        <h2 className="text-xl font-bold">জরুরি রক্ত সন্ধান ও যোগাযোগ</h2>
        <p className="text-sm text-gray-500">
          মুমূর্ষু রোগীর জন্য দ্রুত রক্তদাতা খুঁজুন অথবা অ্যাম্বুলেন্স ও অক্সিজেন সেবার জন্য সরাসরি যোগাযোগ করুন।
        </p>
      </div>

      <BloodSOS supabase={supabase} settings={settings} member={member} isAdmin={isAdmin} />

      {!user ? (
        <button className="bg-red-600 text-white font-semibold rounded-lg px-4 py-2 text-sm"
          onClick={() => onNav('login')}>
          রক্তদাতা হতে লগইন করুন
        </button>
      ) : !member ? null : own ? (
        <div className="bg-white rounded-xl p-4 shadow-sm space-y-2 border border-green-300">
          <p className="font-bold text-sm"><Ic i={CheckCircle2} className="text-green-600" /> আপনি রক্তদাতা তালিকায় আছেন ({own.blood_group})</p>
          <div className="flex gap-2">
            <button className="flex-1 border rounded-lg py-2 text-sm font-semibold" onClick={toggleAvail}>
              <span className="inline-flex items-center justify-center gap-2">
                <span className={'w-2 h-2 rounded-full ' + (own.available ? 'bg-green-500' : 'bg-gray-400')} />
                {own.available ? 'প্রস্তুত (ব্যস্ত করুন)' : 'ব্যস্ত (প্রস্তুত করুন)'}
              </span>
            </button>
            <button className="flex-1 border rounded-lg py-2 text-sm font-semibold"
              onClick={() => setForm('donor')}>
              তথ্য সম্পাদনা
            </button>
          </div>
          <p className="text-[11px] text-gray-500">
            ফোন, ফেসবুক ও হোয়াটসঅ্যাপ আপনার প্রোফাইল থেকেও বদলাতে পারবেন।
          </p>
        </div>
      ) : (
        <button className="bg-red-600 text-white font-semibold rounded-lg px-4 py-2 text-sm"
          onClick={() => setForm('donor')}>
          <Ic i={UserPlus} /> রক্তদাতা হিসেবে নিবন্ধন করুন
        </button>
      )}

      {form === 'donor' && (
        <DonorForm supabase={supabase} member={member} own={own}
          onDone={() => { setForm('none'); load() }} onCancel={() => setForm('none')} />
      )}

      <div className="space-y-3">
        {sos && (
          <div className="rounded-2xl bg-red-600 text-white p-4 space-y-1">
            <p className="text-xs opacity-90">২৪/৭ রক্তদান কল সেন্টার</p>
            <p className="text-2xl font-bold tracking-wide">{sos}</p>
            <p className="text-xs opacity-90">যেকোনো রক্তের গ্রুপ সংগ্রহে সার্বক্ষণিক সহযোগিতা</p>
            <a href={tel(sos)} className="inline-block bg-white text-red-600 font-semibold text-sm rounded-lg px-3 py-1.5 mt-1">
              <Ic i={Phone} /> সরাসরি কল দিন
            </a>
          </div>
        )}
        {nums.oxygen_phone && (
          <div className="rounded-2xl bg-green-700 text-white p-4 space-y-1">
            <p className="text-xs opacity-90">অ্যাম্বুলেন্স ও অক্সিজেন ব্যাংক</p>
            <p className="text-2xl font-bold tracking-wide">{nums.oxygen_phone}</p>
            <a href={tel(nums.oxygen_phone)} className="inline-block bg-white text-green-700 font-semibold text-sm rounded-lg px-3 py-1.5 mt-1">
              <Ic i={Phone} /> অক্সিজেন হেল্পলাইন
            </a>
          </div>
        )}
        <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-1">
          <p className="text-xs opacity-80">জাতীয় জরুরি সেবা বাংলাদেশ</p>
          <p className="text-2xl font-bold text-yellow-400">৯৯৯ (টোল-ফ্রি)</p>
          <p className="text-xs opacity-80">ফায়ার সার্ভিস, পুলিশ ও সরকারি অ্যাম্বুলেন্স সহায়তা</p>
          <a href="tel:999" className="inline-block bg-yellow-400 text-slate-900 font-semibold text-sm rounded-lg px-3 py-1.5 mt-1">
            <Ic i={Phone} /> ৯৯৯ কল করুন
          </a>
        </div>
        {isAdmin && (
          <button className="text-xs underline text-gray-500" onClick={() => setForm(form === 'nums' ? 'none' : 'nums')}>
            <Ic i={Settings2} /> জরুরি নম্বর সম্পাদনা
          </button>
        )}
        {form === 'nums' && (
          <NumsForm supabase={supabase} nums={nums} onDone={() => { setForm('none'); load() }} />
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex justify-between items-center gap-2">
          <div>
            <h3 className="font-bold">জরুরি রক্তের রিকোয়েস্ট</h3>
            <p className="text-[11px] text-gray-500">আবেদনে চাপ দিলে রক্তদাতাদের নম্বর ও প্রোফাইল দেখাবে</p>
          </div>
          <button className="text-sm font-semibold bg-red-600 text-white rounded-lg px-3 py-1.5 shrink-0"
            onClick={() => setForm(form === 'req' ? 'none' : 'req')}>
            + রক্তের আবেদন
          </button>
        </div>
        {form === 'req' && (
          <ReqForm supabase={supabase} member={member}
            onDone={() => { setForm('none'); load() }} onCancel={() => setForm('none')} />
        )}
        {reqs.length === 0 && <p className="text-sm text-gray-500">এখন কোনো জরুরি রিকোয়েস্ট নেই</p>}
        {reqs.map(r => (
          <BloodRequestCard
            key={r.id}
            r={r}
            member={member}
            donorCount={donorCountsByGroup[r.blood_group]}
            onSelect={setSelectedReq}
            onToggleManaged={handleToggleManaged}
            onDelete={removeReq}
          />
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-bold">রক্তদাতা ডিরেক্টরি</h3>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {['all', ...GROUPS].map(x => (
            <button key={x} onClick={() => setG(x)}
              className={'px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap ' +
                (g === x ? 'bg-red-600 text-white' : 'bg-white border')}>
              {x === 'all' ? 'সকল গ্রুপ' : x}
            </button>
          ))}
        </div>
        <input className={input} placeholder="জেলা, থানা বা রক্তদাতার নাম খুঁজুন..." value={q}
          onChange={e => setQ(e.target.value)} />
        <p className="text-xs text-gray-500">
          মোট দাতা: {bn(list.length)} জন · প্রস্তুত: {bn(list.filter(ready).length)} জন
        </p>

        {list.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-4">কোনো রক্তদাতা পাওয়া যায়নি</p>
        )}
        {list.map(d => (
          <div key={d.id} className="bg-white rounded-xl p-4 shadow-sm space-y-2">
            <div className="flex justify-between items-center">
              <span className="bg-red-50 text-red-600 font-bold rounded-lg px-3 py-1 text-sm"><Ic i={Droplet} s={13} /> {d.blood_group}</span>
              {ready(d) ? (
                <span className="text-xs font-semibold text-green-700"><Ic i={Check} s={12} /> রক্ত দিতে প্রস্তুত</span>
              ) : d.available ? (
                <span className="text-xs font-semibold text-amber-600">সম্প্রতি রক্ত দিয়েছেন</span>
              ) : (
                <span className="text-xs font-semibold text-gray-400">এখন ব্যস্ত</span>
              )}
            </div>
            <p className="font-bold">{d.full_name}</p>
            <p className="text-sm text-gray-500"><Ic i={MapPin} s={12} /> {[d.upazila, d.district].filter(Boolean).join(', ') || '-'}</p>
            <p className="text-xs text-gray-500">
              সর্বশেষ রক্তদান: {d.last_donated ? dt(d.last_donated) : 'তথ্য নেই'} · মোট রক্তদান:{' '}
              <b className="text-red-600">{bn(d.total_donations || 0)} বার</b>
            </p>
            <p className="text-[11px] text-gray-400"><Ic i={Clock} s={12} /> তালিকাভুক্ত: {fmtDT(d.created_at)}</p>
            <div className="flex gap-2">
              {d.phone ? (
                <>
                  <a href={tel(d.phone)}
                    className="flex-1 text-center bg-green-700 text-white rounded-lg py-2 text-xs font-semibold">
                    <Ic i={Phone} /> কল দিন
                  </a>
                  <a href={wa(d.whatsapp || d.phone)} target="_blank" rel="noreferrer"
                    className="flex-1 text-center border border-green-700 text-green-700 rounded-lg py-2 text-xs font-semibold">
                    <Ic i={MessageCircle} /> হোয়াটসঅ্যাপ
                  </a>
                </>
              ) : (
                <span className="flex-1 text-center bg-gray-100 text-gray-500 rounded-lg py-2 text-xs font-semibold">
                  নম্বর দেখতে লগইন করুন
                </span>
              )}
              {d.facebook_url && (
                <a href={fbUrl(d.facebook_url)} target="_blank" rel="noreferrer"
                  className="flex-1 text-center border border-blue-600 text-blue-600 rounded-lg py-2 text-xs font-semibold">
                  <Ic i={ExternalLink} /> ফেসবুক
                </a>
              )}
            </div>
            {(isHealth || d.member_id === member?.id) && (
              <button className="text-xs text-red-600 underline" onClick={() => removeDonor(d.id)}>
                তালিকা থেকে সরান
              </button>
            )}
          </div>
        ))}
        <p className="text-[11px] text-gray-400 text-center">
          সাধারণত ৩ মাস পর আবার রক্ত দেওয়া যায়। রক্তদানের আগে সুস্থতা যাচাই করুন।
        </p>
      </div>

      {selectedReq && (
        <BloodRequestDetailModal
          supabase={supabase}
          request={selectedReq}
          member={member}
          onClose={() => setSelectedReq(null)}
          onUpdated={updated => {
            setReqs(prev => prev.map(x => (x.id === updated.id ? updated : x)))
            setSelectedReq(updated)
          }}
          onNav={onNav}
        />
      )}
    </div>
  )
}

function DonorForm({ supabase, member, own, onDone, onCancel }: any) {
  const [f, setF] = useState({
    blood_group: own?.blood_group || member?.blood_group || '',
    district: own?.district || member?.district || '',
    upazila: own?.upazila || member?.upazila || '',
    phone: own?.phone || member?.phone || '',
    whatsapp: own?.whatsapp || member?.whatsapp || '',
    facebook_url: own?.facebook_url || member?.facebook_url || '',
    last_donated: own?.last_donated || '',
    total: String(own?.total_donations ?? 0),
    available: own?.available ?? true,
    ok: !!own,
  })
  const [msg, setMsg] = useState('')
  const set = (k: string, v: any) => setF({ ...f, [k]: v })

  async function save() {
    if (!f.blood_group || !f.phone) { setMsg('রক্তের গ্রুপ ও ফোন নম্বর দিন'); return }
    if (!f.ok) { setMsg('তথ্য প্রকাশে সম্মতি দিতে টিক দিন'); return }
    const { error } = await supabase.from('blood_donors').upsert({
      member_id: member.id,
      full_name: member.full_name,
      blood_group: f.blood_group,
      district: f.district || null,
      upazila: f.upazila || null,
      phone: f.phone,
      whatsapp: f.whatsapp.trim() || null,
      facebook_url: fbUrl(f.facebook_url) || null,
      last_donated: f.last_donated || null,
      total_donations: Number(f.total) || 0,
      available: f.available,
    }, { onConflict: 'member_id' })
    if (error) setMsg('ব্যর্থ: ' + error.message)
    else onDone()
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
      <h3 className="font-bold text-sm">রক্তদাতা তথ্য</h3>
      <select className={input} value={f.blood_group} onChange={e => set('blood_group', e.target.value)}>
        <option value="">রক্তের গ্রুপ *</option>
        {GROUPS.map(x => <option key={x}>{x}</option>)}
      </select>
      <input className={input} type="tel" placeholder="ফোন নম্বর *" value={f.phone}
        onChange={e => set('phone', e.target.value)} />
      <input className={input} type="tel" placeholder="হোয়াটসঅ্যাপ নম্বর (ফোনের মতো হলে খালি রাখুন)" value={f.whatsapp}
        onChange={e => set('whatsapp', e.target.value)} />
      <input className={input} placeholder="ফেসবুক প্রোফাইল লিংক (ঐচ্ছিক)" value={f.facebook_url}
        onChange={e => set('facebook_url', e.target.value)} />
      <input className={input} placeholder="জেলা" value={f.district} onChange={e => set('district', e.target.value)} />
      <input className={input} placeholder="থানা/উপজেলা" value={f.upazila} onChange={e => set('upazila', e.target.value)} />
      <label className="text-xs text-gray-500">সর্বশেষ রক্তদানের তারিখ (থাকলে)</label>
      <input className={input} type="date" value={f.last_donated} onChange={e => set('last_donated', e.target.value)} />
      <input className={input} type="number" placeholder="মোট কতবার রক্ত দিয়েছেন" value={f.total}
        onChange={e => set('total', e.target.value)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.available} onChange={e => set('available', e.target.checked)} />
        আমি এখন রক্ত দিতে প্রস্তুত
      </label>
      <label className="flex items-start gap-2 text-xs text-gray-600">
        <input type="checkbox" className="mt-0.5" checked={f.ok} onChange={e => set('ok', e.target.checked)} />
        আমি সম্মতি দিচ্ছি যে আমার নাম, এলাকা, ফোন, হোয়াটসঅ্যাপ ও ফেসবুক লিংক সবার জন্য দৃশ্যমান হবে।
      </label>
      <div className="flex gap-2">
        <button className="flex-1 bg-red-600 text-white font-semibold rounded-lg py-2" onClick={save}>সংরক্ষণ</button>
        <button className="border rounded-lg px-4" onClick={onCancel}>বাতিল</button>
      </div>
      {msg && <p className="text-sm text-center text-red-600">{msg}</p>}
    </div>
  )
}

function ReqForm({ supabase, member, onDone, onCancel }: any) {
  const [f, setF] = useState({
    applicant_name: member?.full_name || '',
    blood_group: '',
    hospital: '',
    patient_problem: '',
    needed_by: '',
    urgent: false,
    district: member?.district || '',
    upazila: member?.upazila || '',
    contact: member?.phone || '',
    note: '',
  })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: any) => setF({ ...f, [k]: v })

  async function save() {
    if (busy) return
    if (!f.blood_group || !f.contact.trim()) { setMsg('রক্তের গ্রুপ ও যোগাযোগের নম্বর দিন'); return }
    if (!f.patient_problem.trim()) { setMsg('রোগীর সমস্যা কী, সংক্ষেপে লিখুন'); return }

    const neededIso = f.needed_by ? new Date(f.needed_by).toISOString() : null
    setBusy(true)
    const fullInsert: any = {
      blood_group: f.blood_group,
      hospital: f.hospital.trim() || null,
      district: f.district.trim() || null,
      upazila: f.upazila.trim() || null,
      contact: f.contact.trim(),
      patient_problem: f.patient_problem.trim(),
      needed_by: neededIso,
      urgent: !!f.urgent,
      applicant_name: f.applicant_name.trim() || null,
      note: f.note.trim() || null,
      is_managed: false,
      created_by: member?.id || null,
    }
    let res = await supabase.from('blood_requests').insert(fullInsert).select('*').single()
    if (res.error && /column|schema cache/i.test(res.error.message || '')) {
      const extra = [
        `সমস্যা: ${f.patient_problem.trim()}`,
        neededIso ? `প্রয়োজন: ${fmtDT(neededIso)}` : (f.urgent ? 'এখনই জরুরি' : ''),
        f.applicant_name.trim() ? `আবেদনকারী: ${f.applicant_name.trim()}` : '',
        f.note.trim(),
      ].filter(Boolean).join(' · ')
      res = await supabase.from('blood_requests').insert({
        blood_group: f.blood_group,
        hospital: f.hospital.trim() || null,
        district: f.district.trim() || null,
        upazila: f.upazila.trim() || null,
        contact: f.contact.trim(),
        note: extra,
        created_by: member?.id || null,
      }).select('*').single()
    }
    setBusy(false)
    if (res.error) setMsg('ব্যর্থ: ' + res.error.message)
    else {
      if (res.data?.id) {
        markOwnBloodRequest(res.data.id)
        saveBloodMeta(res.data.id, {
          patient_problem: f.patient_problem.trim(),
          needed_by: neededIso,
          urgent: !!f.urgent,
          applicant_name: f.applicant_name.trim() || null,
          is_managed: false,
        })
      }
      window.dispatchEvent(new CustomEvent('blood-updated'))
      onDone()
    }
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-2 border border-red-200">
      <input className={input} placeholder="আবেদনকারী বা রোগীর নাম" value={f.applicant_name} onChange={e => set('applicant_name', e.target.value)} />
      <select className={input} value={f.blood_group} onChange={e => set('blood_group', e.target.value)}>
        <option value="">রক্তের গ্রুপ *</option>
        {GROUPS.map(x => <option key={x}>{x}</option>)}
      </select>
      <input className={input} placeholder="হাসপাতালের নাম *" value={f.hospital} onChange={e => set('hospital', e.target.value)} />
      <input className={input} placeholder="রোগীর সমস্যা কী? * (যেমন: অপারেশন, ডেঙ্গু)" value={f.patient_problem} onChange={e => set('patient_problem', e.target.value)} />
      <div>
        <label className="text-xs text-gray-500 block mb-1">কখন রক্ত লাগবে? (তারিখ ও সময় — ২৪ ঘন্টা পর মুছে যাবে)</label>
        <input className={input} type="datetime-local" value={f.needed_by} onChange={e => set('needed_by', e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.urgent} onChange={e => set('urgent', e.target.checked)} />
        এখনই জরুরি
      </label>
      <div className="grid grid-cols-2 gap-2">
        <input className={input} placeholder="জেলা" value={f.district} onChange={e => set('district', e.target.value)} />
        <input className={input} placeholder="থানা/উপজেলা" value={f.upazila} onChange={e => set('upazila', e.target.value)} />
      </div>
      <input className={input} type="tel" placeholder="যোগাযোগের নম্বর *" value={f.contact} onChange={e => set('contact', e.target.value)} />
      <textarea className={input} rows={2} placeholder="অতিরিক্ত তথ্য" value={f.note} onChange={e => set('note', e.target.value)} />
      <div className="flex gap-2">
        <button className="flex-1 bg-red-600 text-white font-semibold rounded-lg py-2 disabled:opacity-50" disabled={busy} onClick={save}>
          {busy ? 'প্রকাশ হচ্ছে...' : 'প্রকাশ করুন'}
        </button>
        <button className="border rounded-lg px-4" onClick={onCancel}>বাতিল</button>
      </div>
      {msg && <p className="text-sm text-center text-red-600">{msg}</p>}
    </div>
  )
}

function NumsForm({ supabase, nums, onDone }: any) {
  const [sos, setSos] = useState(nums.sos_phone || '')
  const [ox, setOx] = useState(nums.oxygen_phone || '')

  async function save() {
    await supabase.from('settings')
      .update({ sos_phone: sos || null, oxygen_phone: ox || null }).eq('id', 1)
    onDone()
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
      <input className={input} placeholder="২৪/৭ রক্তদান কল সেন্টার নম্বর" value={sos} onChange={e => setSos(e.target.value)} />
      <input className={input} placeholder="অ্যাম্বুলেন্স ও অক্সিজেন ব্যাংক নম্বর" value={ox} onChange={e => setOx(e.target.value)} />
      <button className="w-full bg-green-700 text-white font-semibold rounded-lg py-2" onClick={save}>সেভ করুন</button>
    </div>
  )
}
