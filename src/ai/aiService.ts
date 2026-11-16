import { can } from '../roles'
import type {
  ActionProposal,
  AiConversation,
  AiMessage,
  FoundationAiContext,
} from './types'

const LOCAL_CONV_KEY = 'manobseba-ai-convs-v1'
const LOCAL_MSG_KEY = 'manobseba-ai-msgs-v1'

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  return typeof url === 'string' && url.startsWith('http') && typeof key === 'string' && key.length > 0
}

async function getAccessToken(supabase: any): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession()
    return data?.session?.access_token || null
  } catch {
    return null
  }
}

export function cleanAiErrorMessage(
  raw: string,
  fallback = 'মানবসেবা AI সার্ভার থেকে উত্তর আনতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
): string {
  const txt = String(raw || '').trim()
  if (!txt) return fallback

  if (
    /RESOURCE_EXHAUSTED|quota exceeded|generate_content_free_tier_requests|"code"\s*:\s*429/i.test(txt)
  ) {
    const m1 = txt.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i)
    const m2 = txt.match(/Please retry in\s+(\d+)h/i)
    let waitNote = ''
    if (m2?.[1]) {
      waitNote = ` (প্রায় ${Number(m2[1]).toLocaleString('bn-BD')} ঘণ্টা পর)`
    } else if (m1?.[1]) {
      const sec = Number(m1[1])
      if (sec >= 3600) {
        waitNote = ` (প্রায় ${Math.ceil(sec / 3600).toLocaleString('bn-BD')} ঘণ্টা পর)`
      } else if (sec >= 60) {
        waitNote = ` (প্রায় ${Math.ceil(sec / 60).toLocaleString('bn-BD')} মিনিট পর)`
      }
    }
    return `আজকের ফ্রি AI কোটা সীমা পূর্ণ হয়েছে${waitNote}। উচ্চ কোটার জন্য Settings > Secrets প্যানেল থেকে বিলিং-যুক্ত API কী ব্যবহার করতে পারেন অথবা কিছুক্ষণ পর আবার চেষ্টা করুন।`
  }

  if (/API_KEY_INVALID|PERMISSION_DENIED|"code"\s*:\s*403/i.test(txt)) {
    return 'AI API কী সঠিক নয় বা অনুমতি নেই। অনুগ্রহ করে Settings > Secrets প্যানেল থেকে API কী যাচাই করুন।'
  }

  if (txt.includes('{"error"') || txt.includes('"details"') || txt.length > 320) {
    const jsonIdx = txt.indexOf('{')
    if (jsonIdx >= 0) {
      try {
        const parsed = JSON.parse(txt.slice(jsonIdx))
        const inner = String(parsed?.error?.message || '').split('\n')[0]?.trim()
        if (inner && inner.length < 140 && !/quota|billing/i.test(inner)) {
          return inner
        }
      } catch {}
      return fallback
    }
  }

  return txt
}

export async function checkAiHealth(): Promise<{
  ok: boolean
  geminiConfigured: boolean
  configuredKeyCount?: number
  availableKeyCount?: number
  model?: string
  fallbackModel?: string
}> {
  try {
    const res = await fetch('/api/ai/health')
    if (!res.ok) return { ok: false, geminiConfigured: false }
    return await res.json()
  } catch {
    return { ok: false, geminiConfigured: false }
  }
}

export async function sendAiChat(params: {
  supabase: any
  messages: { role: string; content: string }[]
  systemContext: FoundationAiContext
  member: any
  lang: string
  imageBase64?: string | null
  mimeType?: string
}) {
  const accessToken = await getAccessToken(params.supabase)
  const payload = {
    messages: params.messages,
    systemContext: params.systemContext,
    claimedMember: params.member
      ? {
          id: params.member.id,
          auth_user_id: params.member.auth_user_id,
          full_name: params.member.full_name,
          role: params.member.role,
          is_active: params.member.is_active,
        }
      : null,
    lang: params.lang,
    imageBase64: params.imageBase64 || null,
    mimeType: params.mimeType || 'image/jpeg',
    accessToken,
  }

  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (res.ok) {
    return await res.json()
  }

  const errData = await res.json().catch(() => ({}))
  throw new Error(cleanAiErrorMessage(errData?.error || '', `AI সার্ভার ত্রুটি (${res.status})`))
}

