import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import PhotoPicker from './Upload'

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 bg-white outline-none focus:border-green-600'
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const fbUrl = (u: string) => {
  const v = (u || '').trim()
  if (!v) return ''
  return /^https?:\/\//i.test(v) ? v : 'https://' + v.replace(/^\/+/, '')
}

export default function ProfileEdit({ supabase, member, isAdmin, setMember }: any) {
  const [people, setPeople] = useState<any[]>([])
  const [target, setTarget] = useState<string>(member?.id || '')
  const [f, setF] = useState<any>(null)
  const [donor, setDonor] = useState(false)
  const [wasDonor, setWasDonor] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    supabase.from('members').select('id, full_name, member_code').order('full_name')
      .then(({ data }: any) => setPeople(data || []))
  }, [isAdmin])

  useEffect(() => {
    if (!target || !open) return
    if (f && f.id === target) return
    setF(null)
    setMsg('')
    supabase.from('members').select('*').eq('id', target).maybeSingle()
      .then(({ data }: any) => setF(data))
    supabase.from('blood_donors').select('id').eq('member_id', target).maybeSingle()
      .then(({ data }: any) => { setDonor(!!data); setWasDonor(!!data) })
  }, [target, open])

  if (!member) return null

  const isSelf = target === member.id
  const set = (k: string, v: string) => setF((p: any) => ({ ...p, [k]: v }))

  async function save() {
    setOk(false)
    if (!f.full_name?.trim()) { setMsg('নাম দিন'); return }
    if (isSelf && donor && (!f.blood_group || !(f.phone || '').trim())) {
      setMsg('রক্তদাতা তালিকায় থাকতে রক্তের গ্রুপ ও ফোন নম্বর দিন')
      return
    }

    setBusy(true)
    const upd: any = {
      full_name: f.full_name.trim(),
      phone: (f.phone || '').trim() || null,
      blood_group: f.blood_group || null,
      district: f.district || null,
      upazila: f.upazila || null,
      photo_url: f.photo_url || null,
      facebook_url: fbUrl(f.facebook_url) || null,
      whatsapp: (f.whatsapp || '').trim() || null,
    }
    upd.show_contact = !!f.show_contact

    const { error } = await supabase.from('members').update(upd).eq('id', target)
    if (error) { setBusy(false); setMsg('ব্যর্থ: ' + error.message); return }

    if (isSelf) {
      if (donor) {
        const { error: e2 } = await supabase.from('blood_donors').upsert({
          member_id: target,
          full_name: upd.full_name,
          blood_group: upd.blood_group,
          district: upd.district,
          upazila: upd.upazila,
          phone: upd.phone,
          whatsapp: upd.whatsapp,
          facebook_url: upd.facebook_url,
        }, { onConflict: 'member_id' })
        if (e2) { setBusy(false); setMsg('প্রোফাইল সেভ হয়েছে, কিন্তু রক্তদাতা তালিকায় যায়নি: ' + e2.message); return }
      } else if (wasDonor) {
        await supabase.from('blood_donors').delete().eq('member_id', target)
      }
      setWasDonor(donor)
    }

    setBusy(false)
    setOk(true)
    setMsg('প্রোফাইল সংরক্ষিত হয়েছে')
    if (isSelf) setMember({ ...member, ...upd })
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-expanded={false}
        className="w-full bg-white rounded-xl p-4 shadow-sm flex items-center justify-between text-left">
        <b>প্রোফাইল এডিট করুন</b>
        <ChevronDown size={18} className="text-gray-400" />
      </button>
    )
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
      <button type="button" onClick={() => setOpen(false)} aria-expanded={true}
        className="w-full flex items-center justify-between text-left">
        <h3 className="font-bold">প্রোফাইল সম্পাদনা</h3>
        <span className="text-xs text-gray-500 inline-flex items-center gap-1">বন্ধ করুন <ChevronUp size={15} /></span>
      </button>
      <p className="text-xs text-gray-500">
        আপনি নিজের প্রোফাইলের তথ্য বদলাতে পারবেন। পদবী, আইডি ও সদস্যপদ শুধু অ্যাডমিন বদলাতে পারে।
      </p>

      {isAdmin && (
        <select className={input} value={target} onChange={e => setTarget(e.target.value)}>
          <option value={member.id}>আমার প্রোফাইল</option>
          {people.filter(p => p.id !== member.id).map(p => (
            <option key={p.id} value={p.id}>{p.full_name} ({p.member_code})</option>
          ))}
        </select>
      )}

      {!f ? (
        <p className="text-sm text-gray-500 text-center py-2">লোড হচ্ছে...</p>
      ) : (
        <>
          {f.photo_url && <img src={f.photo_url} className="w-20 h-20 rounded-full object-cover" />}
          <PhotoPicker supabase={supabase} folder="members" label="ছবি বদলান"
            onDone={(u: string) => set('photo_url', u)} />
          <input className={input} placeholder="পূর্ণ নাম" value={f.full_name || ''}
            onChange={e => set('full_name', e.target.value)} />
          <input className={input} type="tel" placeholder="মোবাইল নম্বর" value={f.phone || ''}
            onChange={e => set('phone', e.target.value)} />
          <input className={input} type="tel" placeholder="হোয়াটসঅ্যাপ নম্বর" value={f.whatsapp || ''}
            onChange={e => set('whatsapp', e.target.value)} />
          <input className={input} placeholder="ফেসবুক প্রোফাইল লিংক" value={f.facebook_url || ''}
            onChange={e => set('facebook_url', e.target.value)} />
          <select className={input} value={f.blood_group || ''} onChange={e => set('blood_group', e.target.value)}>
            <option value="">রক্তের গ্রুপ</option>
            {GROUPS.map(g => <option key={g}>{g}</option>)}
          </select>
          <input className={input} placeholder="জেলা" value={f.district || ''}
            onChange={e => set('district', e.target.value)} />
          <input className={input} placeholder="থানা/উপজেলা" value={f.upazila || ''}
            onChange={e => set('upazila', e.target.value)} />

          {isSelf && (
            <label className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={donor} onChange={e => setDonor(e.target.checked)} />
              <span>
                <b>রক্তদাতা তালিকায় আমার তথ্য দেখান</b>
                <span className="block text-[11px] text-gray-600">
                  আমি সম্মতি দিচ্ছি: আমার নাম, এলাকা, ফোন, হোয়াটসঅ্যাপ ও ফেসবুক লিংক রক্তদাতা তালিকায় দেখা যাবে।
                </span>
              </span>
            </label>
          )}

          <label className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={!!f.show_contact}
              onChange={e => setF((p: any) => ({ ...p, show_contact: e.target.checked }))} />
            <span>
              <b>হোম পেজে আমার যোগাযোগ দেখান</b>
              <span className="block text-[11px] text-gray-600">
                কমিটির তালিকায় আমার ছবিতে চাপ দিলে যে কেউ আমার ফোন, হোয়াটসঅ্যাপ ও ফেসবুক লিংক দেখতে পাবে। যেকোনো সময় বন্ধ করা যাবে।
              </span>
            </span>
          </label>

          <button className="w-full bg-green-700 text-white font-semibold rounded-lg py-2.5 disabled:opacity-50"
            disabled={busy} onClick={save}>
            {busy ? 'অপেক্ষা করুন...' : 'সংরক্ষণ'}
          </button>
        </>
      )}
      {msg && <p className={'text-sm text-center ' + (ok ? 'text-green-700' : 'text-red-600')}>{msg}</p>}
    </div>
  )
}
