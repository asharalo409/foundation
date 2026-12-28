import { GoogleGenAI, Type } from '@google/genai'
import { createClient } from '@supabase/supabase-js'

export const GEMINI_MODEL = 'gemini-4-hydrogen'
export const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite'

const modelKeyCooldownUntil = new Map<string, number>()
const activeKeyIndexByModel = new Map<string, number>()

export function getConfiguredGeminiKeys(): string[] {
  const candidates: string[] = []
  const pushVal = (raw?: string) => {
    if (!raw) return
    for (const part of String(raw).split(/[\s,;]+/)) {
      const k = part.trim()
      if (k && !candidates.includes(k)) {
        candidates.push(k)
      }
    }
  }

  pushVal(process.env.GEMINI_API_KEY)
  for (let i = 1; i <= 10; i++) {
    pushVal(process.env[`GEMINI_API_KEY_${i}`])
  }
  pushVal(process.env.GEMINI_API_KEYS)
  return candidates
}

function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']
const toBnNum = (n: number) =>
  String(Math.round(n)).replace(/\d/g, d => BN_DIGITS[Number(d)] || d)
const fmtTaka = (n: number) => '৳' + Number(n || 0).toLocaleString('bn-BD')

function formatRetryDelayBn(delayStr?: string): string {
  if (!delayStr) return ''
  const secOnly = delayStr.match(/^(\d+(?:\.\d+)?)s$/i)
  let totalSec = 0
  if (secOnly) {
    totalSec = Math.round(Number(secOnly[1]))
  } else {
    const h = delayStr.match(/(\d+)h/i)?.[1]
    const m = delayStr.match(/(\d+)m/i)?.[1]
    const s = delayStr.match(/(\d+(?:\.\d+)?)s/i)?.[1]
    totalSec =
      (h ? Number(h) * 3600 : 0) +
      (m ? Number(m) * 60 : 0) +
      (s ? Math.round(Number(s)) : 0)
  }
  if (!(totalSec > 0)) return ''
  if (totalSec >= 3600) {
    const hrs = Math.ceil(totalSec / 3600)
    return `প্রায় ${toBnNum(hrs)} ঘণ্টা`
  }
  if (totalSec >= 60) {
    const mins = Math.ceil(totalSec / 60)
    return `প্রায় ${toBnNum(mins)} মিনিট`
  }
  return `প্রায় ${toBnNum(totalSec)} সেকেন্ড`
}