export async function analyzeHandwrittenLedger(params: {
  supabase: any
  imageBase64: string
  mimeType: string
  knownMembers: { id: string; full_name: string; member_code?: string }[]
  knownFunds: { id: string; name: string }[]
  pageNumber: number
  member: any
}) {
  const accessToken = await getAccessToken(params.supabase)
  const res = await fetch('/api/ai/vision-ledger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
      knownMembers: params.knownMembers,
      knownFunds: params.knownFunds,
      pageNumber: params.pageNumber,
      claimedMember: params.member,
      accessToken,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(cleanAiErrorMessage(err?.error || '', 'খাতার ছবি বিশ্লেষণ ব্যর্থ হয়েছে।'))
  }
  return await res.json()
}

export async function parseLegacyMembers(params: {
  supabase: any
  rawText?: string
  imageBase64?: string | null
  mimeType?: string
  member: any
}) {
  const accessToken = await getAccessToken(params.supabase)
  const res = await fetch('/api/ai/legacy-parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rawText: params.rawText || '',
      imageBase64: params.imageBase64 || null,
      mimeType: params.mimeType || 'image/jpeg',
      claimedMember: params.member,
      accessToken,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(cleanAiErrorMessage(err?.error || '', 'পুরোনো সদস্য তথ্য পার্স করা যায়নি।'))
  }
  return await res.json()
}

export async function logAudit(params: {
  supabase: any
  user: any
  member: any
  action: string
  entityTable: string
  entityId?: string | null
  beforeData?: any
  afterData?: any
  source?: string
}) {
  try {
    await params.supabase.from('audit_logs').insert({
      actor_auth_id: params.user?.id || null,
      actor_member_id: params.member?.id || null,
      actor_name: params.member?.full_name || params.user?.email || 'System',
      actor_role: params.member?.role || 'guest',
      action: params.action,
      entity_table: params.entityTable,
      entity_id: params.entityId ? String(params.entityId) : null,
      before_data: params.beforeData || null,
      after_data: params.afterData || null,
      source: params.source || 'ai',
    })
  } catch {
    // Non-blocking if audit_logs migration hasn't been applied yet
  }
}

