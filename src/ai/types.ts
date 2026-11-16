export const INCOME_CATEGORIES = [
  'মাসিক অনুদান',
  'সাধারণ অনুদান',
  'সদস্যদের মাসিক চাঁদা',
  'বিশেষ অনুদান',
  'প্রকল্পভিত্তিক অনুদান',
  'ব্যক্তিগত অনুদান',
  'অন্যান্য আয়',
] as const

export const EXPENSE_CATEGORIES = [
  'মানবসেবা কার্যক্রম',
  'চিকিৎসা ও স্বাস্থ্যসেবা',
  'শিক্ষা ও প্রশিক্ষণ',
  'ত্রাণ ও সহযোগিতা',
  'যাতায়াত',
  'আপ্যায়ন',
  'অফিস পরিচালনা',
  'প্রকল্পের ব্যয়',
  'অন্যান্য ব্যয়',
] as const

export type ActionType =
  | 'record_donation'
  | 'record_monthly_fee'
  | 'record_expense'
  | 'draft_notice'
  | 'draft_project'
  | 'draft_report'

export interface ActionProposal {
  actionType: ActionType
  title: string
  summary: string
  memberId?: string
  memberName?: string
  donorName?: string
  amount?: number
  fundId?: string
  fundName?: string
  category?: string
  method?: string
  date?: string
  year?: number
  month?: number
  description?: string
  noticeTitle?: string
  noticeBody?: string
  isUrgent?: boolean
  projectTitle?: string
  projectArea?: string
  projectGoal?: number
  beneficiaries?: number
}

export interface AiMessage {
  id: string
  conversation_id?: string
  role: 'user' | 'assistant' | 'system'
  content: string
  attachments?: { name: string; previewUrl?: string; mimeType?: string }[]
  action_preview?: ActionProposal | null
  action_status?: 'pending' | 'executed' | 'cancelled' | 'failed'
  suggestedFollowUps?: string[]
  created_at: string
}

export interface AiConversation {
  id: string
  auth_user_id?: string
  member_id?: string | null
  title: string
  lang: string
  context_scope?: string
  created_at: string
  updated_at: string
}

export interface VisionLedgerEntry {
  id: string
  rowNumber: number
  entryType: 'monthly_fee' | 'donation' | 'expense'
  rawText: string
  personOrTitle: string
  matchedMemberId: string
  matchedMemberCode: string
  amount: number
  date: string
  year: number
  month: number
  fundId: string
  fundName: string
  category: string
  method: string
  notes: string
  confidence: 'high' | 'medium' | 'low'
  uncertain: boolean
  uncertainReason: string
  isDuplicate: boolean
  duplicateNote: string
  selected: boolean
  pageNumber: number
}

export interface LegacyMonthlyItem {
  year: number
  month: number
  paidAmount: number
  expectedAmount?: number
  paymentDate?: string
}

export interface LegacyMemberDraft {
  id: string
  fullName: string
  memberCode: string
  phone: string
  email: string
  role: string
  joinedAt: string
  openingBalance: number
  historicalTotalPaid: number
  notes: string
  uncertain: boolean
  uncertainReason: string
  monthlyRecords: LegacyMonthlyItem[]
  matchedMemberId: string | null
  matchedMemberName: string | null
  duplicateReason: string
  resolution: 'insert_new' | 'merge_existing' | 'skip'
}

export interface FoundationAiContext {
  orgName: string
  slogan: string
  hotline: string
  bankDetails: string
  activeTab: string
  currentDate: string
  currentYear: number
  currentMonth: number
  defaultMonthlyFee: number
  userRole: string
  isAuthenticated: boolean
  isMember: boolean
  memberProfile: {
    id: string
    fullName: string
    memberCode: string
    role: string
    joinedAt?: string
    totalDonations?: number
    paidMonthsThisYear?: number[]
    dueMonthsThisYear?: number[]
    estimatedDueAmountThisYear?: number
    openingBalancePaid?: number
  } | null
  funds: { id: string; name: string }[]
  projects: { id: string; title: string; area?: string; goal?: number; status?: string }[]
  recentNotices: { id: string; title: string; is_urgent?: boolean; created_at?: string }[]
  financeSummary: {
    scope: 'public_aggregate' | 'full_authorized'
    totalIncome: number
    totalExpense: number
    netBalance: number
    thisMonthIncome: number
    thisMonthExpense: number
    incomeByCategory?: Record<string, number>
    expenseByCategory?: Record<string, number>
  }
  authorizedDirectory?: {
    members: { id: string; full_name: string; member_code: string; role: string }[]
    topDueMembers?: { id: string; full_name: string; member_code: string; due_amount: number; due_months: number }[]
  }
  knowledgeDocs: { title: string; category: string; content: string }[]
}