function extractRetryDelay(parsed: any, rawMsg: string): string {
  const details = parsed?.error?.details || parsed?.details
  if (Array.isArray(details)) {
    for (const d of details) {
      if (d?.retryDelay) return String(d.retryDelay)
    }
  }
  const m1 = rawMsg.match(/retryDelay["']?\s*[:=]\s*["']?([0-9.hms]+)/i)
  if (m1?.[1]) return m1[1]
  const m2 = rawMsg.match(/Please retry in\s+([0-9.hms]+)/i)
  if (m2?.[1]) return m2[1]
  return ''
}

export function formatGeminiApiError(err: any, defaultMsg?: string): {
  status: number
  code: string
  isQuota: boolean
  retryText: string
  message: string
} {
  const raw = String(err?.message || err || '')
  let parsed: any = null
  const jsonStart = raw.indexOf('{')
  if (jsonStart >= 0) {
    try {
      parsed = JSON.parse(raw.slice(jsonStart))
    } catch {}
  }

  const codeNum = Number(parsed?.error?.code || err?.status || 500) || 500
  const statusStr = String(parsed?.error?.status || err?.code || '').toUpperCase()
  const isQuota =
    codeNum === 429 ||
    statusStr === 'RESOURCE_EXHAUSTED' ||
    /RESOURCE_EXHAUSTED|quota exceeded|rate.?limit/i.test(raw)

  const retryText = formatRetryDelayBn(extractRetryDelay(parsed, raw))

  if (isQuota) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      isQuota: true,
      retryText,
      message: `আজকের ফ্রি AI ব্যবহারের দৈনিক কোটা পূর্ণ হয়েছে${retryText ? ` (পুনরায় চালু: ${retryText} পর)` : ''}। উচ্চ কোটার জন্য Settings > Secrets প্যানেল থেকে বিলিং-যুক্ত API কী ব্যবহার করতে পারেন অথবা কিছুক্ষণ পর আবার চেষ্টা করুন।`,
    }
  }

  if (
    codeNum === 403 ||
    statusStr === 'PERMISSION_DENIED' ||
    /API_KEY_INVALID|api key not valid|permission.?denied/i.test(raw)
  ) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      isQuota: false,
      retryText: '',
      message: 'AI API কী সঠিক নয় বা অনুমতি নেই। অনুগ্রহ করে Settings > Secrets প্যানেল থেকে API কী যাচাই করুন।',
    }
  }

  if (codeNum === 404 || statusStr === 'NOT_FOUND') {
    return {
      status: 404,
      code: 'NOT_FOUND',
      isQuota: false,
      retryText: '',
      message: 'নির্বাচিত AI মডেলটি এই মুহূর্তে পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    }
  }

  if (codeNum === 503 || statusStr === 'UNAVAILABLE') {
    return {
      status: 503,
      code: 'UNAVAILABLE',
      isQuota: false,
      retryText: '',
      message: 'AI সার্ভার বর্তমানে ব্যস্ত রয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    }
  }

  // কাঁচা আপস্ট্রিম error বার্তা ক্লায়েন্টে পাঠানো হয় না — ভেতরের
  // বিবরণ (কী/মডেল/পথ) ফাঁস হতে পারে। শুধু নির্দিষ্ট বাংলা বার্তা।
  return {
    status: codeNum >= 400 && codeNum < 600 ? codeNum : 500,
    code: statusStr || 'AI_ERROR',
    isQuota: false,
    retryText: '',
    message: defaultMsg || 'মানবসেবা AI সার্ভার থেকে উত্তর আনতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  }
}

function extractRetryDelaySeconds(err: any): number {
  const raw = String(err?.message || err || '')
  const m1 = raw.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i)
  if (m1?.[1]) return Math.max(60, Math.round(Number(m1[1])))
  const hMatch = raw.match(/(\d+)h(\d+)m/i)
  if (hMatch) return Number(hMatch[1]) * 3600 + Number(hMatch[2]) * 60
  return 0
}

async function generateContentWithFallback(
  request: { contents: any; config?: any }
): Promise<{ response: any; usedModel: string; usedKeySlot: number }> {
  const keys = getConfiguredGeminiKeys()
  if (keys.length === 0) {
    throw new Error('GEMINI_API_KEY কনফিগার করা নেই।')
  }

  const models = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL]
  let lastErr: any = null

  for (const model of models) {
    const startIdx = (activeKeyIndexByModel.get(model) ?? 0) % keys.length
    const orderedSlots = Array.from({ length: keys.length }, (_, offset) => (startIdx + offset) % keys.length)
    const now = Date.now()

    const freshSlots = orderedSlots.filter(slot => (modelKeyCooldownUntil.get(`${keys[slot]}::${model}`) ?? 0) <= now)
    // If all keys for this model are currently in cooldown, probe only the soonest-to-recover slot in case daily reset already occurred
    const slotsToTry = freshSlots.length > 0
      ? freshSlots
      : [
          orderedSlots.reduce((best, slot) => {
            const bestUntil = modelKeyCooldownUntil.get(`${keys[best]}::${model}`) ?? 0
            const slotUntil = modelKeyCooldownUntil.get(`${keys[slot]}::${model}`) ?? 0
            return slotUntil < bestUntil ? slot : best
          }, orderedSlots[0]),
        ]

    for (const slot of slotsToTry) {
      const apiKey = keys[slot]
      try {
        const ai = createGeminiClientForKey(apiKey)
        const response = await ai.models.generateContent({
          model,
          contents: request.contents,
          config: request.config,
        })
        activeKeyIndexByModel.set(model, slot)
        modelKeyCooldownUntil.delete(`${apiKey}::${model}`)
        return { response, usedModel: model, usedKeySlot: slot + 1 }
      } catch (err: any) {
        lastErr = err
        const info = formatGeminiApiError(err)
        const isRotatableError =
          info.isQuota ||
          info.status === 429 ||
          info.status === 403 ||
          info.status === 503 ||
          info.status === 404

        if (isRotatableError) {
          if (info.isQuota || info.status === 429 || info.status === 403) {
            const retrySec = extractRetryDelaySeconds(err)
            const cooldownMs =
              info.status === 403
                ? 30 * 60_000
                : Math.min(Math.max((retrySec || 900) * 1000, 5 * 60_000), 12 * 3600_000)
            modelKeyCooldownUntil.set(`${apiKey}::${model}`, Date.now() + cooldownMs)
            activeKeyIndexByModel.set(model, (slot + 1) % keys.length)
          }
          console.warn(
            `Gemini key #${slot + 1} failed on ${model} (${info.code}); rotating to next key/model`
          )
          continue
        }
        throw err
      }
    }
  }

  throw lastErr
}

interface VerifiedActor {
  verified: boolean
  authUserId: string | null
  memberId: string | null
  fullName: string | null
  role: string
  perms: string[]
  isActive: boolean
}

const DEFAULT_ROLE_PERMS: Record<string, string[]> = {
  admin: ['*'],
  president: ['view_all_finance', 'post_notices', 'verify_reports'],
  general_secretary: ['view_all_finance', 'post_notices', 'verify_reports', 'manage_members'],
  cashier: ['edit_finance', 'view_all_finance'],
  health: ['manage_blood'],
  publicity: ['post_notices'],
  member: [],
  public: [],
}

async function resolveVerifiedActor(accessToken?: string | null): Promise<VerifiedActor> {
  // .trim(): Vercel-এ পেস্ট করা মানে শেষে অদৃশ্য newline থাকলে
  // Supabase কল ভেঙে যায় (অডিট D-4) — তাই সবসময় ছেঁটে নেওয়া হয়।
  const sbUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()
  const sbKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim()
  accessToken = accessToken ? String(accessToken).trim() : accessToken

  if (sbUrl && sbKey && accessToken) {
    try {
      const sb = createClient(sbUrl, sbKey, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
      })
      const { data: userData } = await sb.auth.getUser(accessToken)
      if (userData?.user) {
        const { data: m } = await sb
          .from('members')
          .select('id, full_name, role, is_active')
          .eq('auth_user_id', userData.user.id)
          .maybeSingle()

        if (m) {
          const isActive = m.is_active !== false
          let perms: string[] = DEFAULT_ROLE_PERMS[m.role] || []
          const { data: roleRow } = await sb
            .from('roles')
            .select('perms')
            .eq('key', m.role)
            .maybeSingle()
          if (roleRow?.perms && Array.isArray(roleRow.perms)) {
            perms = roleRow.perms
          }
          return {
            verified: true,
            authUserId: userData.user.id,
            memberId: m.id,
            fullName: m.full_name,
            role: isActive ? m.role : 'disabled',
            perms: isActive ? perms : [],
            isActive,
          }
        }
        return {
          verified: true,
          authUserId: userData.user.id,
          memberId: null,
          fullName: userData.user.email || null,
          role: 'guest_user',
          perms: [],
          isActive: true,
        }
      }
    } catch (e) {
      console.warn('Supabase token check skipped/failed:', (e as any)?.message)
    }
  }


  return {
    verified: false,
    authUserId: null,
    memberId: null,
    fullName: null,
    role: 'public',
    perms: [],
    isActive: true,
  }
}