export async function executeConfirmedAction(params: {
  supabase: any
  proposal: ActionProposal
  member: any
  user: any
  conversationId?: string
}): Promise<{ ok: boolean; message: string; recordId?: string }> {
  const { supabase, proposal, member, user, conversationId } = params
  if (!member || member.is_active === false) {
    return { ok: false, message: 'অনুমতি নেই: শুধুমাত্র সক্রিয় ও অনুমোদিত সদস্য/কর্মকর্তা এটি সংরক্ষণ করতে পারবেন।' }
  }

  const hasEditFinance = can(member, '*') || can(member, 'edit_finance')
  const hasPostNotices =
    can(member, '*') ||
    can(member, 'post_notices') ||
    ['president', 'general_secretary', 'publicity', 'admin'].includes(member.role)

  const today = new Date().toLocaleDateString('en-CA')

  // Record action request for traceability
  let reqId: string | null = null
  try {
    const { data: reqRow } = await supabase
      .from('ai_action_requests')
      .insert({
        conversation_id: conversationId || null,
        requested_by_auth_id: user?.id || member.auth_user_id || member.id,
        requested_by_member_id: member.id,
        action_type: proposal.actionType,
        target_table:
          proposal.actionType === 'record_donation'
            ? 'donations'
            : proposal.actionType === 'record_monthly_fee'
              ? 'monthly_fees'
              : proposal.actionType === 'record_expense'
                ? 'expenses'
                : proposal.actionType === 'draft_notice'
                  ? 'notices'
                  : proposal.actionType === 'draft_project'
                    ? 'projects'
                    : 'field_reports',
        payload: proposal,
        preview_summary: proposal.summary || proposal.title,
        status: 'confirmed',
        approved_by: member.id,
      })
      .select('id')
      .maybeSingle()
    reqId = reqRow?.id || null
  } catch {
    // Continue even if ai_action_requests table isn't migrated yet
  }

  try {
    const { data: fundsData } = await supabase.from('funds').select('id, name')
    const funds = fundsData || []
    const fallbackFundId =
      proposal.fundId ||
      funds.find((f: any) => proposal.fundName && f.name.includes(proposal.fundName))?.id ||
      funds.find((f: any) => f.name.includes('সাধারণ'))?.id ||
      funds[0]?.id ||
      null

    if (proposal.actionType === 'record_donation') {
      if (!hasEditFinance) return { ok: false, message: 'অনুদান এন্ট্রি করার অনুমতি আপনার নেই।' }
      const amount = Number(proposal.amount || 0)
      if (!(amount > 0)) return { ok: false, message: 'টাকার পরিমাণ সঠিক নয়।' }
      if (!fallbackFundId) return { ok: false, message: 'তহবিল খাত পাওয়া যায়নি। আগে অন্তত একটি খাত তৈরি করুন।' }

      const insertPayload: any = {
        receipt_no: 'AI-' + Date.now().toString().slice(-7),
        member_id: proposal.memberId || null,
        donor_name: proposal.memberId ? null : proposal.donorName || proposal.memberName || 'দাতা',
        amount,
        fund_id: fallbackFundId,
        method: proposal.method || 'হাতে হাতে',
        donated_on: proposal.date || today,
        category: proposal.category || 'সাধারণ অনুদান',
        notes: proposal.description || 'মানবসেবা AI এর মাধ্যমে সংরক্ষিত',
        recorded_by: member.id,
      }

      const { data: saved, error } = await supabase.from('donations').insert(insertPayload).select().maybeSingle()
      if (error) {
        // Retry without optional extended columns if SQL migration hasn't run yet
        const { data: savedBasic, error: err2 } = await supabase
          .from('donations')
          .insert({
            receipt_no: insertPayload.receipt_no,
            member_id: insertPayload.member_id,
            donor_name: insertPayload.donor_name,
            amount,
            fund_id: fallbackFundId,
            method: insertPayload.method,
            donated_on: insertPayload.donated_on,
          })
          .select()
          .maybeSingle()
        if (err2) throw new Error(err2.message)
        await markActionDone(supabase, reqId, 'executed')
        await logAudit({
          supabase,
          user,
          member,
          action: 'ai_record_donation',
          entityTable: 'donations',
          entityId: savedBasic?.id,
          afterData: savedBasic,
        })
        return { ok: true, message: `৳${amount} অনুদান সফলভাবে সংরক্ষণ করা হয়েছে।`, recordId: savedBasic?.id }
      }
      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_record_donation',
        entityTable: 'donations',
        entityId: saved?.id,
        afterData: saved,
      })
      return { ok: true, message: `৳${amount} অনুদান সফলভাবে সংরক্ষণ করা হয়েছে।`, recordId: saved?.id }
    }

    if (proposal.actionType === 'record_monthly_fee') {
      if (!hasEditFinance) return { ok: false, message: 'মাসিক চাঁদা এন্ট্রি করার অনুমতি আপনার নেই।' }
      const amount = Number(proposal.amount || 0)
      if (!(amount > 0)) return { ok: false, message: 'চাঁদার পরিমাণ সঠিক নয়।' }
      if (!proposal.memberId) return { ok: false, message: 'সদস্য নির্ধারিত নয়। অনুগ্রহ করে সদস্যের নাম বা কোড উল্লেখ করুন।' }

      const now = new Date()
      const yr = Number(proposal.year || now.getFullYear())
      const mo = Number(proposal.month || now.getMonth() + 1)

      // Save in monthly_fees AND monthly_member_contributions if available
      const { data: savedFee, error } = await supabase
        .from('monthly_fees')
        .insert({
          member_id: proposal.memberId,
          year: yr,
          month: mo,
          amount,
          status: 'paid',
          paid_on: proposal.date || today,
        })
        .select()
        .maybeSingle()

      if (error) throw new Error(error.message)

      try {
        await supabase.from('monthly_member_contributions').insert({
          member_id: proposal.memberId,
          contribution_year: yr,
          contribution_month: mo,
          expected_amount: amount,
          paid_amount: amount,
          payment_date: proposal.date || today,
          payment_method: proposal.method || 'হাতে হাতে',
          note: proposal.description || 'মানবসেবা AI দ্বারা সংরক্ষিত',
          recorded_by: member.id,
        })
      } catch {}

      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_record_monthly_fee',
        entityTable: 'monthly_fees',
        entityId: savedFee?.id,
        afterData: { ...savedFee, memberName: proposal.memberName },
      })
      return { ok: true, message: `${proposal.memberName || 'সদস্য'}-এর ৳${amount} মাসিক চাঁদা সংরক্ষিত হয়েছে।`, recordId: savedFee?.id }
    }

    if (proposal.actionType === 'record_expense') {
      if (!hasEditFinance) return { ok: false, message: 'খরচ এন্ট্রি করার অনুমতি আপনার নেই।' }
      const amount = Number(proposal.amount || 0)
      if (!(amount > 0)) return { ok: false, message: 'খরচের পরিমাণ সঠিক নয়।' }
      if (!fallbackFundId) return { ok: false, message: 'তহবিল খাত পাওয়া যায়নি।' }

      const { data: savedExp, error } = await supabase
        .from('expenses')
        .insert({
          voucher_no: 'AV-' + Date.now().toString().slice(-7),
          amount,
          fund_id: fallbackFundId,
          category: proposal.category || 'মানবসেবা কার্যক্রম',
          description: proposal.description || proposal.title || 'প্রকল্প/মানবসেবা ব্যয়',
          spent_on: proposal.date || today,
          approved_by: member.id,
        })
        .select()
        .maybeSingle()

      if (error) throw new Error(error.message)
      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_record_expense',
        entityTable: 'expenses',
        entityId: savedExp?.id,
        afterData: savedExp,
      })
      return { ok: true, message: `৳${amount} খরচের ভাউচার সফলভাবে সংরক্ষিত হয়েছে।`, recordId: savedExp?.id }
    }

    if (proposal.actionType === 'draft_notice') {
      if (!hasPostNotices) return { ok: false, message: 'নোটিশ প্রকাশের অনুমতি আপনার নেই।' }
      const { data: savedNotice, error } = await supabase
        .from('notices')
        .insert({
          kind: 'notice',
          title: proposal.noticeTitle || proposal.title || 'অফিসিয়াল নোটিশ',
          body: proposal.noticeBody || proposal.description || proposal.summary,
          is_urgent: Boolean(proposal.isUrgent),
        })
        .select()
        .maybeSingle()

      if (error) throw new Error(error.message)
      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_publish_notice',
        entityTable: 'notices',
        entityId: savedNotice?.id,
        afterData: savedNotice,
      })
      return { ok: true, message: 'অফিসিয়াল নোটিশ সফলভাবে প্রকাশ করা হয়েছে।', recordId: savedNotice?.id }
    }

    if (proposal.actionType === 'draft_project') {
      if (!hasEditFinance && !can(member, 'manage_members')) {
        return { ok: false, message: 'নতুন প্রকল্প তৈরির অনুমতি আপনার নেই।' }
      }
      const { data: savedProj, error } = await supabase
        .from('projects')
        .insert({
          title: proposal.projectTitle || proposal.title || 'নতুন মানবসেবা প্রকল্প',
          category: proposal.category || 'relief',
          area: proposal.projectArea || 'সারাদেশ',
          description: proposal.description || proposal.summary,
          goal: Number(proposal.projectGoal || proposal.amount || 50000),
          fund_id: fallbackFundId,
          status: 'active',
        })
        .select()
        .maybeSingle()

      if (error) throw new Error(error.message)
      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_create_project',
        entityTable: 'projects',
        entityId: savedProj?.id,
        afterData: savedProj,
      })
      return { ok: true, message: 'নতুন প্রকল্প সফলভাবে যুক্ত করা হয়েছে।', recordId: savedProj?.id }
    }

    if (proposal.actionType === 'draft_report') {
      const { data: savedRep, error } = await supabase
        .from('field_reports')
        .insert({
          title: proposal.title || 'কার্যক্রম রিপোর্ট',
          location: proposal.projectArea || 'মাঠ পর্যায়',
          activity_at: new Date().toISOString(),
          photo_urls: [],
          spent: Number(proposal.amount || 0),
          beneficiaries: Number(proposal.beneficiaries || 0),
          member_id: member.id,
          status: can(member, 'verify_reports') || can(member, '*') ? 'verified' : 'pending',
        })
        .select()
        .maybeSingle()

      if (error) throw new Error(error.message)
      await markActionDone(supabase, reqId, 'executed')
      await logAudit({
        supabase,
        user,
        member,
        action: 'ai_submit_field_report',
        entityTable: 'field_reports',
        entityId: savedRep?.id,
        afterData: savedRep,
      })
      return { ok: true, message: 'মাঠ পর্যায়ের রিপোর্ট সংরক্ষণ করা হয়েছে।', recordId: savedRep?.id }
    }

    return { ok: false, message: 'অজানা অ্যাকশন ধরন।' }
  } catch (err: any) {
    await markActionDone(supabase, reqId, 'failed', err?.message)
    return { ok: false, message: 'সংরক্ষণ ব্যর্থ হয়েছে: ' + (err?.message || 'অজানা ত্রুটি') }
  }
}

