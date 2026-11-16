import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplet,
  Inbox as InboxIcon,
  LifeBuoy,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  StickyNote,
  XCircle,
} from 'lucide-react'
import { fmtDT } from './time'
import { Ic } from './UI'
import { playSound } from './sound'

const KIND_META: Record<string, { label: string; Icon: any }> = {
  blood: { label: 'রক্ত', Icon: Droplet },
  aid: { label: 'সাহায্য', Icon: LifeBuoy },
  contact: { label: 'বার্তা', Icon: Mail },
}
const ST: Record<string, { label: string; color: string; Icon: any }> = {
  pending: { label: 'অপেক্ষমাণ', color: '#d97706', Icon: Clock },
  approved: { label: 'গৃহীত', color: '#16a34a', Icon: CheckCircle2 },
  rejected: { label: 'প্রত্যাখ্যাত', color: '#dc2626', Icon: XCircle },
}
const bn = (n: number) => Number(n).toLocaleString('bn-BD')
const tel = (p: string) => 'tel:' + (p || '').replace(/[^\d+]/g, '')
const wa = (p: string) => {
  let d = (p || '').replace(/\D/g, '')
  if (d.startsWith('0')) d = '88' + d
  return 'https://wa.me/' + d
}

export default function Inbox({ supabase, member, kinds, canDelete }: any) {
  const [rows, setRows] = useState<any[]>([])
  const [kind, setKind] = useState<string>(kinds[0])
  const [st, setSt] = useState('pending')
  const [open, setOpen] = useState(true)
  const [msg, setMsg] = useState('')
  const [inlineEdit, setInlineEdit] = useState<{ id: string; mode: 'reject' | 'note'; val: string } | null>(null)
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null)

  async function load() {
    const { data } = await supabase.from('public_requests').select('*')
      .in('kind', kinds).order('created_at', { ascending: false }).limit(150)
    setRows(data || [])
  }
  useEffect(() => { load() }, [])

  const pend = (k: string) => rows.filter(r => r.kind === k && r.status === 'pending').length
  const total = kinds.reduce((t: number, k: string) => t + pend(k), 0)
  const list = rows.filter(r => r.kind === kind && (st === 'all' || r.status === st))

  async function approve(r: any) {
    setMsg('')
    let pid: string | null = null
    if (r.kind === 'blood') {
      const when = r.urgent ? 'এখনই জরুরি' : r.needed_by ? 'প্রয়োজন: ' + fmtDT(r.needed_by) : ''
      const note = [r.details, when, 'আবেদনকারী: ' + r.name].filter(Boolean).join(' · ')
      const { data, error } = await supabase.from('blood_requests').insert({
        blood_group: r.blood_group,
        hospital: r.hospital,
        district: r.district,
        upazila: r.upazila,
        contact: r.phone,
        note,
        patient_problem: r.patient_problem || null,
        created_by: member?.id || null,
      }).select('id').single()
      if (error) { playSound('error'); setMsg('প্রকাশ ব্যর্থ: ' + error.message); return }
      pid = data.id
    }
    const { error } = await supabase.from('public_requests').update({
      status: 'approved', decided_by: member?.id || null,
      decided_at: new Date().toISOString(), published_id: pid,
    }).eq('id', r.id)
    if (error) {
      playSound('error')
      setMsg('ব্যর্থ: ' + error.message)
    } else {
      playSound('success')
      setMsg(r.kind === 'blood' ? 'জরুরি রক্তের তালিকায় প্রকাশ হয়েছে' : 'আবেদন গৃহীত হয়েছে')
    }
    load()
  }

  async function submitReject(r: any, reason: string) {
    const { error } = await supabase.from('public_requests').update({
      status: 'rejected', admin_note: reason.trim() || null,
      decided_by: member?.id || null, decided_at: new Date().toISOString(),
    }).eq('id', r.id)
    setInlineEdit(null)
    if (error) { playSound('error'); setMsg('ব্যর্থ: ' + error.message) }
    else { playSound('tap'); setMsg('আবেদন প্রত্যাখ্যাত হয়েছে') }
    load()
  }

  async function submitNote(r: any, text: string) {
    await supabase.from('public_requests').update({ admin_note: text.trim() || null }).eq('id', r.id)
    setInlineEdit(null)
    playSound('success')
    load()
  }

  async function remove(id: string) {
    await supabase.from('public_requests').delete().eq('id', id)
    setConfirmDelId(null)
    playSound('delete')
    load()
  }

  return (
    <div className="bg-white rounded-xl p-3 shadow-sm space-y-3 border border-amber-300">
      <button className="w-full flex justify-between items-center" onClick={() => { playSound('tap'); setOpen(!open) }}>
        <b className="text-sm inline-flex items-center gap-1.5">
          <Ic i={InboxIcon} s={16} className="text-amber-700" />
          <span>আবেদন ইনবক্স</span>
        </b>
        <span className="flex items-center gap-2">
          {total > 0 && (
            <span className="bg-red-600 text-white text-xs rounded-full px-2 py-0.5">{bn(total)}</span>
          )}
          <span className="text-gray-400">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
        </span>
      </button>

      {open && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto">
            {kinds.map((k: string) => {
              const meta = KIND_META[k] || { label: k, Icon: Mail }
              const Icon = meta.Icon
              return (
                <button key={k} onClick={() => setKind(k)}
                  className={'px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ' +
                    (kind === k ? 'bg-green-700 text-white' : 'bg-white border')}>
                  <Icon size={14} />
                  <span>{meta.label}</span>
                  {pend(k) > 0 && <span className="text-xs">({bn(pend(k))})</span>}
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            {[['pending', 'অপেক্ষমাণ'], ['all', 'সব']].map(([k, l]) => (
              <button key={k} onClick={() => setSt(k)}
                className={'px-3 py-1 rounded-lg text-xs font-semibold ' +
                  (st === k ? 'bg-gray-800 text-white' : 'bg-white border')}>
                {l}
              </button>
            ))}
          </div>

          {msg && <p className="text-xs text-center font-semibold text-green-700">{msg}</p>}
          {list.length === 0 && <p className="text-sm text-gray-500 text-center py-3">কোনো আবেদন নেই</p>}

          {list.map(r => {
            const stMeta = ST[r.status] || ST.pending
            const StIcon = stMeta.Icon
            return (
              <div key={r.id} className="rounded-xl border p-3 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-sm">
                    {r.kind === 'blood' && <span className="text-red-600">{r.blood_group} · </span>}
                    {r.name}
                  </p>
                  <span className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: stMeta.color }}>
                    <StIcon size={12} />
                    <span>{stMeta.label}</span>
                  </span>
                </div>

                {r.kind === 'blood' && (
                  <>
                    <p className="text-xs flex items-center gap-1.5 flex-wrap">
                      <Building2 size={13} className="text-slate-500 shrink-0" />
                      <span>{r.hospital}</span>
                      {r.urgent && (
                        <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                          · <AlertTriangle size={12} /> এখনই জরুরি
                        </span>
                      )}
                    </p>
                    {r.patient_problem && <p className="text-xs text-red-700">রোগীর সমস্যা: {r.patient_problem}</p>}
                    {r.needed_by && !r.urgent && (
                      <p className="text-xs flex items-center gap-1">
                        <Clock size={12} className="text-amber-600 shrink-0" />
                        <span>প্রয়োজন: {fmtDT(r.needed_by)}</span>
                      </p>
                    )}
                  </>
                )}
                {r.kind === 'aid' && (
                  <p className="text-xs">
                    {r.aid_type}
                    {r.amount_needed ? ' · আনুমানিক ৳' + Number(r.amount_needed).toLocaleString('bn-BD') : ''}
                  </p>
                )}
                {r.kind === 'contact' && r.subject && <p className="text-xs font-semibold">{r.subject}</p>}
                {(r.district || r.upazila) && (
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <MapPin size={12} className="shrink-0" />
                    <span>{[r.upazila, r.district].filter(Boolean).join(', ')}</span>
                  </p>
                )}
                {r.details && <p className="text-sm text-gray-700 whitespace-pre-line">{r.details}</p>}
                {r.email && (
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <Mail size={12} className="shrink-0" />
                    <span>{r.email}</span>
                  </p>
                )}
                {r.admin_note && (
                  <p className="text-xs text-amber-700 flex items-center gap-1">
                    <StickyNote size={12} className="shrink-0" />
                    <span>{r.admin_note}</span>
                  </p>
                )}
                <p className="text-[10px] text-gray-400 flex items-center gap-1">
                  <Clock size={11} className="shrink-0" />
                  <span>{fmtDT(r.created_at)}</span>
                </p>

                <div className="flex flex-wrap gap-2 pt-1 items-center">
                  {r.phone && (
                    <>
                      <a href={tel(r.phone)} className="bg-green-700 text-white text-xs font-semibold rounded-lg px-3 py-1.5 inline-flex items-center gap-1">
                        <Phone size={12} />
                        <span>{r.phone}</span>
                      </a>
                      <a href={wa(r.phone)} target="_blank" rel="noreferrer"
                        className="border border-green-700 text-green-700 text-xs font-semibold rounded-lg px-3 py-1.5 inline-flex items-center gap-1">
                        <MessageCircle size={12} />
                        <span>হোয়াটসঅ্যাপ</span>
                      </a>
                    </>
                  )}
                  {r.status === 'pending' && (
                    <>
                      <button className="bg-blue-600 text-white text-xs font-semibold rounded-lg px-3 py-1.5 inline-flex items-center gap-1"
                        onClick={() => approve(r)}>
                        <Check size={12} />
                        <span>{r.kind === 'blood' ? 'যাচাই করে প্রকাশ' : 'গ্রহণ'}</span>
                      </button>
                      <button className="border border-red-300 text-red-600 text-xs rounded-lg px-3 py-1.5"
                        onClick={() => setInlineEdit({ id: r.id, mode: 'reject', val: '' })}>
                        প্রত্যাখ্যান
                      </button>
                    </>
                  )}
                  <button className="text-xs underline text-gray-600"
                    onClick={() => setInlineEdit({ id: r.id, mode: 'note', val: r.admin_note || '' })}>
                    নোট
                  </button>
                  {canDelete && (
                    confirmDelId === r.id ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span className="text-red-600 font-semibold">মুছবেন?</span>
                        <button className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold" onClick={() => remove(r.id)}>হ্যাঁ</button>
                        <button className="px-2 py-0.5 rounded border" onClick={() => setConfirmDelId(null)}>না</button>
                      </span>
                    ) : (
                      <button className="text-xs underline text-red-600" onClick={() => setConfirmDelId(r.id)}>মুছুন</button>
                    )
                  )}
                </div>

                {inlineEdit && inlineEdit.id === r.id && (
                  <div className="pt-2 flex gap-2 items-center">
                    <input
                      className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-green-600"
                      placeholder={inlineEdit.mode === 'reject' ? 'প্রত্যাখ্যানের কারণ (ঐচ্ছিক)' : 'অ্যাডমিন নোট লিখুন'}
                      value={inlineEdit.val}
                      onChange={e => {
                        const v = e.target.value
                        setInlineEdit(prev => (prev ? { ...prev, val: v } : null))
                      }}
                    />
                    <button
                      className="bg-green-700 text-white text-xs font-semibold rounded-lg px-3 py-1.5"
                      onClick={() =>
                        inlineEdit.mode === 'reject'
                          ? submitReject(r, inlineEdit.val)
                          : submitNote(r, inlineEdit.val)
                      }
                    >
                      সেভ
                    </button>
                    <button className="border text-xs rounded-lg px-2.5 py-1.5" onClick={() => setInlineEdit(null)}>
                      বাতিল
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
