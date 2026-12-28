import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, Link2, ShieldAlert } from 'lucide-react'
import { logAudit } from './aiService'

export default function AccountLinkCard({ supabase, user, member, onLinked }: any) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState(user?.email || '')
  const [requests, setRequests] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [openingBalances, setOpeningBalances] = useState<any[]>([])
  const [extraContribs, setExtraContribs] = useState<any[]>([])

  async function load() {
    if (!user) return
    try {
      const { data: reqs } = await supabase
        .from('member_account_links')
        .select('*')
        .eq('auth_user_id', user.id)
        .order('created_at', { ascending: false })
      setRequests(reqs || [])
    } catch {}

    if (member?.id) {
      try {
        const [ob, mc] = await Promise.all([
          supabase.from('member_opening_balances').select('*').eq('member_id', member.id),
          supabase
            .from('monthly_member_contributions')
            .select('*')
            .eq('member_id', member.id)
            .order('contribution_year', { ascending: false }),
        ])
        if (!ob.error) setOpeningBalances(ob.data || [])
        if (!mc.error) setExtraContribs(mc.data || [])
      } catch {}
    }
  }

  useEffect(() => {
    load()
  }, [user?.id, member?.id])

  async function submitLink(e: any) {
    e.preventDefault()
    if (!code.trim() || (!phone.trim() && !email.trim())) {
      setMsg('আপনার সদস্য কোড এবং ইমেইল বা ফোন নম্বর দিন।')
      return
    }
    setBusy(true)
    setMsg('')
    try {
      const { data, error } = await supabase
        .from('member_account_links')
        .insert({
          auth_user_id: user.id,
          email: email.trim() || user?.email || null,
          phone: phone.trim() || null,
          requested_member_code: code.trim().toUpperCase(),
          requested_name: name.trim() || null,
          status: 'pending',
        })
        .select()
        .maybeSingle()

      if (error) {
        setMsg('অনুরোধ পাঠানো যায়নি: ' + error.message)
      } else {
        await logAudit({
          supabase,
          user,
          member,
          action: 'request_member_account_link',
          entityTable: 'member_account_links',
          entityId: data?.id,
          afterData: { requested_member_code: code.trim().toUpperCase() },
          source: 'member_dashboard',
        })
        setMsg('অ্যাকাউন্ট লিংকের অনুরোধ জমা হয়েছে! অ্যাডমিন যাচাই করে অনুমোদন করলে আপনার পূর্বের হিসাব যুক্ত হবে।')
        setCode('')
        setPhone('')
        load()
        onLinked?.()
      }
    } finally {
      setBusy(false)
    }
  }

  if (!user) return null

  return (
    <div className="space-y-3">
      {/* If member is already linked, display historical opening balances & partial contributions if any */}
      {member && (openingBalances.length > 0 || extraContribs.length > 0) && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2 border border-slate-200">
          <h3 className="font-bold text-sm text-[var(--prem-primary)]">পূর্বের ও আংশিক মাসিক চাঁদার রেকর্ড</h3>
          {openingBalances.map((ob: any) => (
            <div key={ob.id} className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
              <div className="flex justify-between font-bold">
                <span>পূর্বের সংক্ষিপ্ত জের ({ob.as_of_date})</span>
                <span className="text-[var(--prem-primary)]">
                  জমা: ৳{Number(ob.total_historical_paid || 0).toLocaleString('bn-BD')}
                </span>
              </div>
              {Number(ob.total_historical_due || 0) > 0 && (
                <p className="text-rose-600 font-semibold">
                  পূর্বের বকেয়া: ৳{Number(ob.total_historical_due).toLocaleString('bn-BD')}
                </p>
              )}
              {ob.historical_months_summary && (
                <p className="text-gray-600">{ob.historical_months_summary}</p>
              )}
            </div>
          ))}
          {extraContribs.length > 0 && (
            <div className="divide-y text-xs">
              {extraContribs.slice(0, 12).map((c: any) => (
                <div key={c.id} className="py-1.5 flex justify-between gap-2">
                  <span>
                    {c.contribution_year}-{String(c.contribution_month).padStart(2, '0')} ({c.payment_method || 'জমা'})
                  </span>
                  <span className="font-semibold tabular-nums">
                    জমা ৳{Number(c.paid_amount || 0).toLocaleString('bn-BD')} / নির্ধারিত ৳
                    {Number(c.expected_amount || 0).toLocaleString('bn-BD')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Account linking card when logged-in user is not yet attached to a member profile */}
      {!member && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3 border border-amber-200">
          <div className="flex items-start gap-2">
            <Link2 size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-sm">পুরোনো সদস্য অ্যাকাউন্ট লিংক করুন</h3>
              <p className="text-xs text-gray-500">
                আপনি যদি ফাউন্ডেশনের পূর্বের সদস্য হয়ে থাকেন, তাহলে আপনার সদস্য কোড ও যাচাই তথ্য দিন। অ্যাডমিন অনুমোদনের পর আপনার সব পূর্বের হিসাব দেখা যাবে।
              </p>
            </div>
          </div>

          {requests.length > 0 && (
            <div className="space-y-1.5">
              {requests.map((r: any) => (
                <div
                  key={r.id}
                  className="rounded-xl p-2.5 text-xs flex items-center justify-between gap-2 bg-gray-50 border"
                >
                  <div>
                    <p className="font-bold">কোড: {r.requested_member_code}</p>
                    <p className="text-gray-500">{r.phone || r.email}</p>
                  </div>
                  <span
                    className={
                      'inline-flex items-center gap-1 font-bold px-2 py-1 rounded-full ' +
                      (r.status === 'approved'
                        ? 'bg-slate-100 text-[var(--prem-primary)]'
                        : r.status === 'rejected'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700')
                    }
                  >
                    {r.status === 'approved' ? (
                      <CheckCircle2 size={12} />
                    ) : r.status === 'rejected' ? (
                      <ShieldAlert size={12} />
                    ) : (
                      <Clock size={12} />
                    )}
                    {r.status === 'approved'
                      ? 'অনুমোদিত'
                      : r.status === 'rejected'
                        ? 'প্রত্যাখ্যাত'
                        : 'অপেক্ষমাণ'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submitLink} className="space-y-2">
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              placeholder="সদস্য কোড * (যেমন: MSF-1001)"
              value={code}
              onChange={e => setCode(e.target.value)}
            />
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              placeholder="পূর্ণ নাম"
              value={name}
              onChange={e => setName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                placeholder="ফোন নম্বর *"
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />
              <input
                type="email"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                placeholder="ইমেইল"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-green-700 text-white font-semibold rounded-lg py-2.5 text-sm disabled:opacity-50"
            >
              {busy ? 'পাঠানো হচ্ছে...' : 'লিংক অনুরোধ পাঠান'}
            </button>
          </form>
          {msg && <p className="text-xs text-center text-[var(--prem-primary)] font-medium">{msg}</p>}
        </div>
      )}
    </div>
  )
}
