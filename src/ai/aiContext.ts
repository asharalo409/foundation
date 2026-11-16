import { feeFor } from '../feeRate'
import { can } from '../roles'
import type { FoundationAiContext } from './types'

const sum = (arr: any[], key = 'amount') =>
  arr.reduce((acc, row) => acc + Number(row?.[key] || 0), 0)

export async function buildFoundationAiContext(params: {
  supabase: any
  member: any
  user: any
  settings: any
  activeTab: string
}): Promise<FoundationAiContext> {
  const { supabase, member, user, settings, activeTab } = params
  const now = new Date()
  const cy = now.getFullYear()
  const cm = now.getMonth() + 1
  const ymPrefix = `${cy}-${String(cm).padStart(2, '0')}`
  const isMember = !!member && member.is_active !== false
  const role = isMember ? String(member.role || 'member') : user ? 'guest_user' : 'public'

  const canViewAllFinance =
    isMember &&
    (can(member, '*') ||
      can(member, 'edit_finance') ||
      ['admin', 'president', 'general_secretary', 'cashier'].includes(role))

  const [fundsRes, projRes, noticesRes, donRes, expRes, feesRes, kbRes] = await Promise.all([
    supabase.from('funds').select('id, name').order('name'),
    supabase.from('projects').select('id, title, area, goal, status').order('created_at', { ascending: false }).limit(12),
    supabase.from('notices').select('id, title, is_urgent, created_at').neq('kind', 'gallery').order('created_at', { ascending: false }).limit(8),
    supabase.from('donations').select('id, amount, fund_id, category, donor_name, member_id, donated_on, created_at'),
    supabase.from('expenses').select('id, amount, fund_id, category, description, spent_on, created_at'),
    canViewAllFinance || isMember
      ? supabase.from('monthly_fees').select('member_id, year, month, amount, status, paid_on')
      : Promise.resolve({ data: [] }),
    supabase.from('ai_knowledge_documents').select('title, category, content, is_public').limit(15),
  ])

  const funds = fundsRes?.data || []
  const projects = projRes?.data || []
  const recentNotices = noticesRes?.data || []
  const donations = donRes?.data || []
  const expenses = expRes?.data || []
  const fees = (feesRes?.data || []).filter((f: any) => f.status === 'paid')
  const knowledgeDocs = (kbRes?.data || []).filter((d: any) => isMember || d.is_public !== false)

  // Also check monthly_member_contributions & opening balances if table exists
  let extraContrib: any[] = []
  let openingBalances: any[] = []
  if (isMember) {
    try {
      const cQ = canViewAllFinance
        ? supabase.from('monthly_member_contributions').select('member_id, contribution_year, contribution_month, expected_amount, paid_amount')
        : supabase.from('monthly_member_contributions').select('member_id, contribution_year, contribution_month, expected_amount, paid_amount').eq('member_id', member.id)
      const bQ = canViewAllFinance
        ? supabase.from('member_opening_balances').select('member_id, total_historical_paid, total_historical_due')
        : supabase.from('member_opening_balances').select('member_id, total_historical_paid, total_historical_due').eq('member_id', member.id)
      const [cR, bR] = await Promise.all([cQ, bQ])
      if (!cR?.error && Array.isArray(cR?.data)) extraContrib = cR.data
      if (!bR?.error && Array.isArray(bR?.data)) openingBalances = bR.data
    } catch {
      // Optional table before migration runs
    }
  }

  const totalDon = sum(donations)
  const totalFee = sum(fees)
  const totalExtra = sum(extraContrib, 'paid_amount')
  const totalIncome = totalDon + totalFee + totalExtra
  const totalExpense = sum(expenses)

  const thisMonthDon = sum(
    donations.filter((d: any) => String(d.donated_on || d.created_at || '').startsWith(ymPrefix))
  )
  const thisMonthFees = sum(
    fees.filter((f: any) => Number(f.year) === cy && Number(f.month) === cm)
  )
  const thisMonthExp = sum(
    expenses.filter((e: any) => String(e.spent_on || e.created_at || '').startsWith(ymPrefix))
  )

  const incomeByCategory: Record<string, number> = {}
  donations.forEach((d: any) => {
    const k = d.category || 'সাধারণ অনুদান'
    incomeByCategory[k] = (incomeByCategory[k] || 0) + Number(d.amount || 0)
  })
  if (totalFee + totalExtra > 0) {
    incomeByCategory['সদস্যদের মাসিক চাঁদা'] =
      (incomeByCategory['সদস্যদের মাসিক চাঁদা'] || 0) + totalFee + totalExtra
  }

  const expenseByCategory: Record<string, number> = {}
  expenses.forEach((e: any) => {
    const k = e.category || 'অন্যান্য ব্যয়'
    expenseByCategory[k] = (expenseByCategory[k] || 0) + Number(e.amount || 0)
  })

  // Build private profile scope for logged-in member
  let memberProfile: FoundationAiContext['memberProfile'] = null
  if (isMember) {
    const myDonations = donations.filter((d: any) => d.member_id === member.id)
    const myFees = fees.filter((f: any) => f.member_id === member.id && Number(f.year) === cy)
    const myContrib = extraContrib.filter((c: any) => c.member_id === member.id && Number(c.contribution_year) === cy)
    const joined = member.joined_at ? new Date(member.joined_at) : null
    const jy = joined ? joined.getFullYear() : 0
    const jm = joined ? joined.getMonth() + 1 : 0

    const paidMonthsThisYear: number[] = []
    const dueMonthsThisYear: number[] = []
    let estimatedDueAmountThisYear = 0

    for (let m = 1; m <= cm; m++) {
      if (joined && (cy < jy || (cy === jy && m < jm))) continue
      const expected = feeFor(settings, member.id, cy, m)
      const legacyPaid = sum(myFees.filter((f: any) => Number(f.month) === m))
      const extraPaid = sum(myContrib.filter((c: any) => Number(c.contribution_month) === m), 'paid_amount')
      const totalPaidM = legacyPaid + extraPaid
      if (totalPaidM >= expected && expected > 0) {
        paidMonthsThisYear.push(m)
      } else if (expected > 0) {
        dueMonthsThisYear.push(m)
        estimatedDueAmountThisYear += Math.max(0, expected - totalPaidM)
      }
    }

    const myOpen = openingBalances
      .filter((b: any) => b.member_id === member.id)
      .reduce((acc: number, b: any) => acc + Number(b.total_historical_paid || 0), 0)

    memberProfile = {
      id: member.id,
      fullName: member.full_name,
      memberCode: member.member_code || '-',
      role,
      joinedAt: member.joined_at || undefined,
      totalDonations: sum(myDonations),
      paidMonthsThisYear,
      dueMonthsThisYear,
      estimatedDueAmountThisYear,
      openingBalancePaid: myOpen,
    }
  }

  // Authorized directory only for officers
  let authorizedDirectory: FoundationAiContext['authorizedDirectory'] = undefined
  if (canViewAllFinance) {
    const peopleRes = await supabase
      .from('public_members')
      .select('id, full_name, member_code, role, joined_at')
      .order('full_name')
    const ppl = peopleRes?.data || []
    const topDueMembers = ppl
      .map((p: any) => {
        const joined = p.joined_at ? new Date(p.joined_at) : null
        const jy = joined ? joined.getFullYear() : 0
        const jm = joined ? joined.getMonth() + 1 : 0
        let dueAmt = 0
        let dueMonths = 0
        for (let m = 1; m <= cm; m++) {
          if (joined && (cy < jy || (cy === jy && m < jm))) continue
          const expected = feeFor(settings, p.id, cy, m)
          const pFees = sum(fees.filter((f: any) => f.member_id === p.id && Number(f.year) === cy && Number(f.month) === m))
          const pExtra = sum(extraContrib.filter((c: any) => c.member_id === p.id && Number(c.contribution_year) === cy && Number(c.contribution_month) === m), 'paid_amount')
          const rem = Math.max(0, expected - (pFees + pExtra))
          if (rem > 0) {
            dueMonths++
            dueAmt += rem
          }
        }
        return {
          id: p.id,
          full_name: p.full_name,
          member_code: p.member_code || '',
          due_amount: dueAmt,
          due_months: dueMonths,
        }
      })
      .filter((x: any) => x.due_amount > 0)
      .sort((a: any, b: any) => b.due_amount - a.due_amount)
      .slice(0, 15)

    authorizedDirectory = {
      members: ppl.map((p: any) => ({
        id: p.id,
        full_name: p.full_name,
        member_code: p.member_code || '',
        role: p.role || 'member',
      })),
      topDueMembers,
    }
  }

  return {
    orgName: settings?.org_name || 'মানবসেবা ফাউন্ডেশন',
    slogan: settings?.slogan || 'মানুষের পাশে, মানবতার পাশে',
    hotline: settings?.hotline || '',
    bankDetails: settings?.bank_details || '',
    activeTab,
    currentDate: now.toLocaleDateString('en-CA'),
    currentYear: cy,
    currentMonth: cm,
    defaultMonthlyFee: Number(settings?.monthly_fee || 0),
    userRole: role,
    isAuthenticated: !!user,
    isMember,
    memberProfile,
    funds,
    projects,
    recentNotices,
    financeSummary: {
      scope: canViewAllFinance ? 'full_authorized' : 'public_aggregate',
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      thisMonthIncome: thisMonthDon + thisMonthFees,
      thisMonthExpense: thisMonthExp,
      incomeByCategory: canViewAllFinance ? incomeByCategory : undefined,
      expenseByCategory: canViewAllFinance ? expenseByCategory : undefined,
    },
    authorizedDirectory,
    knowledgeDocs: knowledgeDocs.map((k: any) => ({
      title: k.title,
      category: k.category,
      content: k.content,
    })),
  }
}