function actorCapabilities(actor: VerifiedActor) {
  const has = (p: string) => actor.perms.includes('*') || actor.perms.includes(p)
  const canEditFinance = actor.isActive && has('edit_finance')
  const canViewAllFinance =
    actor.isActive &&
    (has('*') || has('edit_finance') || ['president', 'general_secretary', 'cashier', 'admin'].includes(actor.role))
  const canPostNotices =
    actor.isActive &&
    (has('*') || has('post_notices') || ['president', 'general_secretary', 'publicity', 'admin'].includes(actor.role))
  const canManageMembers =
    actor.isActive && (has('*') || has('manage_members') || ['president', 'general_secretary', 'admin'].includes(actor.role))
  const canDraftReports =
    actor.isActive && actor.role !== 'public' && actor.role !== 'guest_user' && actor.role !== 'disabled'

  return {
    canEditFinance,
    canViewAllFinance,
    canPostNotices,
    canManageMembers,
    canDraftReports,
  }
}

function stripJsonFence(s: string): string {
  const t = (s || '').trim()
  if (t.startsWith('```')) {
    return t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  }
  return t
}

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
]

function buildDatabaseContextFallbackReply(
  lastQuery: string,
  ctx: any,
  actor: VerifiedActor,
  caps: ReturnType<typeof actorCapabilities>,
  retryText: string
): { reply: string; suggestedFollowUps: string[]; hasActionProposal: false } {
  const q = String(lastQuery || '').toLowerCase()
  const org = ctx?.orgName || 'মানবসেবা ফাউন্ডেশন'
  const fs = ctx?.financeSummary || {}
  const mp = ctx?.memberProfile || null
  const projects: any[] = Array.isArray(ctx?.projects) ? ctx.projects : []
  const notices: any[] = Array.isArray(ctx?.recentNotices) ? ctx.recentNotices : []
  const dirMembers: any[] = Array.isArray(ctx?.authorizedDirectory?.members) ? ctx.authorizedDirectory.members : []
  const dueMembers: any[] = Array.isArray(ctx?.authorizedDirectory?.topDueMembers)
    ? ctx.authorizedDirectory.topDueMembers
    : []
  const quotaNote = `- **নোট:** এই মুহূর্তে দৈনিক AI কোটা পূর্ণ থাকায় সরাসরি লাইভ ডাটাবেজ থেকে উত্তর দেওয়া হলো${retryText ? ` (AI কোটা রিসেট: ${retryText} পর)` : ''}।`

  if (/বকেয়া|কার.*চাঁদা|বাকি আছে|due/i.test(q) && /কার|কে কে|সদস্য|তালিকা|list|all/i.test(q)) {
    if (!caps.canViewAllFinance) {
      const ownDue = mp
        ? `- **আপনার বকেয়া (চলতি বছর):** ${fmtTaka(mp.estimatedDueAmountThisYear || 0)}`
        : '- **ব্যক্তিগত তথ্য:** লগইন করলে আপনার নিজের বকেয়া দেখতে পারবেন।'
      return {
        reply: [
          'অন্যান্য সদস্যদের বকেয়া তালিকা দেখার অনুমতি আপনার বর্তমান ভূমিকায় নেই।',
          ownDue,
          quotaNote,
        ].join('\n'),
        suggestedFollowUps: ['আমার হিসাব দেখাও', 'তহবিলের মোট অবস্থা', 'চলমান প্রকল্পসমূহ'],
        hasActionProposal: false,
      }
    }
    const top5 = dueMembers.slice(0, 5)
    if (top5.length === 0) {
      return {
        reply: [
          'চলতি বছরে কোনো সক্রিয় সদস্যের বকেয়া নেই।',
          quotaNote,
        ].join('\n'),
        suggestedFollowUps: ['এই মাসের আয় ও ব্যয়', 'মোট তহবিল স্থিতি'],
        hasActionProposal: false,
      }
    }
    return {
      reply: [
        `চলতি বছরে বকেয়া থাকা শীর্ষ ${toBnNum(top5.length)} জন সদস্যের তালিকা:`,
        ...top5.map(
          m => `- **${m.full_name}${m.member_code ? ` (${m.member_code})` : ''}:** ${fmtTaka(m.due_amount)} (${toBnNum(m.due_months || 0)} মাস বাকি)`
        ),
        quotaNote,
      ].join('\n'),
      suggestedFollowUps: ['এই মাসের আয় ও ব্যয়', 'মোট তহবিল স্থিতি'],
      hasActionProposal: false,
    }
  }

  if (/আমার|নিজের|নিজস্ব|my /i.test(q)) {
    if (!mp) {
      return {
        reply: [
          'আপনার ব্যক্তিগত হিসাব ও চাঁদার তথ্য দেখতে অনুগ্রহ করে সদস্য অ্যাকাউন্টে লগইন করুন।',
          `- **মোট তহবিল স্থিতি:** ${fmtTaka(fs.netBalance || 0)}`,
          quotaNote,
        ].join('\n'),
        suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'চলমান প্রকল্পসমূহ', 'সর্বশেষ নোটিশ'],
        hasActionProposal: false,
      }
    }
    const paidList = Array.isArray(mp.paidMonthsThisYear)
      ? mp.paidMonthsThisYear.map((m: number) => BN_MONTHS[m - 1] || String(m)).join(', ')
      : ''
    return {
      reply: [
        `${mp.fullName}-এর চলতি বছরের ব্যক্তিগত হিসাব:`,
        `- **সদস্য কোড ও পদবি:** ${mp.memberCode || 'প্রযোজ্য নয়'} · ${mp.role || 'সদস্য'}`,
        `- **মোট ব্যক্তিগত অনুদান:** ${fmtTaka(mp.totalDonations || 0)}`,
        `- **পরিশোধিত মাস:** ${paidList || 'এখনও পরিশোধ নেই'}`,
        `- **আনুমানিক বকেয়া:** ${fmtTaka(mp.estimatedDueAmountThisYear || 0)}`,
        quotaNote,
      ].join('\n'),
      suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'চলমান প্রকল্পসমূহ'],
      hasActionProposal: false,
    }
  }

  if (/প্রকল্প|প্রজেক্ট|project|কাজ|কার্যক্রম/i.test(q)) {
    const active = projects.filter(p => p.status !== 'completed').slice(0, 5)
    if (active.length === 0) {
      return {
        reply: [`বর্তমানে ${org}-এর নথিভুক্ত কোনো সক্রিয় প্রকল্প নেই।`, quotaNote].join('\n'),
        suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'সর্বশেষ নোটিশ'],
        hasActionProposal: false,
      }
    }
    return {
      reply: [
        `${org}-এর বর্তমানে ${toBnNum(active.length)}টি সক্রিয় প্রকল্প চলমান রয়েছে:`,
        ...active.map(
          p => `- **${p.title}:** ${p.area || 'সারাদেশ'}${p.goal ? ` (লক্ষ্য: ${fmtTaka(p.goal)})` : ''}`
        ),
        quotaNote,
      ].join('\n'),
      suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'সর্বশেষ নোটিশ'],
      hasActionProposal: false,
    }
  }

  if (/নোটিশ|বিজ্ঞপ্তি|ঘোষণা|notice|সভা/i.test(q)) {
    const topN = notices.slice(0, 4)
    if (topN.length === 0) {
      return {
        reply: ['বর্তমানে নতুন কোনো নোটিশ প্রকাশিত হয়নি।', quotaNote].join('\n'),
        suggestedFollowUps: ['চলমান প্রকল্পসমূহ', 'তহবিলের মোট অবস্থা'],
        hasActionProposal: false,
      }
    }
    return {
      reply: [
        `${org}-এর সাম্প্রতিক নোটিশসমূহ:`,
        ...topN.map(n => `- **${n.is_urgent ? '[জরুরি] ' : ''}${n.title}**`),
        quotaNote,
      ].join('\n'),
      suggestedFollowUps: ['চলমান প্রকল্পসমূহ', 'তহবিলের মোট অবস্থা'],
      hasActionProposal: false,
    }
  }

  if (/ব্যাংক|বিকাশ|নগদ|হটলাইন|যোগাযোগ|কিভাবে অনুদান|donate|contact/i.test(q)) {
    return {
      reply: [
        `${org}-এ অনুদান ও যোগাযোগের তথ্য:`,
        `- **হটলাইন:** ${ctx?.hotline || 'তথ্য যুক্ত নেই'}`,
        `- **ব্যাংক/পেমেন্ট বিবরণ:** ${ctx?.bankDetails || 'অ্যাপের অনুদান পেজ দেখুন'}`,
        `- **স্লোগান:** ${ctx?.slogan || 'মানবতার সেবায় নিবেদিত'}`,
        quotaNote,
      ].join('\n'),
      suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'চলমান প্রকল্পসমূহ'],
      hasActionProposal: false,
    }
  }

  if (/আয়|আয়|ব্যয়|ব্যয়|তহবিল|ফান্ড|হিসাব|অনুদান|খরচ|স্থিতি|মোট|চাঁদা|সদস্য/i.test(q)) {
    const lines = [
      `${org}-এর বর্তমান আর্থিক ও সাংগঠনিক সারসংক্ষেপ:`,
      `- **মোট আয় ও অনুদান:** ${fmtTaka(fs.totalIncome || 0)}`,
      `- **মোট ব্যয়:** ${fmtTaka(fs.totalExpense || 0)}`,
      `- **বর্তমান নিট স্থিতি:** ${fmtTaka(fs.netBalance || 0)}`,
      `- **চলতি মাসের আয় / ব্যয়:** ${fmtTaka(fs.thisMonthIncome || 0)} / ${fmtTaka(fs.thisMonthExpense || 0)}`,
    ]
    if (caps.canViewAllFinance && dirMembers.length > 0) {
      lines.push(`- **সক্রিয় সদস্য:** ${toBnNum(dirMembers.length)} জন`)
    }
    lines.push(quotaNote)
    return {
      reply: lines.join('\n'),
      suggestedFollowUps: ['চলমান প্রকল্পসমূহ', 'সর্বশেষ নোটিশ', 'আমার হিসাব দেখাও'],
      hasActionProposal: false,
    }
  }

  const greetingName = actor.fullName ? `, ${actor.fullName}` : ''
  return {
    reply: [
      `আসসালামু আলাইকুম${greetingName}! ${org}-এর লাইভ তথ্য নিচে তুলে ধরা হলো:`,
      `- **মোট তহবিল স্থিতি:** ${fmtTaka(fs.netBalance || 0)} (আয় ${fmtTaka(fs.totalIncome || 0)}, ব্যয় ${fmtTaka(fs.totalExpense || 0)})`,
      `- **চলমান প্রকল্প:** ${toBnNum(projects.filter(p => p.status !== 'completed').length)}টি`,
      notices[0] ? `- **সর্বশেষ নোটিশ:** ${notices[0].title}` : `- **হটলাইন:** ${ctx?.hotline || 'প্রযোজ্য নয়'}`,
      quotaNote,
    ].join('\n'),
    suggestedFollowUps: ['তহবিলের মোট অবস্থা', 'চলমান প্রকল্পসমূহ', 'সর্বশেষ নোটিশ'],
    hasActionProposal: false,
  }
}


