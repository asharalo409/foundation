import { GoogleGenAI, Type } from '@google/genai'
import { createClient } from '@supabase/supabase-js'

export const GEMINI_MODEL = 'gemini-4-hydrogen'

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || !apiKey.trim()) return null
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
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

async function resolveVerifiedActor(accessToken?: string | null, claimedMember?: any): Promise<VerifiedActor> {
  const sbUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY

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

  if (claimedMember && claimedMember.is_active !== false) {
    const r = String(claimedMember.role || 'member')
    const p = Array.isArray(claimedMember.perms)
      ? claimedMember.perms
      : DEFAULT_ROLE_PERMS[r] || []
    return {
      verified: false,
      authUserId: claimedMember.auth_user_id || null,
      memberId: claimedMember.id || null,
      fullName: claimedMember.full_name || null,
      role: r,
      perms: p,
      isActive: true,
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

export async function handleHealth(_req: any, res: any) {
  res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    model: GEMINI_MODEL,
  })
}

export async function handleHealthSummary(req: any, res: any) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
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
    const ai = getGeminiClient()
    if (!ai) {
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

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    })

    const summary = (response.text || '').trim().replace(/^["']|["']$/g, '')
    res.status(200).json({
      summary: summary || fallbackSummary,
      source: summary ? 'gemini' : 'computed',
    })
  } catch (err: any) {
    console.warn('/api/ai/health-summary fallback triggered:', err?.message || err)
    res.status(200).json({
      summary: fallbackSummary,
      source: 'fallback',
    })
  }
}

export async function handleChat(req: any, res: any) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  try {
    const ai = getGeminiClient()
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY কনফিগার করা নেই। Vercel বা সার্ভারের Environment Variables-এ GEMINI_API_KEY যোগ করুন।',
      })
      return
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const {
      messages = [],
      systemContext = {},
      claimedMember = null,
      lang = 'bn',
      imageBase64 = null,
      mimeType = 'image/jpeg',
      accessToken = null,
    } = body

    const actor = await resolveVerifiedActor(accessToken, claimedMember)
    if (!actor.isActive) {
      res.status(403).json({
        error: 'আপনার সদস্যপদ বর্তমানে নিষ্ক্রিয় করা হয়েছে। অনুগ্রহ করে ফাউন্ডেশন অ্যাডমিনের সাথে যোগাযোগ করুন।',
      })
      return
    }

    const caps = actorCapabilities(actor)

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

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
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
    })
  } catch (err: any) {
    console.error('/api/ai/chat error:', err)
    res.status(err?.status || 500).json({
      error: err?.message || 'মানবসেবা AI সার্ভার থেকে উত্তর আনতে ব্যর্থ হয়েছে।',
    })
  }
}

export async function handleVisionLedger(req: any, res: any) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  try {
    const ai = getGeminiClient()
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY কনফিগার করা নেই। Vercel বা সার্ভারের Environment Variables-এ GEMINI_API_KEY যোগ করুন।',
      })
      return
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      knownMembers = [],
      knownFunds = [],
      pageNumber = 1,
      claimedMember = null,
      accessToken = null,
    } = body

    if (!imageBase64) {
      res.status(400).json({ error: 'খাতার ছবি পাওয়া যায়নি।' })
      return
    }

    const actor = await resolveVerifiedActor(accessToken, claimedMember)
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

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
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
    console.error('/api/ai/vision-ledger error:', err)
    res.status(err?.status || 500).json({
      error: err?.message || 'হাতে লেখা খাতা বিশ্লেষণে ত্রুটি হয়েছে।',
    })
  }
}

export async function handleLegacyParse(req: any, res: any) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  try {
    const ai = getGeminiClient()
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY কনফিগার করা নেই। Vercel বা সার্ভারের Environment Variables-এ GEMINI_API_KEY যোগ করুন।',
      })
      return
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const {
      rawText = '',
      imageBase64 = null,
      mimeType = 'image/jpeg',
      claimedMember = null,
      accessToken = null,
    } = body

    if (!rawText && !imageBase64) {
      res.status(400).json({ error: 'সদস্যদের তালিকা বা খাতার ছবি দিন।' })
      return
    }

    const actor = await resolveVerifiedActor(accessToken, claimedMember)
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

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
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
    console.error('/api/ai/legacy-parse error:', err)
    res.status(err?.status || 500).json({
      error: err?.message || 'পুরোনো সদস্য তথ্য বিশ্লেষণে ত্রুটি হয়েছে।',
    })
  }
}
