import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  ImagePlus,
  Link2,
  Loader2,
  UserPlus,
  XCircle,
} from 'lucide-react'
import { cleanAiErrorMessage, logAudit, parseLegacyMembers } from './aiService'
import type { LegacyMemberDraft } from './types'

const norm = (s: string) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ')
const taka = (n: number) => '৳' + Number(n || 0).toLocaleString('bn-BD')

export default function LegacyImport({ supabase, member, user, onSaved }: any) {
  const [rawText, setRawText] = useState('')
  const [imgBase64, setImgBase64] = useState<string | null>(null)
  const [imgMime, setImgMime] = useState('image/jpeg')
  const [imgName, setImgName] = useState('')
  const [existingMembers, setExistingMembers] = useState<any[]>([])
  const [drafts, setDrafts] = useState<LegacyMemberDraft[]>([])
  const [pendingLinks, setPendingLinks] = useState<any[]>([])
  const [busyParse, setBusyParse] = useState(false)
  const [busySave, setBusySave] = useState(false)
  const [msg, setMsg] = useState('')

  async function load() {
    const [mRes, lRes] = await Promise.all([
      supabase.from('members').select('*').order('full_name'),
      supabase.from('member_account_links').select('*').order('created_at', { ascending: false }),
    ])
    setExistingMembers(mRes.data || [])
    if (!lRes.error) setPendingLinks(lRes.data || [])
  }

  useEffect(() => {
    load()
  }, [])

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result || '')
      setImgBase64(url.split(',')[1] || '')
      setImgMime(file.type || 'image/jpeg')
      setImgName(file.name)
    }
    reader.readAsDataURL(file)
  }

  function matchExisting(item: any) {
    const byCode = item.memberCode
      ? existingMembers.find(m => m.member_code && norm(m.member_code) === norm(item.memberCode))
      : null
    if (byCode) return { matched: byCode, reason: `সদস্য কোড (${byCode.member_code}) মিলেছে` }

    const byPhone = item.phone
      ? existingMembers.find(m => m.phone && norm(m.phone) === norm(item.phone))
      : null
    if (byPhone) return { matched: byPhone, reason: `ফোন নম্বর (${byPhone.phone}) মিলেছে` }

    const byEmail = item.email
      ? existingMembers.find(m => m.email && norm(m.email) === norm(item.email))
      : null
    if (byEmail) return { matched: byEmail, reason: `ইমেইল (${byEmail.email}) মিলেছে` }

    const byName = item.fullName
      ? existingMembers.find(m => norm(m.full_name) === norm(item.fullName))
      : null
    if (byName) return { matched: byName, reason: 'একই নাম আগে থেকেই আছে — অনুগ্রহ করে যাচাই করুন' }

    return { matched: null, reason: '' }
  }

  async function handleParse() {
    if (!rawText.trim() && !imgBase64) {
      setMsg('পুরোনো সদস্যদের তালিকা পেস্ট করুন অথবা খাতার ছবি দিন।')
      return
    }
    setBusyParse(true)
    setMsg('')
    try {
      const res = await parseLegacyMembers({
        supabase,
        rawText,
        imageBase64: imgBase64,
        mimeType: imgMime,
        member,
      })

      const rows: LegacyMemberDraft[] = (res.members || []).map((m: any, idx: number) => {
        const hit = matchExisting(m)
        return {
          id: 'leg-' + Date.now() + '-' + idx,
          fullName: m.fullName || '',
          memberCode: m.memberCode || '',
          phone: m.phone || '',
          email: m.email || '',
          role: m.role || 'member',
          joinedAt: m.joinedAt || '',
          openingBalance: Number(m.openingBalance || 0),
          historicalTotalPaid: Number(m.historicalTotalPaid || 0),
          notes: m.notes || '',
          uncertain: Boolean(m.uncertain),
          uncertainReason: m.uncertainReason || '',
          monthlyRecords: Array.isArray(m.monthlyRecords) ? m.monthlyRecords : [],
          matchedMemberId: hit.matched?.id || null,
          matchedMemberName: hit.matched?.full_name || null,
          duplicateReason: hit.reason,
          resolution: hit.matched ? 'merge_existing' : 'insert_new',
        }
      })

      setDrafts(rows)
      setMsg(`${rows.length} জন পুরোনো সদস্যের তথ্য প্রস্তুত হয়েছে। অনুগ্রহ করে যাচাই ও অনুমোদন করুন।`)
    } catch (err: any) {
      setMsg(cleanAiErrorMessage(err?.message || '', 'পুরোনো সদস্য তথ্য পার্স করা যায়নি।'))
    } finally {
      setBusyParse(false)
    }
  }

  function updateDraft(id: string, patch: Partial<LegacyMemberDraft>) {
    setDrafts(prev => prev.map(r => (r.id === id ? { ...r, ...patch } : r)))
  }

  async function approveBatchImport() {
    const active = drafts.filter(d => d.resolution !== 'skip' && d.fullName.trim())
    if (!active.length || busySave) return
    setBusySave(true)
    setMsg('')

    try {
      let importId: string | null = null
      try {
        const { data: imp } = await supabase
          .from('legacy_member_imports')
          .insert({
            batch_name: `পুরোনো সদস্য ব্যাচ (${new Date().toLocaleDateString('bn-BD')})`,
            source_type: imgBase64 ? 'ai_vision' : 'ai_text',
            uploaded_by: member?.id || null,
            total_records: active.length,
            approved_count: 0,
            status: 'pending_review',
          })
          .select('id')
          .maybeSingle()
        importId = imp?.id || null
      } catch {}

      let saved = 0
      const today = new Date().toLocaleDateString('en-CA')

      for (const d of active) {
        let targetMemberId = d.matchedMemberId

        if (d.resolution === 'insert_new' || !targetMemberId) {
          const newCode = d.memberCode?.trim() || `MSF-${Math.floor(1000 + Math.random() * 9000)}`
          const insertMem: any = {
            full_name: d.fullName.trim(),
            member_code: newCode,
            phone: d.phone?.trim() || null,
            email: d.email?.trim() || null,
            role: 'member',
            joined_at: d.joinedAt || null,
            is_active: true,
          }
          const { data: inserted, error: mErr } = await supabase
            .from('members')
            .insert({
              ...insertMem,
              historical_note: d.notes || null,
              legacy_imported: true,
            })
            .select()
            .maybeSingle()

          if (mErr) {
            const { data: insBasic, error: mErr2 } = await supabase
              .from('members')
              .insert(insertMem)
              .select()
              .maybeSingle()
            if (mErr2) throw new Error(`${d.fullName}: ${mErr2.message}`)
            targetMemberId = insBasic?.id
          } else {
            targetMemberId = inserted?.id
          }
        } else if (d.resolution === 'merge_existing' && targetMemberId) {
          await supabase
            .from('members')
            .update({
              phone: d.phone?.trim() || undefined,
              email: d.email?.trim() || undefined,
              joined_at: d.joinedAt || undefined,
            })
            .eq('id', targetMemberId)
        }

        if (targetMemberId) {
          // Record historical opening balance if lump sum exists without monthly breakdown
          if (d.historicalTotalPaid > 0 || d.openingBalance > 0) {
            try {
              await supabase.from('member_opening_balances').upsert(
                {
                  member_id: targetMemberId,
                  as_of_date: today,
                  total_historical_paid: d.historicalTotalPaid || d.openingBalance || 0,
                  total_historical_due: 0,
                  historical_months_summary: d.notes || 'পুরোনো খাতা হতে সংরক্ষিত জের',
                  created_by: member?.id || null,
                },
                { onConflict: 'member_id,as_of_date' }
              )
            } catch {}
          }

          // Insert only explicitly documented monthly records (never fabricate missing months)
          for (const mr of d.monthlyRecords || []) {
            if (!mr.year || !mr.month || !(mr.paidAmount > 0)) continue
            await supabase.from('monthly_fees').insert({
              member_id: targetMemberId,
              year: mr.year,
              month: mr.month,
              amount: mr.paidAmount,
              status: 'paid',
              paid_on: mr.paymentDate || today,
            })
            try {
              await supabase.from('monthly_member_contributions').insert({
                member_id: targetMemberId,
                contribution_year: mr.year,
                contribution_month: mr.month,
                expected_amount: mr.expectedAmount || mr.paidAmount,
                paid_amount: mr.paidAmount,
                payment_date: mr.paymentDate || today,
                is_historical: true,
                recorded_by: member?.id || null,
              })
            } catch {}
          }

          if (importId) {
            try {
              await supabase.from('legacy_member_records').insert({
                import_id: importId,
                full_name: d.fullName,
                member_code: d.memberCode || null,
                phone: d.phone || null,
                email: d.email || null,
                joined_at: d.joinedAt || null,
                opening_balance: d.openingBalance || 0,
                historical_total_paid: d.historicalTotalPaid || 0,
                monthly_records: d.monthlyRecords || [],
                matched_member_id: targetMemberId,
                duplicate_reason: d.duplicateReason || null,
                approval_status: d.resolution === 'merge_existing' ? 'merged' : 'approved',
                approved_by: member?.id || null,
              })
            } catch {}
          }
        }
        saved++
      }

      if (importId) {
        try {
          await supabase
            .from('legacy_member_imports')
            .update({ approved_count: saved, status: 'approved', updated_at: new Date().toISOString() })
            .eq('id', importId)
        } catch {}
      }

      await logAudit({
        supabase,
        user,
        member,
        action: 'approve_legacy_members_import',
        entityTable: 'legacy_member_imports',
        entityId: importId,
        afterData: { importedCount: saved },
        source: 'legacy_import',
      })

      setDrafts([])
      setRawText('')
      setImgBase64(null)
      setMsg(`সফল: ${saved} জন পুরোনো সদস্যের তথ্য ও অনুমোদিত ইতিহাস সংরক্ষিত হয়েছে।`)
      await load()
      onSaved?.()
    } catch (err: any) {
      setMsg('ইম্পোর্ট ব্যর্থ: ' + (err?.message || 'ত্রুটি'))
    } finally {
      setBusySave(false)
    }
  }

  async function approveLinkRequest(req: any, targetMemberId: string) {
    if (!targetMemberId) {
      setMsg('আগে মিলানো সদস্য নির্বাচন করুন।')
      return
    }
    try {
      const { error } = await supabase.rpc('approve_member_account_link', {
        p_link_id: req.id,
        p_member_id: targetMemberId,
      })
      if (error) {
        // Fallback direct update if RPC isn't deployed yet
        await supabase
          .from('members')
          .update({ auth_user_id: req.auth_user_id })
          .eq('id', targetMemberId)
        await supabase
          .from('member_account_links')
          .update({
            matched_member_id: targetMemberId,
            status: 'approved',
            reviewed_by: member?.id || null,
            reviewed_at: new Date().toISOString(),
          })
          .eq('id', req.id)
      }
      await logAudit({
        supabase,
        user,
        member,
        action: 'approve_member_account_link',
        entityTable: 'member_account_links',
        entityId: req.id,
        afterData: { matched_member_id: targetMemberId },
        source: 'admin',
      })
      setMsg('সদস্য অ্যাকাউন্ট লিংক অনুমোদিত হয়েছে।')
      load()
      onSaved?.()
    } catch (err: any) {
      setMsg('অনুমোদন ব্যর্থ: ' + err?.message)
    }
  }

  async function rejectLinkRequest(req: any) {
    await supabase
      .from('member_account_links')
      .update({
        status: 'rejected',
        reviewed_by: member?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id)
    load()
  }

  const pendingOnly = pendingLinks.filter(l => l.status === 'pending')

  return (
    <div className="space-y-4">
      {/* 1. Pending Account Link Requests */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3 border border-amber-200">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm flex items-center gap-1.5">
            <Link2 size={17} className="text-amber-600" />
            <span>পুরোনো সদস্য অ্যাকাউন্ট লিংক অনুরোধ ({pendingOnly.length}টি)</span>
          </h3>
        </div>
        {pendingOnly.length === 0 ? (
          <p className="text-xs text-gray-500">কোনো অপেক্ষমাণ অ্যাকাউন্ট লিংক অনুরোধ নেই।</p>
        ) : (
          pendingOnly.map(req => {
            const autoMatch = existingMembers.find(
              m =>
                (req.requested_member_code && norm(m.member_code) === norm(req.requested_member_code)) ||
                (req.phone && norm(m.phone) === norm(req.phone)) ||
                (req.email && norm(m.email) === norm(req.email))
            )
            return (
              <LinkApprovalRow
                key={req.id}
                req={req}
                members={existingMembers}
                initialMatch={autoMatch?.id || ''}
                onApprove={approveLinkRequest}
                onReject={rejectLinkRequest}
              />
            )
          })
        )}
      </div>

      {/* 2. Batch Import ~50 Existing Members */}
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3 border border-slate-200">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-[var(--prem-primary)]" />
            <span>পূর্বের ৫০ জন বা ততোধিক সদস্যের তথ্য একসাথে তোলা</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            সদস্য তালিকা (নাম, কোড, ফোন, যোগদানের তারিখ, পূর্বের মোট জমা) পেস্ট করুন অথবা রেজিস্টারের ছবি আপলোড করুন। অজানা মাসের তথ্য নিজে থেকে বানানো হবে না—সেগুলো Opening Balance হিসেবে সংরক্ষিত হবে।
          </p>
        </div>

        <textarea
          rows={5}
          value={rawText}
          onChange={e => setRawText(e.target.value)}
          placeholder={
            'নমুনা:\nMSF-001 | আব্দুর রহমান | 01711-000001 | 2022-01-01 | মোট জমা 6500\nMSF-002 | মাহমুদুল হাসান | 01812-000002 | 2023-03-10 | মোট জমা 4200'
          }
          className="w-full border border-gray-300 rounded-xl p-3 text-xs font-mono bg-white"
        />

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--prem-primary)] text-[var(--prem-primary)] text-xs font-semibold">
            <ImagePlus size={15} />
            <span>{imgName ? `ছবি: ${imgName}` : 'রেজিস্টারের ছবি দিন (ঐচ্ছিক)'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
          </label>
          <button
            type="button"
            disabled={busyParse}
            onClick={handleParse}
            className="flex-1 bg-[var(--prem-primary)] text-white font-bold rounded-xl py-2.5 px-4 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busyParse && <Loader2 size={15} className="animate-spin" />}
            <span>{busyParse ? 'AI দিয়ে বিশ্লেষণ হচ্ছে...' : 'AI দিয়ে সদস্য তালিকা প্রস্তুত করুন'}</span>
          </button>
        </div>
      </div>

      {/* Preview Drafts with Duplicate / Merge Control */}
      {drafts.length > 0 && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
          <h4 className="font-bold text-sm">সদস্য ইম্পোর্ট যাচাই ({drafts.length} জন)</h4>
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {drafts.map(d => (
              <div
                key={d.id}
                className={
                  'rounded-xl border p-3 text-xs space-y-2 ' +
                  (d.matchedMemberId
                    ? 'border-amber-400 bg-amber-50/70'
                    : d.uncertain
                      ? 'border-rose-300 bg-rose-50/60'
                      : 'border-gray-200')
                }
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <b className="text-sm">{d.fullName}</b>
                  {d.matchedMemberId && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800">
                      <AlertTriangle size={13} />
                      <span>{d.duplicateReason}</span>
                    </span>
                  )}
                </div>

                {d.uncertain && (
                  <p className="text-[11px] text-rose-700 font-semibold">
                    অস্পষ্ট তথ্য: {d.uncertainReason}
                  </p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={d.fullName}
                    onChange={e => updateDraft(d.id, { fullName: e.target.value })}
                    placeholder="পূর্ণ নাম *"
                  />
                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={d.memberCode}
                    onChange={e => updateDraft(d.id, { memberCode: e.target.value })}
                    placeholder="সদস্য কোড"
                  />
                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={d.phone}
                    onChange={e => updateDraft(d.id, { phone: e.target.value })}
                    placeholder="ফোন নম্বর"
                  />
                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    type="date"
                    value={d.joinedAt}
                    onChange={e => updateDraft(d.id, { joinedAt: e.target.value })}
                  />
                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    type="number"
                    value={d.historicalTotalPaid}
                    onChange={e => updateDraft(d.id, { historicalTotalPaid: Number(e.target.value) })}
                    placeholder="পূর্বের মোট জমা"
                  />
                  <select
                    className="border rounded-lg px-2 py-1.5 bg-white font-semibold"
                    value={d.resolution}
                    onChange={e => updateDraft(d.id, { resolution: e.target.value as any })}
                  >
                    <option value="insert_new">নতুন সদস্য হিসেবে যোগ</option>
                    {d.matchedMemberId && (
                      <option value="merge_existing">
                        বিদ্যমান সদস্যের সাথে মার্জ ({d.matchedMemberName})
                      </option>
                    )}
                    <option value="skip">বাদ দিন</option>
                  </select>
                </div>

                {d.monthlyRecords.length > 0 && (
                  <p className="text-[11px] text-[var(--prem-primary)]">
                    চিহ্নিত মাসিক রেকর্ড: {d.monthlyRecords.length} মাস (মোট{' '}
                    {taka(d.monthlyRecords.reduce((s, r) => s + Number(r.paidAmount || 0), 0))})
                  </p>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={busySave}
            onClick={approveBatchImport}
            className="w-full bg-[var(--prem-primary)] text-white font-bold rounded-xl py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busySave ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={18} />}
            <span>
              {busySave
                ? 'সংরক্ষণ হচ্ছে...'
                : `অনুমোদন ও সংরক্ষণ করুন (${drafts.filter(d => d.resolution !== 'skip').length} জন)`}
            </span>
          </button>
        </div>
      )}

      {msg && (
        <div className="rounded-xl p-3 text-xs font-semibold flex items-center gap-2 bg-slate-50 border border-slate-300 text-slate-800">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{msg}</span>
        </div>
      )}
    </div>
  )
}

function LinkApprovalRow({ req, members, initialMatch, onApprove, onReject }: any) {
  const [selectedId, setSelectedId] = useState(initialMatch)
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs space-y-2">
      <div className="flex justify-between gap-2">
        <div>
          <p className="font-bold">কোড: {req.requested_member_code}</p>
          <p className="text-gray-600">
            নাম: {req.requested_name || '-'} · ফোন: {req.phone || '-'} · ইমেইল: {req.email || '-'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <select
          className="flex-1 min-w-[180px] border rounded-lg px-2 py-1.5 bg-white"
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
        >
          <option value="">সদস্য নির্বাচন করুন...</option>
          {members.map((m: any) => (
            <option key={m.id} value={m.id}>
              {m.full_name} ({m.member_code || '-'})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onApprove(req, selectedId)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--prem-primary)] text-white font-bold"
        >
          <CheckCircle2 size={14} />
          <span>অনুমোদন</span>
        </button>
        <button
          type="button"
          onClick={() => onReject(req)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 font-bold"
        >
          <XCircle size={14} />
          <span>বাতিল</span>
        </button>
      </div>
    </div>
  )
}