// ── AI রেট লিমিট (ইন-মেমরি, প্রতি IP প্রতি মিনিটে ১২টি) ──
const aiHitMap = new Map<string, { count: number; resetAt: number }>()
function aiRateLimited(req: any): boolean {
  try {
    const now = Date.now()
    const ip = String(req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || 'unknown').split(',')[0].trim()
    const rec = aiHitMap.get(ip)
    if (!rec || now > rec.resetAt) {
      aiHitMap.set(ip, { count: 1, resetAt: now + 60_000 })
      return false
    }
    rec.count += 1
    return rec.count > 12
  } catch {
    return false
  }
}
const RATE_LIMIT_MSG = 'অনেক বেশি অনুরোধ — এক মিনিট পর আবার চেষ্টা করুন।'

// বডি সাইজ সীমা (Vercel-এ Express-এর limit নেই, তাই হ্যান্ডলারেই যাচাই;
// লোকালে server.ts-এর express.json limit আগেই আটকায়)।
function bodyTooLarge(req: any, maxBytes: number): boolean {
  const len = Number(req?.headers?.['content-length'] || 0)
  return len > maxBytes
}
const MB = 1024 * 1024

// ভাঙা JSON হলে throw না করে null — হ্যান্ডলার 400 ফেরত দেয়।
function parseBody(req: any): any | null {
  try {
    return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  } catch {
    return null
  }
}

