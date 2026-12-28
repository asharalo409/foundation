import { createClient } from '@supabase/supabase-js'

const SB_URL = String(import.meta.env.VITE_SUPABASE_URL || '').trim()
const SB_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

const hasEnv = SB_URL.startsWith('http') && SB_KEY.length > 20

// মক/ডেমো মোড শুধু ডেভেলপমেন্টে, অথবা স্পষ্টভাবে VITE_DEMO_MODE=true দিলে।
// প্রোডাকশনে env না থাকলে নীরবে ডেমো অ্যাডমিন হয়ে চালু হওয়া যাবে না।
const DEMO_OK = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === 'true'
if (!hasEnv && !DEMO_OK) {
  throw new Error('Supabase configuration missing. Check Vercel env vars (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).')
}

function createMockSupabase() {
  const now = new Date()
  const ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
  const iso = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86400000).toISOString()
  const day = (daysAgo = 0) => iso(daysAgo).slice(0, 10)

  const db: Record<string, any[]> = {
    settings: [
      {
        id: 1,
        org_name: 'মানবসেবা ফাউন্ডেশন',
        slogan: 'মানুষের পাশে, মানবতার পাশে',
        theme_color: '#AF50FF',
        hotline: '01700-000000',
        bank_details: 'বিকাশ / নগদ: 01700-000000\nব্যাংক অ্যাকাউন্ট: মানবসেবা ফাউন্ডেশন',
        features: { clock: true, chat: true, ledger: true, meet: true },
        logo_url: null,
        cover_url: null,
        theme_bg_url: null,
        facebook_page: null,
        facebook_group: null,
        whatsapp_url: null,
        telegram_url: null,
        zoom_link: null,
        meet_link: null,
        goal_title: 'তহবিল সংগ্রহের লক্ষ্যমাত্রা',
        target_amount: 200000,
        collected_amount: 120000,
        target_goal: 200000,
        current_collection: null,
      },
    ],
    roles: [
      { key: 'admin', label: 'অ্যাডমিন', rank: 1, perms: ['*'], show_on_home: true, is_system: true },
      { key: 'president', label: 'সভাপতি', rank: 2, perms: [], show_on_home: true, is_system: false },
      { key: 'general_secretary', label: 'সাধারণ সম্পাদক', rank: 3, perms: [], show_on_home: true, is_system: false },
      { key: 'cashier', label: 'কোষাধ্যক্ষ', rank: 4, perms: ['edit_finance'], show_on_home: true, is_system: false },
      { key: 'health', label: 'স্বাস্থ্য ও রক্তদান সমন্বয়ক', rank: 5, perms: ['manage_blood'], show_on_home: true, is_system: false },
      { key: 'member', label: 'সদস্য', rank: 100, perms: [], show_on_home: false, is_system: true },
    ],
    funds: [
      { id: 'f1', name: 'বন্যা ও জরুরি ত্রাণ' },
      { id: 'f2', name: 'শীতবস্ত্র বিতরণ' },
      { id: 'f3', name: 'শিক্ষা ও এতিম সহায়তা' },
      { id: 'f4', name: 'জরুরি চিকিৎসা' },
    ],
    members: [
      // PREVIEW-ONLY demo member (mock client is used only when Supabase env is absent).
      // Lets the owner browse the member/admin area with demo data in previews.
      {
        id: 'm1',
        auth_user_id: 'demo-user-1',
        full_name: 'ডেমো অ্যাডমিন (প্রিভিউ)',
        role: 'admin',
        member_code: 'MSF-001',
        district: 'সাতক্ষীরা',
        phone: '01700-000000',
        is_active: true,
        created_at: iso(30),
      },
    ],
    public_members: [
      { id: 'm1', full_name: 'আব্দুর রহমান', photo_url: null, role: 'president', member_code: 'MSF-001', district: 'সাতক্ষীরা', is_active: true },
      { id: 'm2', full_name: 'মাহমুদুল হাসান', photo_url: null, role: 'general_secretary', member_code: 'MSF-002', district: 'সাতক্ষীরা', is_active: true },
      { id: 'm3', full_name: 'তানভীর আহমেদ', photo_url: null, role: 'cashier', member_code: 'MSF-003', district: 'ঢাকা', is_active: true },
      { id: 'm4', full_name: 'সাদিয়া ইসলাম', photo_url: null, role: 'health', member_code: 'MSF-004', district: 'সাতক্ষীরা', is_active: true },
      { id: 'm5', full_name: 'রাশেদ করিম', photo_url: null, role: 'member', member_code: 'MSF-005', district: 'খুলনা', is_active: true },
      { id: 'm6', full_name: 'নাঈম হোসেন', photo_url: null, role: 'member', member_code: 'MSF-006', district: 'সাতক্ষীরা', is_active: false },
    ],
    committee_public: [
      { id: 'm1', full_name: 'আব্দুর রহমান', photo_url: null, role_key: 'president', role_label: 'সভাপতি', rank: 2 },
      { id: 'm2', full_name: 'মাহমুদুল হাসান', photo_url: null, role_key: 'general_secretary', role_label: 'সাধারণ সম্পাদক', rank: 3 },
      { id: 'm3', full_name: 'তানভীর আহমেদ', photo_url: null, role_key: 'cashier', role_label: 'কোষাধ্যক্ষ', rank: 4 },
    ],
    projects: [
      {
        id: 'p1',
        title: 'অসহায় পরিবারের জন্য খাদ্য ও ত্রাণ সহায়তা',
        category: 'flood',
        area: 'সিলেট ও সুনামগঞ্জ',
        description: 'দুর্গত ও নিম্নআয়ের পরিবারের মাঝে চাল, ডাল, তেল ও শুকনো খাবার বিতরণ কার্যক্রম।',
        goal: 150000,
        fund_id: 'f1',
        status: 'active',
        cover_url: null,
        created_at: iso(5),
      },
      {
        id: 'p2',
        title: 'সুবিধাবঞ্চিত শিক্ষার্থীদের শিক্ষা উপকরণ',
        category: 'edu',
        area: 'সারাদেশ',
        description: 'দরিদ্র মেধাবী শিক্ষার্থীদের বই, খাতা, স্কুল ব্যাগ ও মাসিক শিক্ষা বৃত্তি প্রদান।',
        goal: 80000,
        fund_id: 'f3',
        status: 'active',
        cover_url: null,
        created_at: iso(10),
      },
    ],
    donations: [
      { id: 'd1', amount: 45000, fund_id: 'f1', donated_on: `${ym}-03`, created_at: iso(3) },
      { id: 'd2', amount: 30000, fund_id: 'f3', donated_on: `${ym}-06`, created_at: iso(2) },
      { id: 'd3', amount: 25000, fund_id: 'f2', donated_on: day(40), created_at: iso(40) },
      { id: 'd4', amount: 20000, fund_id: 'f4', donated_on: day(75), created_at: iso(75) },
      { id: 'd5', amount: 35000, fund_id: 'f1', donated_on: day(110), created_at: iso(110) },
    ],
    expenses: [
      {
        id: 'e1',
        amount: 28000,
        fund_id: 'f1',
        spent_on: `${ym}-05`,
        description: '১০০ পরিবারের মাঝে খাদ্যসামগ্রী বিতরণ',
        category: 'ত্রাণ',
        proof_url: null,
      },
      {
        id: 'e2',
        amount: 14000,
        fund_id: 'f3',
        spent_on: `${ym}-08`,
        description: 'শিক্ষার্থীদের খাতা, বই ও কলম ক্রয়',
        category: 'শিক্ষা',
        proof_url: null,
      },
    ],
    relief_locations: [
      {
        id: 'r1',
        title: 'সুনামগঞ্জ বন্যার্ত ত্রাণ ক্যাম্প',
        division: 'সিলেট বিভাগ',
        district: 'সুনামগঞ্জ',
        area: 'সুনামগঞ্জ সদর ও তাহিরপুর',
        disaster_type: 'বন্যা',
        families_helped: 120,
        amount_distributed: 85000,
        distributed_date: day(4),
        lat: 25.07,
        lng: 91.4,
        created_at: iso(4),
      },
      {
        id: 'r2',
        title: 'কুড়িগ্রাম শীতবস্ত্র ও খাদ্য সহায়তা',
        division: 'রংপুর বিভাগ',
        district: 'কুড়িগ্রাম',
        area: 'চিলমারী ও উলিপুর',
        disaster_type: 'শীত',
        families_helped: 85,
        amount_distributed: 52000,
        distributed_date: day(12),
        lat: 25.81,
        lng: 89.65,
        created_at: iso(12),
      },
      {
        id: 'r3',
        title: 'সাতক্ষীরা উপকূলীয় ত্রাণ ও চিকিৎসা ক্যাম্প',
        division: 'খুলনা বিভাগ',
        district: 'সাতক্ষীরা',
        area: 'আশাশুনি ও শ্যামনগর',
        disaster_type: 'ঘূর্ণিঝড়',
        families_helped: 150,
        amount_distributed: 110000,
        distributed_date: day(2),
        lat: 22.55,
        lng: 89.17,
        created_at: iso(2),
      },
    ],
    field_reports: [
      {
        id: 'fr1',
        title: '১০০ অসহায় পরিবারের মাঝে খাদ্য প্যাকেট বিতরণ',
        location: 'সুনামগঞ্জ সদর',
        activity_at: iso(3),
        photo_urls: [],
        spent: 28000,
        beneficiaries: 100,
        status: 'verified',
      },
    ],
    notices: [
      {
        id: 'n1',
        kind: 'notice',
        title: 'মানবসেবা ফাউন্ডেশনের স্বেচ্ছাসেবী কার্যক্রম চলমান রয়েছে',
        body: 'যেকোনো জরুরি প্রয়োজনে আমাদের হটলাইনে যোগাযোগ করুন অথবা আবেদন ফর্ম পূরণ করুন।',
        is_urgent: false,
        media_url: null,
        created_at: iso(1),
      },
    ],
    blood_requests: [
      {
        id: 'b1',
        blood_group: 'O+',
        hospital: 'ঢাকা মেডিকেল কলেজ হাসপাতাল',
        district: 'ঢাকা',
        upazila: 'শাহবাগ',
        contact: '01700000111',
        patient_problem: 'জরুরি অপারেশনের জন্য ২ ব্যাগ রক্ত প্রয়োজন',
        needed_by: new Date(Date.now() + 6 * 3600000).toISOString(),
        urgent: true,
        applicant_name: 'কামরুল ইসলাম',
        is_managed: false,
        created_at: iso(0),
      },
    ],
    alerts: [],
    applications: [],
    public_requests: [],
    donation_requests: [],
    monthly_fees: [],
    blood_donors: [
      {
        id: 'bd1',
        member_id: 'm1',
        full_name: 'আব্দুর রহমান',
        blood_group: 'O+',
        district: 'সাতক্ষীরা',
        upazila: 'আশাশুনি',
        phone: '01711000101',
        whatsapp: '01711000101',
        available: true,
        total_donations: 5,
        last_donated: day(120),
        created_at: iso(30),
      },
      {
        id: 'bd2',
        member_id: 'm2',
        full_name: 'মাহমুদুল হাসান',
        blood_group: 'O+',
        district: 'ঢাকা',
        upazila: 'মিরপুর',
        phone: '01811000202',
        available: true,
        total_donations: 3,
        last_donated: day(150),
        created_at: iso(25),
      },
      {
        id: 'bd3',
        member_id: 'm4',
        full_name: 'সাদিয়া ইসলাম',
        blood_group: 'B+',
        district: 'সাতক্ষীরা',
        upazila: 'বাঁকড়া',
        phone: '01911000303',
        available: true,
        total_donations: 2,
        last_donated: day(100),
        created_at: iso(20),
      },
    ],
    polls: [],
    poll_votes: [],
    messages: [],
    fund_groups: [],
    fund_messages: [],
    testimonials: [],
    events: [
      {
        id: 'ev1',
        title: 'মাসিক কার্যনির্বাহী সভা ও ত্রাণ পরিকল্পনা',
        type: 'meeting',
        event_date: new Date(Date.now() + 3 * 86400000).toISOString(),
        location: 'কেন্দ্রীয় কার্যালয় ও জুম',
        description: 'আসন্ন মাসের ত্রাণ ও শিক্ষা সহায়তা বাজেট পর্যালোচনা।',
        created_at: iso(1),
      },
      {
        id: 'ev2',
        title: 'জরুরি রক্তদান ও স্বাস্থ্য ক্যাম্পেইন',
        type: 'urgent',
        event_date: new Date(Date.now() + 7 * 86400000).toISOString(),
        location: 'সাতক্ষীরা সদর হাসপাতাল প্রাঙ্গণ',
        description: 'বিনামূল্যে রক্তের গ্রুপ নির্ণয় ও রক্তদাতা নিবন্ধন কর্মসূচি।',
        created_at: iso(0),
      },
    ],
    notice_reactions: [
      { id: 'nr1', notice_id: 'n1', member_id: 'm1', reaction: 'like', created_at: iso(0) },
      { id: 'nr2', notice_id: 'n1', member_id: 'm2', reaction: 'love', created_at: iso(0) },
      { id: 'nr3', notice_id: 'n1', member_id: 'm3', reaction: 'support', created_at: iso(0) },
    ],
    duties: [],
    attendance: [],
    project_updates: [],
    report_comments: [],
    report_reactions: [],
    photos: [],
    aid_board: [],
    blood_board: [],
    ai_conversations: [],
    ai_messages: [],
    ai_action_requests: [],
    ai_knowledge_documents: [],
    ai_uploaded_documents: [],
    legacy_member_imports: [],
    legacy_member_records: [],
    member_account_links: [],
    member_opening_balances: [],
    monthly_member_contributions: [],
    ai_settings: [{ id: 1, assistant_name: 'মানবসেবা AI', default_language: 'bn' }],
    audit_logs: [],
  }

  const uid = () => 'id-' + Math.random().toString(36).slice(2, 10)

  function getTable(name: string) {
    if (!db[name]) db[name] = []
    return db[name]
  }

  function query(table: string) {
    const filters: Array<(row: any) => boolean> = []
    const orders: Array<{ col: string; asc: boolean }> = []
    let lim: number | null = null
    let rng: [number, number] | null = null
    let mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
    let payload: any = null
    let expectOne: 'single' | 'maybe' | null = null

    const run = () => {
      const rows = getTable(table)
      const matchAll = (r: any) => filters.every(fn => fn(r))

      if (mode === 'insert') {
        const items = (Array.isArray(payload) ? payload : [payload]).map(x => ({
          id: x.id || uid(),
          created_at: x.created_at || new Date().toISOString(),
          ...x,
        }))
        rows.push(...items)
        const out = expectOne ? items[0] ?? null : items
        return { data: out, error: null }
      }

      if (mode === 'upsert') {
        const items = Array.isArray(payload) ? payload : [payload]
        const saved: any[] = []
        items.forEach(item => {
          const idx = item.id ? rows.findIndex(r => r.id === item.id) : -1
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...item }
            saved.push(rows[idx])
          } else {
            const created = { id: item.id || uid(), created_at: new Date().toISOString(), ...item }
            rows.push(created)
            saved.push(created)
          }
        })
        return { data: expectOne ? saved[0] ?? null : saved, error: null }
      }

      if (mode === 'update') {
        const updated: any[] = []
        for (let i = 0; i < rows.length; i++) {
          if (matchAll(rows[i])) {
            rows[i] = { ...rows[i], ...payload }
            updated.push(rows[i])
          }
        }
        return { data: expectOne ? updated[0] ?? null : updated, error: null }
      }

      if (mode === 'delete') {
        const kept = rows.filter(r => !matchAll(r))
        db[table] = kept
        return { data: [], error: null }
      }

      let res = rows.filter(matchAll).map(r => ({ ...r }))
      if (orders.length) {
        res.sort((a, b) => {
          for (const o of orders) {
            const av = a[o.col] ?? ''
            const bv = b[o.col] ?? ''
            if (av < bv) return o.asc ? -1 : 1
            if (av > bv) return o.asc ? 1 : -1
          }
          return 0
        })
      }
      if (rng) res = res.slice(rng[0], rng[1] + 1)
      if (lim !== null) res = res.slice(0, lim)

      if (expectOne === 'single') {
        if (!res.length) return { data: null, error: { message: 'Row not found' } }
        return { data: res[0], error: null }
      }
      if (expectOne === 'maybe') {
        return { data: res[0] ?? null, error: null }
      }
      return { data: res, error: null }
    }

    const q: any = {
      select() { return q },
      insert(v: any) { mode = 'insert'; payload = v; return q },
      update(v: any) { mode = 'update'; payload = v; return q },
      upsert(v: any) { mode = 'upsert'; payload = v; return q },
      delete() { mode = 'delete'; return q },
      eq(col: string, val: any) { filters.push(r => r[col] === val); return q },
      neq(col: string, val: any) { filters.push(r => r[col] !== val); return q },
      gt(col: string, val: any) { filters.push(r => r[col] > val); return q },
      gte(col: string, val: any) { filters.push(r => r[col] >= val); return q },
      lt(col: string, val: any) { filters.push(r => r[col] < val); return q },
      lte(col: string, val: any) { filters.push(r => r[col] <= val); return q },
      is(col: string, val: any) { filters.push(r => (r[col] ?? null) === val); return q },
      in(col: string, vals: any[]) { filters.push(r => vals.includes(r[col])); return q },
      not(col: string, op: string, val: any) {
        if (op === 'is') filters.push(r => (r[col] ?? null) !== val)
        else filters.push(r => r[col] !== val)
        return q
      },
      or() { return q },
      match(obj: Record<string, any>) {
        Object.entries(obj).forEach(([k, v]) => filters.push(r => r[k] === v))
        return q
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orders.push({ col, asc: opts?.ascending !== false })
        return q
      },
      limit(n: number) { lim = n; return q },
      range(a: number, b: number) { rng = [a, b]; return q },
      single() { expectOne = 'single'; return q },
      maybeSingle() { expectOne = 'maybe'; return q },
      then(onFulfilled: any, onRejected?: any) {
        return Promise.resolve().then(run).then(onFulfilled, onRejected)
      },
      catch(onRejected: any) {
        return Promise.resolve().then(run).catch(onRejected)
      },
    }
    return q
  }

  // PREVIEW-ONLY demo identity (see auth below).
  const demoUser = {
    id: 'demo-user-1',
    email: 'demo@preview.local',
    user_metadata: { full_name: 'ডেমো অ্যাডমিন (প্রিভিউ)' },
  }
  const demoSession = { user: demoUser, access_token: 'demo-token', token_type: 'bearer' }

  return {
    from: (table: string) => query(table),
    rpc: async (fn: string, args: any) => {
      if (fn === 'poll_counts') return { data: [], error: null }
      if (fn === 'accept_donation_request') {
        const req = getTable('donation_requests').find(x => x.id === args?.p_id)
        if (req) req.status = 'accepted'
        return { data: true, error: null }
      }
      if (fn === 'link_member_login') return { data: false, error: null }
      return { data: null, error: null }
    },
    channel: () => {
      const ch: any = {
        on: () => ch,
        subscribe: () => ch,
      }
      return ch
    },
    removeChannel: () => {},
    storage: {
      from: () => ({
        upload: async () => ({ data: { path: '' }, error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: path } }),
        remove: async () => ({ data: [], error: null }),
      }),
    },
    auth: {
      // PREVIEW-ONLY demo session: this mock client exists ONLY when Supabase env
      // vars are absent, so returning a demo user here lets the owner enter and
      // browse the app (dashboard, clock, features) with built-in demo data.
      // When real Supabase keys are configured, the real client is used and
      // none of this code runs — real auth behaviour is unchanged.
      getSession: async () => ({ data: { session: demoSession }, error: null }),
      onAuthStateChange: (cb: any) => {
        if (typeof cb === 'function') {
          setTimeout(() => { try { cb('SIGNED_IN', demoSession) } catch {} }, 0)
        }
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
      signInWithPassword: async () => ({
        data: { user: demoUser, session: demoSession },
        error: null,
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: { message: 'Supabase সংযোগ সেট করা হয়নি' },
      }),
      signInWithOAuth: async () => ({
        data: { provider: 'google', url: null },
        error: { message: 'Supabase সংযোগ সেট করা হয়নি (.env-এ VITE_SUPABASE_URL ও VITE_SUPABASE_ANON_KEY যোগ করুন)' },
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ data: null, error: null }),
      updateUser: async () => ({ data: { user: null }, error: null }),
    },
  }
}

export const supabase: any = hasEnv
  ? createClient(SB_URL, SB_KEY, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : createMockSupabase()

export function createSupabaseTempClient(): any {
  if (!hasEnv) return createMockSupabase()
  return createClient(SB_URL, SB_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
