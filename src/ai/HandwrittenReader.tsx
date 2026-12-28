import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileCheck2,
  ImagePlus,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react'
import { analyzeHandwrittenLedger, cleanAiErrorMessage, logAudit } from './aiService'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type VisionLedgerEntry } from './types'

const taka = (n: number) => '৳' + Number(n || 0).toLocaleString('bn-BD')
const norm = (s: string) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ')

interface ScannedPage {
  id: string
  pageNumber: number
  fileName: string
  mimeType: string
  dataUrl: string
  base64: string
  status: 'pending' | 'scanning' | 'done' | 'error'
  summary: string
  uncertainNotes: string[]
  error?: string
  documentId?: string | null
}

export default function HandwrittenReader({ supabase, member, user, onSaved }: any) {
  const [pages, setPages] = useState<ScannedPage[]>([])
  const [entries, setEntries] = useState<VisionLedgerEntry[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [funds, setFunds] = useState<any[]>([])
  const [existingDon, setExistingDon] = useState<any[]>([])
  const [existingExp, setExistingExp] = useState<any[]>([])
  const [existingFees, setExistingFees] = useState<any[]>([])
  const [busyScan, setBusyScan] = useState(false)
  const [busySave, setBusySave] = useState(false)
  const [msg, setMsg] = useState('')

  async function loadRefData() {
    const [m, f, d, e, fe] = await Promise.all([
      supabase.from('public_members').select('id, full_name, member_code').order('full_name'),
      supabase.from('funds').select('id, name').order('name'),
      supabase.from('donations').select('amount, donated_on, donor_name, member_id'),
      supabase.from('expenses').select('amount, spent_on, description'),
      supabase.from('monthly_fees').select('member_id, year, month, amount'),
    ])
    setMembers(m.data || [])
    setFunds(f.data || [])
    setExistingDon(d.data || [])
    setExistingExp(e.data || [])
    setExistingFees(fe.data || [])
  }

  useEffect(() => {
    loadRefData()
  }, [])

  function addImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return

    files.forEach((file, idx) => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = String(reader.result || '')
        const base64 = dataUrl.split(',')[1] || ''
        setPages(prev => [
          ...prev,
          {
            id: 'pg-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).slice(2, 5),
            pageNumber: prev.length + idx + 1,
            fileName: file.name,
            mimeType: file.type || 'image/jpeg',
            dataUrl,
            base64,
            status: 'pending',
            summary: '',
            uncertainNotes: [],
          },
        ])
      }
      reader.readAsDataURL(file)
    })
  }

  function checkDuplicate(item: Partial<VisionLedgerEntry>): { isDup: boolean; note: string } {
    const amt = Number(item.amount || 0)
    if (!(amt > 0)) return { isDup: false, note: '' }
    if (item.entryType === 'monthly_fee' && item.matchedMemberId && item.year && item.month) {
      const hit = existingFees.find(
        f =>
          f.member_id === item.matchedMemberId &&
          Number(f.year) === Number(item.year) &&
          Number(f.month) === Number(item.month)
      )
      if (hit) {
        return { isDup: true, note: `${item.year}-${item.month} মাসের চাঁদা আগেই আছে (৳${hit.amount})` }
      }
    }
    if (item.entryType === 'donation' && item.date) {
      const hit = existingDon.find(
        d =>
          Number(d.amount) === amt &&
          String(d.donated_on || '') === String(item.date) &&
          ((item.matchedMemberId && d.member_id === item.matchedMemberId) ||
            (item.personOrTitle && norm(d.donor_name) === norm(item.personOrTitle)))
      )
      if (hit) return { isDup: true, note: 'একই তারিখ ও টাকার অনুদান আগেই আছে' }
    }
    if (item.entryType === 'expense' && item.date) {
      const hit = existingExp.find(
        x =>
          Number(x.amount) === amt &&
          String(x.spent_on || '') === String(item.date) &&
          norm(x.description) === norm(item.personOrTitle || '')
      )
      if (hit) return { isDup: true, note: 'একই তারিখ ও টাকার খরচ আগেই আছে' }
    }
    return { isDup: false, note: '' }
  }

  async function scanAllPages() {
    const pendingPages = pages.filter(p => p.status === 'pending' || p.status === 'error')
    if (!pendingPages.length || busyScan) return
    setBusyScan(true)
    setMsg('')

    const defaultFundId = funds.find(f => f.name.includes('সাধারণ'))?.id || funds[0]?.id || ''
    const today = new Date().toLocaleDateString('en-CA')
    const now = new Date()

    for (const pg of pendingPages) {
      setPages(prev => prev.map(x => (x.id === pg.id ? { ...x, status: 'scanning', error: undefined } : x)))
      try {
        const res = await analyzeHandwrittenLedger({
          supabase,
          imageBase64: pg.base64,
          mimeType: pg.mimeType,
          knownMembers: members,
          knownFunds: funds,
          pageNumber: pg.pageNumber,
          member,
        })

        // Save document provenance record
        let docId: string | null = null
        try {
          const { data: docRow } = await supabase
            .from('ai_uploaded_documents')
            .insert({
              uploaded_by: user?.id || null,
              member_id: member?.id || null,
              document_type: 'ledger_book',
              file_name: pg.fileName,
              page_number: pg.pageNumber,
              extracted_data: res,
              uncertain_fields: res.uncertainNotes || [],
              status: 'pending_review',
            })
            .select('id')
            .maybeSingle()
          docId = docRow?.id || null
        } catch {}

        const newEntries: VisionLedgerEntry[] = (res.entries || []).map((raw: any, i: number) => {
          const et =
            raw.entryType === 'monthly_fee' || raw.entryType === 'expense' ? raw.entryType : 'donation'
          const matchedMem =
            members.find(m => m.id === raw.matchedMemberId) ||
            members.find(m => raw.matchedMemberCode && norm(m.member_code) === norm(raw.matchedMemberCode)) ||
            members.find(m => raw.personOrTitle && norm(m.full_name) === norm(raw.personOrTitle)) ||
            null

          const matchedFund =
            funds.find(f => f.id === raw.fundId) ||
            funds.find(f => raw.fundName && norm(f.name).includes(norm(raw.fundName))) ||
            funds.find(f => f.id === defaultFundId) ||
            null

          const draft: VisionLedgerEntry = {
            id: pg.id + '-r' + i,
            rowNumber: Number(raw.rowNumber || i + 1),
            entryType: et,
            rawText: raw.rawText || '',
            personOrTitle: raw.personOrTitle || '',
            matchedMemberId: matchedMem?.id || '',
            matchedMemberCode: matchedMem?.member_code || raw.matchedMemberCode || '',
            amount: Number(raw.amount || 0),
            date: raw.date || today,
            year: Number(raw.year || now.getFullYear()),
            month: Number(raw.month || now.getMonth() + 1),
            fundId: matchedFund?.id || defaultFundId,
            fundName: matchedFund?.name || '',
            category:
              raw.category ||
              (et === 'expense'
                ? 'মানবসেবা কার্যক্রম'
                : et === 'monthly_fee'
                  ? 'সদস্যদের মাসিক চাঁদা'
                  : 'সাধারণ অনুদান'),
            method: raw.method || 'হাতে হাতে',
            notes: raw.notes || `খাতা পৃষ্ঠা #${pg.pageNumber}`,
            confidence: raw.confidence || 'medium',
            uncertain: Boolean(raw.uncertain || !(Number(raw.amount) > 0)),
            uncertainReason: raw.uncertainReason || (!(Number(raw.amount) > 0) ? 'টাকার পরিমাণ স্পষ্ট নয়' : ''),
            isDuplicate: false,
            duplicateNote: '',
            selected: !raw.uncertain && Number(raw.amount) > 0,
            pageNumber: pg.pageNumber,
          }
          const dup = checkDuplicate(draft)
          draft.isDuplicate = dup.isDup
          draft.duplicateNote = dup.note
          if (dup.isDup) draft.selected = false
          return draft
        })

        setEntries(prev => [...prev, ...newEntries])
        setPages(prev =>
          prev.map(x =>
            x.id === pg.id
              ? {
                  ...x,
                  status: 'done',
                  summary: res.pageSummary || '',
                  uncertainNotes: res.uncertainNotes || [],
                  documentId: docId,
                }
              : x
          )
        )
      } catch (err: any) {
        setPages(prev =>
          prev.map(x =>
            x.id === pg.id
              ? { ...x, status: 'error', error: cleanAiErrorMessage(err?.message || '', 'স্ক্যান ব্যর্থ') }
              : x
          )
        )
      }
    }
    setBusyScan(false)
  }

  function updateEntry(id: string, patch: Partial<VisionLedgerEntry>) {
    setEntries(prev =>
      prev.map(row => {
        if (row.id !== id) return row
        const updated = { ...row, ...patch }
        if (patch.matchedMemberId !== undefined) {
          const m = members.find(x => x.id === patch.matchedMemberId)
          updated.matchedMemberCode = m?.member_code || ''
          if (m && !updated.personOrTitle) updated.personOrTitle = m.full_name
        }
        const dup = checkDuplicate(updated)
        updated.isDuplicate = dup.isDup
        updated.duplicateNote = dup.note
        return updated
      })
    )
  }

  const selectedEntries = entries.filter(e => e.selected && e.amount > 0)
  const uncertainSelected = selectedEntries.filter(e => e.uncertain)

  async function approveAndSave() {
    if (!selectedEntries.length || busySave) return
    if (uncertainSelected.length > 0) {
      setMsg(
        `সতর্কতা: নির্বাচিত ${uncertainSelected.length}টি এন্ট্রি এখনও "অনিশ্চিত" হিসেবে চিহ্নিত। সেগুলো যাচাই করে "নিশ্চিত" টিক দিন অথবা আনচেক করুন।`
      )
      return
    }

    setBusySave(true)
    setMsg('')
    let savedCount = 0
    const docId = pages.find(p => p.documentId)?.documentId || null

    try {
      for (const row of selectedEntries) {
        if (row.entryType === 'monthly_fee') {
          if (!row.matchedMemberId) continue
          const { error } = await supabase.from('monthly_fees').insert({
            member_id: row.matchedMemberId,
            year: row.year,
            month: row.month,
            amount: row.amount,
            status: 'paid',
            paid_on: row.date,
          })
          if (error) throw new Error(error.message)
          try {
            await supabase.from('monthly_member_contributions').insert({
              member_id: row.matchedMemberId,
              contribution_year: row.year,
              contribution_month: row.month,
              expected_amount: row.amount,
              paid_amount: row.amount,
              payment_date: row.date,
              payment_method: row.method || 'হাতে হাতে',
              note: row.notes,
              is_historical: true,
              source_document_id: docId,
              recorded_by: member?.id || null,
            })
          } catch {}
          savedCount++
        } else if (row.entryType === 'donation') {
          const payload: any = {
            receipt_no: 'BK-' + Date.now().toString().slice(-6) + '-' + (savedCount + 1),
            member_id: row.matchedMemberId || null,
            donor_name: row.matchedMemberId ? null : row.personOrTitle || 'খাতা এন্ট্রি',
            amount: row.amount,
            fund_id: row.fundId || funds[0]?.id,
            method: row.method || 'হাতে হাতে',
            donated_on: row.date,
          }
          const { error } = await supabase.from('donations').insert({
            ...payload,
            category: row.category,
            is_historical: true,
            source_document_id: docId,
            notes: row.notes,
            recorded_by: member?.id || null,
          })
          if (error) {
            const { error: e2 } = await supabase.from('donations').insert(payload)
            if (e2) throw new Error(e2.message)
          }
          savedCount++
        } else {
          const { error } = await supabase.from('expenses').insert({
            voucher_no: 'BV-' + Date.now().toString().slice(-6) + '-' + (savedCount + 1),
            amount: row.amount,
            fund_id: row.fundId || funds[0]?.id,
            category: row.category || 'মানবসেবা কার্যক্রম',
            description: row.personOrTitle || row.notes || 'খাতা থেকে এন্ট্রি',
            spent_on: row.date,
            approved_by: member?.id || null,
          })
          if (error) throw new Error(error.message)
          savedCount++
        }
      }

      if (docId) {
        try {
          await supabase
            .from('ai_uploaded_documents')
            .update({
              status: 'approved',
              reviewed_by: member?.id || null,
              reviewed_at: new Date().toISOString(),
            })
            .eq('id', docId)
        } catch {}
      }

      await logAudit({
        supabase,
        user,
        member,
        action: 'approve_vision_ledger_import',
        entityTable: 'ai_uploaded_documents',
        entityId: docId,
        afterData: { savedCount, totalPages: pages.length },
        source: 'vision_ledger',
      })

      setMsg(`সফল: ${savedCount}টি হিসাব অনুমোদন ও স্থায়ীভাবে সংরক্ষণ করা হয়েছে।`)
      setEntries(prev => prev.filter(e => !e.selected))
      await loadRefData()
      onSaved?.()
    } catch (err: any) {
      setMsg('সংরক্ষণ ব্যর্থ: ' + (err?.message || 'ত্রুটি'))
    } finally {
      setBusySave(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3 border border-slate-200">
        <div>
          <h3 className="font-bold text-base">হাতে লেখা হিসাব খাতা AI রিডার (Vision OCR)</h3>
          <p className="text-xs text-gray-500">
            বাংলা বা ইংরেজি হাতে লেখা হিসাব খাতার একাধিক পৃষ্ঠার ছবি তুলুন বা আপলোড করুন। AI কোনো অস্পষ্ট সংখ্যা অনুমান করবে না—যাচাই ও আপনার অনুমোদন ছাড়া কোনো হিসাব সেভ হবে না।
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="cursor-pointer rounded-xl border border-dashed border-[var(--prem-primary)] bg-slate-50/70 py-3 px-3 flex items-center justify-center gap-2 text-sm font-semibold text-slate-800">
            <ImagePlus size={18} />
            <span>খাতার ছবি যোগ করুন</span>
            <input type="file" accept="image/*" multiple className="hidden" onChange={addImages} />
          </label>
          <label className="cursor-pointer rounded-xl border border-dashed border-sky-500 bg-sky-50/70 py-3 px-3 flex items-center justify-center gap-2 text-sm font-semibold text-sky-800">
            <Camera size={18} />
            <span>ক্যামেরায় ছবি তুলুন</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={addImages}
            />
          </label>
        </div>

        {pages.length > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {pages.map(pg => (
                <div key={pg.id} className="rounded-xl border p-2 bg-gray-50 space-y-1.5 relative">
                  <img
                    src={pg.dataUrl}
                    alt={pg.fileName}
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-bold truncate">পৃষ্ঠা #{pg.pageNumber}</span>
                    <button
                      type="button"
                      onClick={() => setPages(prev => prev.filter(x => x.id !== pg.id))}
                      className="text-rose-500 p-0.5"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="text-[10px] font-semibold flex items-center gap-1">
                    {pg.status === 'pending' && 'অপেক্ষমাণ'}
                    {pg.status === 'scanning' && 'AI পড়ছে...'}
                    {pg.status === 'done' && (
                      <span className="inline-flex items-center gap-1 text-[var(--prem-primary)]">
                        <CheckCircle2 size={12} /> বিশ্লেষণ সম্পন্ন
                      </span>
                    )}
                    {pg.status === 'error' && (
                      <span className="inline-flex items-center gap-1 text-rose-600">
                        <XCircle size={12} /> {pg.error}
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={busyScan || !pages.some(p => p.status === 'pending' || p.status === 'error')}
              onClick={scanAllPages}
              className="w-full bg-[var(--prem-primary)] text-white font-bold rounded-xl py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busyScan && <Loader2 size={16} className="animate-spin" />}
              <span>{busyScan ? 'Gemini Vision দিয়ে পড়া হচ্ছে...' : 'AI দিয়ে খাতার লেখা পড়ুন'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Editable Review Table */}
      {entries.length > 0 && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h4 className="font-bold text-sm">শনাক্তকৃত এন্ট্রি যাচাই ও সম্পাদনা ({entries.length}টি)</h4>
              <p className="text-[11px] text-gray-500">
                অস্পষ্ট বা ডুপ্লিকেট এন্ট্রিগুলো লাল/হলুদ রঙে চিহ্নিত। প্রয়োজনে ঠিক করে অনুমোদন দিন।
              </p>
            </div>
            <span className="text-xs font-bold text-[var(--prem-primary)]">
              নির্বাচিত: {selectedEntries.length}টি · মোট{' '}
              {taka(selectedEntries.reduce((s, r) => s + Number(r.amount || 0), 0))}
            </span>
          </div>

          <div className="space-y-3">
            {entries.map(row => (
              <div
                key={row.id}
                className={
                  'rounded-xl border p-3 space-y-2 text-xs ' +
                  (row.uncertain
                    ? 'border-amber-400 bg-amber-50/70'
                    : row.isDuplicate
                      ? 'border-rose-400 bg-rose-50/70'
                      : 'border-gray-200 bg-gray-50/40')
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-bold">
                    <input
                      type="checkbox"
                      checked={row.selected}
                      onChange={e => updateEntry(row.id, { selected: e.target.checked })}
                    />
                    <span>পৃষ্ঠা #{row.pageNumber} · সারি {row.rowNumber}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {row.uncertain && (
                      <button
                        type="button"
                        onClick={() => updateEntry(row.id, { uncertain: false, uncertainReason: '' })}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-white font-semibold"
                      >
                        <AlertTriangle size={12} />
                        <span>অনিশ্চিত — নিশ্চিত করুন</span>
                      </button>
                    )}
                    {row.isDuplicate && (
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold">
                        ডুপ্লিকেট
                      </span>
                    )}
                  </div>
                </div>

                {row.rawText && (
                  <p className="text-[11px] text-gray-500 italic">মূল লেখা: "{row.rawText}"</p>
                )}
                {(row.uncertainReason || row.duplicateNote) && (
                  <p className="text-[11px] font-semibold text-rose-700">
                    {row.uncertainReason} {row.duplicateNote}
                  </p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <select
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={row.entryType}
                    onChange={e => updateEntry(row.id, { entryType: e.target.value as any })}
                  >
                    <option value="monthly_fee">মাসিক চাঁদা</option>
                    <option value="donation">অনুদান / আয়</option>
                    <option value="expense">খরচ / ব্যয়</option>
                  </select>

                  <input
                    type="number"
                    className="border rounded-lg px-2 py-1.5 bg-white font-bold"
                    value={row.amount}
                    onChange={e => updateEntry(row.id, { amount: Number(e.target.value) })}
                    placeholder="টাকা"
                  />

                  <input
                    type="date"
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={row.date}
                    onChange={e => updateEntry(row.id, { date: e.target.value })}
                  />

                  {row.entryType !== 'expense' && (
                    <select
                      className="border rounded-lg px-2 py-1.5 bg-white col-span-2 sm:col-span-1"
                      value={row.matchedMemberId}
                      onChange={e => updateEntry(row.id, { matchedMemberId: e.target.value })}
                    >
                      <option value="">সদস্য মিলান (ঐচ্ছিক)</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.full_name} ({m.member_code || '-'})
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={row.personOrTitle}
                    onChange={e => updateEntry(row.id, { personOrTitle: e.target.value })}
                    placeholder="দাতার নাম / খরচের বিবরণ"
                  />

                  <select
                    className="border rounded-lg px-2 py-1.5 bg-white"
                    value={row.category}
                    onChange={e => updateEntry(row.id, { category: e.target.value })}
                  >
                    {(row.entryType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  {row.entryType !== 'monthly_fee' ? (
                    <select
                      className="border rounded-lg px-2 py-1.5 bg-white"
                      value={row.fundId}
                      onChange={e => updateEntry(row.id, { fundId: e.target.value })}
                    >
                      {funds.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex gap-1">
                      <input
                        type="number"
                        className="w-1/2 border rounded-lg px-2 py-1.5 bg-white"
                        value={row.year}
                        onChange={e => updateEntry(row.id, { year: Number(e.target.value) })}
                        placeholder="সাল"
                      />
                      <input
                        type="number"
                        min={1}
                        max={12}
                        className="w-1/2 border rounded-lg px-2 py-1.5 bg-white"
                        value={row.month}
                        onChange={e => updateEntry(row.id, { month: Number(e.target.value) })}
                        placeholder="মাস"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={busySave || selectedEntries.length === 0}
            onClick={approveAndSave}
            className="w-full bg-[var(--prem-primary)] text-white font-bold rounded-xl py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busySave ? <Loader2 size={16} className="animate-spin" /> : <FileCheck2 size={18} />}
            <span>
              {busySave
                ? 'সংরক্ষণ হচ্ছে...'
                : `অনুমোদন ও সংরক্ষণ করুন (${selectedEntries.length}টি)`}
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