export async function handleHealth(_req: any, res: any) {
  const keys = getConfiguredGeminiKeys()
  const now = Date.now()
  const availableKeyCount = keys.filter(
    k => (modelKeyCooldownUntil.get(`${k}::${GEMINI_MODEL}`) ?? 0) <= now
  ).length
  res.status(200).json({
    ok: true,
    geminiConfigured: keys.length > 0,
  })
}

export async function handleHealthSummary(req: any, res: any) {
  if (aiRateLimited(req)) { res.status(429).json({ error: RATE_LIMIT_MSG }); return }
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  if (bodyTooLarge(req, 256 * 1024)) { res.status(413).json({ error: 'অনুরোধটি অনেক বড়।' }); return }
  const body = parseBody(req)
  if (!body) { res.status(400).json({ error: 'ভুল অনুরোধ।' }); return }
  const {
    orgName = 'মানবসেবা ফাউন্ডেশন',
    totalMembers = 0,
    activeMembers = 0,
    activeProjects = 0,
    totalDonations = 0,
    familiesHelped = 0,
    targetGoal = 0,
    collectedAmount = 0,
  } = body

  const pct = targetGoal > 0 ? Math.min(100, Math.round((collectedAmount / targetGoal) * 100)) : 0
  const fallbackSummary = `${orgName} বর্তমানে ${Number(activeMembers || totalMembers).toLocaleString('bn-BD')} জন সক্রিয় সদস্য এবং ${Number(activeProjects).toLocaleString('bn-BD')}টি চলমান প্রকল্প নিয়ে মানবসেবায় সচল রয়েছে${targetGoal > 0 ? ` (লক্ষ্যমাত্রার ${pct.toLocaleString('bn-BD')}% অর্জিত)` : ''}।`

  try {
    if (getConfiguredGeminiKeys().length === 0) {
      res.status(200).json({ summary: fallbackSummary, source: 'computed' })
      return
    }

    const prompt = `
Generate ONE short, insightful 1–2 sentence Bengali summary (max 38 words) evaluating the current health status of "${orgName}" based strictly on these real figures:
- Total Members: ${totalMembers} (Active: ${activeMembers})
- Active Projects: ${activeProjects}
- Total Donations Collected: ৳${totalDonations}
- Families Helped: ${familiesHelped}
- Goal Progress: ৳${collectedAmount} / ৳${targetGoal}

Tone: warm, inspiring, realistic, objective Bengali (using ৳ and Bengali numerals where natural). Do NOT use bullet points or markdown headers; return only the concise Bengali statement.
`.trim()

    const { response } = await generateContentWithFallback({ contents: prompt })

    const summary = (response.text || '').trim().replace(/^["']|["']$/g, '')
    res.status(200).json({
      summary: summary || fallbackSummary,
      source: summary ? 'gemini' : 'computed',
    })
  } catch (err: any) {
    console.warn('/api/ai/health-summary fallback triggered:', formatGeminiApiError(err).code)
    res.status(200).json({
      summary: fallbackSummary,
      source: 'fallback',
    })
  }
}

export async function handleChat(req: any, res: any) {
  if (aiRateLimited(req)) { res.status(429).json({ error: RATE_LIMIT_MSG }); return }
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  let body: any = {}
  let actor: VerifiedActor = {
    verified: false,
    authUserId: null,
    memberId: null,
    fullName: null,
    role: 'public',
    perms: [],
    isActive: true,
  }
  let caps = actorCapabilities(actor)

  try {
    if (bodyTooLarge(req, 4 * MB)) { res.status(413).json({ error: 'অনুরোধটি অনেক বড়।' }); return }
    body = parseBody(req)
    if (!body) { res.status(400).json({ error: 'ভুল অনুরোধ।' }); return }
    const {
      messages = [],
      systemContext = {},
      lang = 'bn',
      imageBase64 = null,
      mimeType = 'image/jpeg',
      accessToken = null,
    } = body

    actor = await resolveVerifiedActor(accessToken)
    if (!actor.isActive) {
      res.status(403).json({
        error: 'আপনার সদস্যপদ বর্তমানে নিষ্ক্রিয় করা হয়েছে। অনুগ্রহ করে ফাউন্ডেশন অ্যাডমিনের সাথে যোগাযোগ করুন।',
      })
      return
    }

    caps = actorCapabilities(actor)

    if (getConfiguredGeminiKeys().length === 0) {
      res.status(503).json({
        error: 'GEMINI_API_KEY বা GEMINI_API_KEY_1..5 কনফিগার করা নেই। Vercel বা সার্ভারের Environment Variables-এ যোগ করুন।',
      })
      return
    }

    const systemInstruction = `
You are "মানবসেবা AI (Manobseba AI)", the official smart assistant for "${systemContext?.orgName || 'মানবসেবা ফাউন্ডেশন'}".

CRITICAL ACCURACY & LANGUAGE RULES:
1. Reply in a warm, respectful, and professional Bangladeshi Bengali tone ("আপনি", "আমাদের", "৳" and Bengali numerals). If the user explicitly writes in English, reply in clear, concise English.
2. Rely STRICTLY on the REAL FOUNDATION CONTEXT JSON below. NEVER invent, guess, or extrapolate numbers, donations, expenses, member balances, or dates. If information is missing or restricted for the user's role, state that gently in one short sentence.

CONCISE, STRUCTURED & BULLETED SUMMARY RULES (STRICTLY ENFORCE):
- Keep standard replies brief (around **35–75 words**) and avoid verbose introductions, unnecessary apologies, or repeating the user's question.
- Do NOT write long prose explanations unless the user explicitly asks for full details or a detailed report (e.g., "বিস্তারিত বলো", "পুরো রিপোর্ট দাও").
- **Summarize long or multi-item data (records, member dues, donations, projects, notices) into concise bulleted lists:**
  1. Start with **1 warm direct summary sentence**.
  2. Follow with **2–5 crisp bullet points** on SEPARATE lines using "- **লেবেল:** সংক্ষিপ্ত তথ্য" (use "\\n" between bullets; never pack numbered items into one paragraph).
  3. Optionally add 1 short closing question or next step if helpful.
- Reference only the exact facts/categories needed to answer the query—never dump full category lists unless asked.
- Keep "suggestedFollowUps" to **2–3 crisp follow-up questions** (max 5 words each).

SUPPORTED CATEGORIES (use only when categorizing transactions or specifically asked):
- Income: মাসিক অনুদান, সাধারণ অনুদান, সদস্যদের মাসিক চাঁদা, বিশেষ অনুদান, প্রকল্পভিত্তিক অনুদান, ব্যক্তিগত অনুদান, অন্যান্য আয়
- Expense: মানবসেবা কার্যক্রম, চিকিৎসা ও স্বাস্থ্যসেবা, শিক্ষা ও প্রশিক্ষণ, ত্রাণ ও সহযোগিতা, যাতায়াত, আপ্যায়ন, অফিস পরিচালনা, প্রকল্পের ব্যয়, অন্যান্য ব্যয়

CURRENT USER PERMISSIONS (ENFORCED SERVER-SIDE):
- Role: ${actor.role}
- Member Name: ${actor.fullName || 'Guest/Public'}
- Can Edit Finance (record donations, monthly fees, expenses): ${caps.canEditFinance}
- Can View Full Foundation Finance & Member Dues: ${caps.canViewAllFinance}
- Can Post Notices: ${caps.canPostNotices}
- Can Manage Members: ${caps.canManageMembers}
- Can Draft Field/Activity Reports: ${caps.canDraftReports}

NATURAL LANGUAGE ACTION RULES:
- If the user asks you to perform a database write/creation action:
  1. record_donation -> ONLY allowed if canEditFinance is true.
  2. record_monthly_fee -> ONLY allowed if canEditFinance is true.
  3. record_expense -> ONLY allowed if canEditFinance is true.
  4. draft_notice -> ONLY allowed if canPostNotices is true.
  5. draft_project -> ONLY allowed if canEditFinance OR canManageMembers is true.
  6. draft_report -> ONLY allowed if canDraftReports is true.
- If the user lacks permission, set hasActionProposal=false and state politely in 1–2 sentences that their current role (${actor.role}) does not have permission.
- If they DO have permission and parameters are clear, set hasActionProposal=true and populate "actionProposal" accurately so the Confirm/Cancel card appears. Never claim data is saved before confirmation.
- If parameters are ambiguous, set hasActionProposal=false and ask 1–2 brief clarifying questions.

REAL FOUNDATION CONTEXT (SCOPED TO USER ROLE):
${JSON.stringify(systemContext, null, 2)}
`.trim()

    const conversationTranscript = (Array.isArray(messages) ? messages : [])
      .slice(-14)
      .map((m: any) => `${m.role === 'user' ? 'User' : 'Manobseba AI'}: ${m.content}`)
      .join('\n')

    const parts: any[] = []
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
        },
      })
    }
    parts.push({
      text: `Preferred UI Language: ${lang === 'en' ? 'English' : 'Bengali'}\n\nConversation:\n${conversationTranscript || 'User: আসসালামু আলাইকুম'}`,
    })

    const { response, usedModel, usedKeySlot } = await generateContentWithFallback({
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            hasActionProposal: { type: Type.BOOLEAN },
            actionProposal: {
              type: Type.OBJECT,
              properties: {
                actionType: { type: Type.STRING },
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                memberId: { type: Type.STRING },
                memberName: { type: Type.STRING },
                donorName: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                fundId: { type: Type.STRING },
                fundName: { type: Type.STRING },
                category: { type: Type.STRING },
                method: { type: Type.STRING },
                date: { type: Type.STRING },
                year: { type: Type.INTEGER },
                month: { type: Type.INTEGER },
                description: { type: Type.STRING },
                noticeTitle: { type: Type.STRING },
                noticeBody: { type: Type.STRING },
                isUrgent: { type: Type.BOOLEAN },
                projectTitle: { type: Type.STRING },
                projectArea: { type: Type.STRING },
                projectGoal: { type: Type.NUMBER },
                beneficiaries: { type: Type.INTEGER },
              },
            },
          },
          required: ['reply', 'hasActionProposal'],
        },
      },
    })

    const raw = stripJsonFence(response.text || '{}')
    let parsed: any
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = { reply: response.text || 'উত্তর প্রস্তুত করা যায়নি।', hasActionProposal: false }
    }

    if (parsed.hasActionProposal && parsed.actionProposal) {
      const at = parsed.actionProposal.actionType
      const allowed =
        (at === 'record_donation' && caps.canEditFinance) ||
        (at === 'record_monthly_fee' && caps.canEditFinance) ||
        (at === 'record_expense' && caps.canEditFinance) ||
        (at === 'draft_notice' && caps.canPostNotices) ||
        (at === 'draft_project' && (caps.canEditFinance || caps.canManageMembers)) ||
        (at === 'draft_report' && caps.canDraftReports)
      if (!allowed) {
        parsed.hasActionProposal = false
        delete parsed.actionProposal
      }
    }

    res.status(200).json({
      ...parsed,
      verifiedRole: actor.role,
      capabilities: caps,
      usedModel,
      usedKeySlot,
    })
  } catch (err: any) {
    const info = formatGeminiApiError(err, 'মানবসেবা AI সার্ভার থেকে উত্তর আনতে ব্যর্থ হয়েছে।')
    console.error('/api/ai/chat error:', info.code, info.status)

    // When daily free-tier AI quota is exhausted on text questions, answer from real Supabase context
    if ((info.isQuota || info.status === 503) && !body?.imageBase64) {
      const msgs = Array.isArray(body?.messages) ? body.messages : []
      const lastUser = [...msgs].reverse().find((m: any) => m?.role === 'user')?.content || ''
      const fallback = buildDatabaseContextFallbackReply(
        lastUser,
        body?.systemContext || {},
        actor,
        caps,
        info.retryText
      )
      res.status(200).json({
        ...fallback,
        verifiedRole: actor.role,
        capabilities: caps,
        usedModel: 'database-context-fallback',
      })
      return
    }

    res.status(info.status).json({
      error: info.message,
      code: info.code,
    })
  }
}