async function markActionDone(supabase: any, reqId: string | null, status: string, err?: string) {
  if (!reqId) return
  try {
    await supabase
      .from('ai_action_requests')
      .update({
        status,
        executed_at: status === 'executed' ? new Date().toISOString() : null,
        error_message: err || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', reqId)
  } catch {}
}

// ----------------------------------------------------------------------------
// CONVERSATION & MESSAGE PERSISTENCE (Supabase when signed in, localStorage fallback)
// ----------------------------------------------------------------------------
function readLocalConvs(): AiConversation[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_CONV_KEY) || '[]')
  } catch {
    return []
  }
}
function writeLocalConvs(list: AiConversation[]) {
  try {
    localStorage.setItem(LOCAL_CONV_KEY, JSON.stringify(list.slice(0, 40)))
  } catch {}
}
function readLocalMsgs(): Record<string, AiMessage[]> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_MSG_KEY) || '{}')
  } catch {
    return {}
  }
}
function writeLocalMsgs(map: Record<string, AiMessage[]>) {
  try {
    localStorage.setItem(LOCAL_MSG_KEY, JSON.stringify(map))
  } catch {}
}

function notifyAiHistoryUpdated(detail?: { deletedId?: string; clearedAll?: boolean }) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai-history-updated', { detail }))
  }
}