export async function handleVisionLedger(req: any, res: any) {
  if (aiRateLimited(req)) { res.status(429).json({ error: RATE_LIMIT_MSG }); return }
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  try {
    if (getConfiguredGeminiKeys().length === 0) {
      res.status(503).json({
        error: 'GEMINI_API_KEY বা GEMINI_API_KEY_1..5 কনফিগার করা নেই।',
      })
      return
    }

    if (bodyTooLarge(req, 8 * MB)) { res.status(413).json({ error: 'অনুরোধটি অনেক বড়।' }); return }
    const body = parseBody(req)
    if (!body) { res.status(400).json({ error: 'ভুল অনুরোধ।' }); return }
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      knownMembers = [],
      knownFunds = [],
      pageNumber = 1,
      accessToken = null,
    } = body

    if (!imageBase64) {
      res.status(400).json({ error: 'খাতার ছবি পাওয়া যায়নি।' })
      return
    }

    const actor = await resolveVerifiedActor(accessToken)
    const caps = actorCapabilities(actor)
    if (!caps.canEditFinance && !caps.canManageMembers) {
      res.status(403).json({
        error: 'হাতে লেখা হিসাব খাতা স্ক্যান ও সংরক্ষণের অনুমতি আপনার নেই (শুধুমাত্র কোষাধ্যক্ষ / অ্যাডমিন)।',
      })
      return
    }

    const prompt = `
You are reading Page #${pageNumber} of a Bengali or English handwritten foundation account book (হাতে লেখা হিসাব খাতা).
Extract EVERY readable line item carefully.

CRITICAL ACCURACY RULES:
1. NEVER guess or fabricate an unclear digit, unclear amount, or illegible Bengali/English name!
2. If any digit, amount, name, or date is smudged, crossed out, or ambiguous, set "uncertain": true and explain clearly in "uncertainReason" (in Bengali) so the human admin must verify/edit it before saving.
3. Match "matchedMemberId" and "matchedMemberCode" ONLY if the written name/code clearly matches one of Known Members: ${JSON.stringify(knownMembers.slice(0, 120))}.
4. Match "fundId" and "fundName" from Known Funds if applicable: ${JSON.stringify(knownFunds)}.
5. Classify entryType as one of: "monthly_fee", "donation", or "expense".
6. Convert Bengali digits (০-৯) accurately into standard numbers for "amount", "year", "month". Dates should be YYYY-MM-DD when known, or empty string if unclear.
`.trim()

    const { response } = await generateContentWithFallback({
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pageSummary: { type: Type.STRING },
            detectedDateRange: { type: Type.STRING },
            uncertainNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
            entries: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rowNumber: { type: Type.INTEGER },
                  entryType: { type: Type.STRING },
                  rawText: { type: Type.STRING },
                  personOrTitle: { type: Type.STRING },
                  matchedMemberId: { type: Type.STRING },
                  matchedMemberCode: { type: Type.STRING },
                  amount: { type: Type.NUMBER },
                  date: { type: Type.STRING },
                  year: { type: Type.INTEGER },
                  month: { type: Type.INTEGER },
                  fundId: { type: Type.STRING },
                  fundName: { type: Type.STRING },
                  category: { type: Type.STRING },
                  method: { type: Type.STRING },
                  notes: { type: Type.STRING },
                  confidence: { type: Type.STRING },
                  uncertain: { type: Type.BOOLEAN },
                  uncertainReason: { type: Type.STRING },
                },
                required: ['entryType', 'personOrTitle', 'amount', 'uncertain'],
              },
            },
          },
          required: ['pageSummary', 'entries'],
        },
      },
    })

    const raw = stripJsonFence(response.text || '{}')
    res.status(200).json(JSON.parse(raw))
  } catch (err: any) {
    const info = formatGeminiApiError(err, 'হাতে লেখা খাতা বিশ্লেষণে ত্রুটি হয়েছে।')
    console.error('/api/ai/vision-ledger error:', info.code, info.status)
    res.status(info.status).json({
      error: info.message,
      code: info.code,
    })
  }
}

export async function handleLegacyParse(req: any, res: any) {
  if (aiRateLimited(req)) { res.status(429).json({ error: RATE_LIMIT_MSG }); return }
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  try {
    if (getConfiguredGeminiKeys().length === 0) {
      res.status(503).json({
        error: 'GEMINI_API_KEY বা GEMINI_API_KEY_1..5 কনফিগার করা নেই।',
      })
      return
    }

    if (bodyTooLarge(req, 4 * MB)) { res.status(413).json({ error: 'অনুরোধটি অনেক বড়।' }); return }
    const body = parseBody(req)
    if (!body) { res.status(400).json({ error: 'ভুল অনুরোধ।' }); return }
    const {
      rawText = '',
      imageBase64 = null,
      mimeType = 'image/jpeg',
      accessToken = null,
    } = body

    if (!rawText && !imageBase64) {
      res.status(400).json({ error: 'সদস্যদের তালিকা বা খাতার ছবি দিন।' })
      return
    }

    const actor = await resolveVerifiedActor(accessToken)
    const caps = actorCapabilities(actor)
    if (!caps.canManageMembers && !caps.canEditFinance) {
      res.status(403).json({ error: 'পুরোনো সদস্য ইম্পোর্ট করার অনুমতি নেই।' })
      return
    }

    const parts: any[] = []
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
        },
      })
    }
    parts.push({
      text: `
Extract legacy foundation members (~50 existing members list, spreadsheet text, or handwritten register photo) into structured records.

CRITICAL ACCURACY RULES:
1. NEVER fabricate unknown monthly records! If only a lump-sum historical paid amount or opening balance is given without month-by-month breakdown, put it in "historicalTotalPaid" or "openingBalance" and keep "monthlyRecords" empty!
2. If a specific month (year, month, paidAmount) IS explicitly listed, include it in "monthlyRecords".
3. Flag unclear names, phone numbers, or amounts with "uncertain": true and "uncertainReason".
4. Preserve member_code if present.

Input text (if any):
${rawText}
`.trim(),
    })

    const { response } = await generateContentWithFallback({
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            members: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  fullName: { type: Type.STRING },
                  memberCode: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  email: { type: Type.STRING },
                  role: { type: Type.STRING },
                  joinedAt: { type: Type.STRING },
                  openingBalance: { type: Type.NUMBER },
                  historicalTotalPaid: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                  uncertain: { type: Type.BOOLEAN },
                  uncertainReason: { type: Type.STRING },
                  monthlyRecords: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        year: { type: Type.INTEGER },
                        month: { type: Type.INTEGER },
                        paidAmount: { type: Type.NUMBER },
                        expectedAmount: { type: Type.NUMBER },
                        paymentDate: { type: Type.STRING },
                      },
                    },
                  },
                },
                required: ['fullName'],
              },
            },
          },
          required: ['members'],
        },
      },
    })

    const raw = stripJsonFence(response.text || '{}')
    res.status(200).json(JSON.parse(raw))
  } catch (err: any) {
    const info = formatGeminiApiError(err, 'পুরোনো সদস্য তথ্য বিশ্লেষণে ত্রুটি হয়েছে।')
    console.error('/api/ai/legacy-parse error:', info.code, info.status)
    res.status(info.status).json({
      error: info.message,
      code: info.code,
    })
  }
}