export async function loadConversations(supabase: any, user: any): Promise<AiConversation[]> {
  if (user && isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('ai_conversations')
        .select('*')
        .eq('auth_user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(50)
      if (!error && Array.isArray(data)) return data
    } catch {}
  }
  return readLocalConvs()
}

export async function createConversation(
  supabase: any,
  user: any,
  member: any,
  title: string,
  lang: string
): Promise<AiConversation> {
  const now = new Date().toISOString()
  if (user && isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('ai_conversations')
        .insert({
          auth_user_id: user.id,
          member_id: member?.id || null,
          title: title.slice(0, 80) || 'নতুন কথোপকথন',
          lang,
          context_scope: member?.role || 'member',
        })
        .select()
        .single()
      if (!error && data) {
        notifyAiHistoryUpdated()
        return data
      }
    } catch {}
  }
  const conv: AiConversation = {
    id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    auth_user_id: user?.id || 'guest',
    member_id: member?.id || null,
    title: title.slice(0, 80) || 'নতুন কথোপকথন',
    lang,
    created_at: now,
    updated_at: now,
  }
  writeLocalConvs([conv, ...readLocalConvs()])
  notifyAiHistoryUpdated()
  return conv
}

export async function loadMessages(supabase: any, user: any, conversationId: string): Promise<AiMessage[]> {
  if (user && isSupabaseConfigured() && !conversationId.startsWith('local-')) {
    try {
      const { data, error } = await supabase
        .from('ai_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
      if (!error && Array.isArray(data)) return data
    } catch {}
  }
  const all = readLocalMsgs()
  return all[conversationId] || []
}

export async function saveMessage(
  supabase: any,
  user: any,
  conversationId: string,
  msg: Omit<AiMessage, 'id' | 'created_at'>
): Promise<AiMessage> {
  const now = new Date().toISOString()
  if (user && isSupabaseConfigured() && !conversationId.startsWith('local-')) {
    try {
      const { data, error } = await supabase
        .from('ai_messages')
        .insert({
          conversation_id: conversationId,
          role: msg.role,
          content: msg.content,
          attachments: msg.attachments || [],
          action_preview: msg.action_preview || null,
        })
        .select()
        .single()
      await supabase
        .from('ai_conversations')
        .update({ updated_at: now })
        .eq('id', conversationId)
      if (!error && data) {
        notifyAiHistoryUpdated()
        return data
      }
    } catch {}
  }

  const saved: AiMessage = {
    ...msg,
    id: 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    conversation_id: conversationId,
    created_at: now,
  }
  const map = readLocalMsgs()
  map[conversationId] = [...(map[conversationId] || []), saved]
  writeLocalMsgs(map)
  const convs = readLocalConvs()
  const idx = convs.findIndex(c => c.id === conversationId)
  if (idx >= 0) {
    convs[idx].updated_at = now
    writeLocalConvs(convs)
  }
  notifyAiHistoryUpdated()
  return saved
}

export async function deleteConversation(
  supabase: any,
  user: any,
  conversationId: string
): Promise<{ ok: boolean; error?: string }> {
  let dbErr: string | undefined
  if (user && isSupabaseConfigured() && !conversationId.startsWith('local-')) {
    try {
      const { error: msgErr } = await supabase
        .from('ai_messages')
        .delete()
        .eq('conversation_id', conversationId)
      if (msgErr) dbErr = msgErr.message

      const { error: convErr } = await supabase
        .from('ai_conversations')
        .delete()
        .eq('id', conversationId)
        .eq('auth_user_id', user.id)
      if (convErr) dbErr = convErr.message
    } catch (err: any) {
      dbErr = err?.message || 'ডাটাবেস থেকে মুছে ফেলা যায়নি'
    }
  }

  writeLocalConvs(readLocalConvs().filter(c => c.id !== conversationId))
  const map = readLocalMsgs()
  delete map[conversationId]
  writeLocalMsgs(map)

  if (dbErr) return { ok: false, error: dbErr }
  notifyAiHistoryUpdated({ deletedId: conversationId })
  return { ok: true }
}

export async function deleteAllConversations(
  supabase: any,
  user: any
): Promise<{ ok: boolean; error?: string }> {
  let dbErr: string | undefined
  if (user && isSupabaseConfigured()) {
    try {
      const { data: userConvs } = await supabase
        .from('ai_conversations')
        .select('id')
        .eq('auth_user_id', user.id)
      const ids = (userConvs || []).map((c: any) => c.id).filter(Boolean)
      if (ids.length > 0) {
        const { error: msgErr } = await supabase
          .from('ai_messages')
          .delete()
          .in('conversation_id', ids)
        if (msgErr) dbErr = msgErr.message
      }
      const { error: convErr } = await supabase
        .from('ai_conversations')
        .delete()
        .eq('auth_user_id', user.id)
      if (convErr) dbErr = convErr.message
    } catch (err: any) {
      dbErr = err?.message || 'সব চ্যাট হিস্ট্রি মুছে ফেলা যায়নি'
    }
  }
  writeLocalConvs([])
  writeLocalMsgs({})
  if (dbErr) return { ok: false, error: dbErr }
  notifyAiHistoryUpdated({ clearedAll: true })
  return { ok: true }
}

export async function deleteSingleMessage(
  supabase: any,
  user: any,
  conversationId: string,
  messageId: string
): Promise<{ ok: boolean; error?: string }> {
  if (user && isSupabaseConfigured() && !conversationId.startsWith('local-') && !messageId.startsWith('m-')) {
    try {
      const { error } = await supabase.from('ai_messages').delete().eq('id', messageId)
      if (error) return { ok: false, error: error.message }
      notifyAiHistoryUpdated()
      return { ok: true }
    } catch (err: any) {
      return { ok: false, error: err?.message }
    }
  }
  const map = readLocalMsgs()
  if (Array.isArray(map[conversationId])) {
    map[conversationId] = map[conversationId].filter(m => m.id !== messageId)
    writeLocalMsgs(map)
  }
  notifyAiHistoryUpdated()
  return { ok: true }
}
