import { useEffect, useState } from 'react'
import { BarChart3, BookOpenCheck, FileText, History, Users } from 'lucide-react'
import { can } from '../roles'
import { fmtDT } from '../time'
import AiReportsDashboard from './AiReportsDashboard'
import HandwrittenReader from './HandwrittenReader'
import LegacyImport from './LegacyImport'

export default function AiHubPage({ supabase, settings, member, user }: any) {
  const isMember = !!member && member.is_active !== false
  const isAdmin = isMember && can(member, '*')
  const canEditFinance = isMember && (isAdmin || can(member, 'edit_finance'))
  const canManageMembers = isMember && (isAdmin || can(member, 'manage_members'))
  const canAudit =
    isMember &&
    (canEditFinance ||
      canManageMembers ||
      ['president', 'general_secretary', 'cashier', 'admin'].includes(member.role))

  const tabs = [
    { id: 'reports', label: 'আর্থিক রিপোর্ট', icon: BarChart3, show: true },
    { id: 'vision', label: 'হাতে লেখা খাতা AI', icon: BookOpenCheck, show: canEditFinance || isAdmin },
    {
      id: 'legacy',
      label: 'পুরোনো সদস্য ও লিংক',
      icon: Users,
      show: canManageMembers || canEditFinance || isAdmin,
    },
    { id: 'audit', label: 'জ্ঞানভাণ্ডার ও লগ', icon: History, show: canAudit },
  ].filter(t => t.show)

  const [sec, setSec] = useState(tabs[0]?.id || 'reports')
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-200/70">
        <p className="text-xs font-bold text-emerald-700">মানবসেবা AI ব্যবস্থাপনা হাব</p>
        <h2 className="text-lg font-bold">হিসাব বিশ্লেষণ, খাতা স্ক্যান ও সদস্য ইম্পোর্ট</h2>
        <p className="text-xs text-gray-500">
          নিচের চ্যাট আইকন থেকে সরাসরি প্রশ্ন করতে পারেন অথবা এখান থেকে খাতা স্ক্যান, ৫০+ সদস্য ইম্পোর্ট এবং পূর্ণাঙ্গ রিপোর্ট ব্যবহার করুন।
        </p>

        <div className="flex gap-2 overflow-x-auto pt-3">
          {tabs.map(t => {
            const Icon = t.icon
            const active = sec === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSec(t.id)}
                className={
                  'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ' +
                  (active ? 'bg-emerald-700 text-white' : 'bg-gray-100 text-gray-700 border')
                }
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {sec === 'reports' && (
        <AiReportsDashboard
          key={'rep-' + refreshKey}
          supabase={supabase}
          settings={settings}
          member={member}
          user={user}
        />
      )}

      {sec === 'vision' && (canEditFinance || isAdmin) && (
        <HandwrittenReader
          supabase={supabase}
          member={member}
          user={user}
          onSaved={() => setRefreshKey(k => k + 1)}
        />
      )}

      {sec === 'legacy' && (canManageMembers || canEditFinance || isAdmin) && (
        <LegacyImport
          supabase={supabase}
          member={member}
          user={user}
          onSaved={() => setRefreshKey(k => k + 1)}
        />
      )}

      {sec === 'audit' && canAudit && (
        <KnowledgeAndAudit supabase={supabase} member={member} isAdmin={isAdmin} />
      )}
    </div>
  )
}

function KnowledgeAndAudit({ supabase, member, isAdmin }: any) {
  const [docs, setDocs] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [msg, setMsg] = useState('')

  async function load() {
    const [dRes, lRes] = await Promise.all([
      supabase.from('ai_knowledge_documents').select('*').order('created_at', { ascending: false }),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(30),
    ])
    if (!dRes.error) setDocs(dRes.data || [])
    if (!lRes.error) setLogs(lRes.data || [])
  }

  useEffect(() => {
    load()
  }, [])

  async function addDoc(e: any) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    const { error } = await supabase.from('ai_knowledge_documents').insert({
      title: title.trim(),
      category: 'foundation_rule',
      content: content.trim(),
      is_public: isPublic,
      updated_by: member?.id || null,
    })
    if (error) {
      setMsg('সংরক্ষণ ব্যর্থ: ' + error.message)
      return
    }
    setTitle('')
    setContent('')
    setMsg('AI জ্ঞানভাণ্ডারে নতুন তথ্য যোগ হয়েছে।')
    load()
  }

  async function deleteDoc(id: string) {
    await supabase.from('ai_knowledge_documents').delete().eq('id', id)
    load()
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
        <h3 className="font-bold text-sm flex items-center gap-1.5">
          <FileText size={16} className="text-emerald-700" />
          <span>ফাউন্ডেশন নীতিমালা ও AI জ্ঞানভাণ্ডার ({docs.length}টি)</span>
        </h3>
        <p className="text-xs text-gray-500">
          ফাউন্ডেশনের নিয়মকানুন, চাঁদার নীতি বা প্রকল্প গাইড এখানে যোগ করলে মানবসেবা AI তা অনুসরণ করে উত্তর দেবে।
        </p>

        {isAdmin && (
          <form onSubmit={addDoc} className="space-y-2 border-t pt-3">
            <input
              className="w-full border rounded-xl px-3 py-2 text-xs bg-white"
              placeholder="শিরোনাম (যেমন: মাসিক চাঁদা ও বকেয়া নীতি)"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
            <textarea
              rows={3}
              className="w-full border rounded-xl px-3 py-2 text-xs bg-white"
              placeholder="বিস্তারিত নিয়ম বা তথ্য লিখুন..."
              value={content}
              onChange={e => setContent(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={e => setIsPublic(e.target.checked)}
              />
              <span>সকল ভিজিটর ও সদস্যের জন্য প্রযোজ্য</span>
            </label>
            <button
              type="submit"
              className="bg-emerald-700 text-white font-bold rounded-xl px-4 py-2 text-xs"
            >
              জ্ঞানভাণ্ডারে যোগ করুন
            </button>
          </form>
        )}
        {msg && <p className="text-xs text-emerald-700 font-semibold">{msg}</p>}

        <div className="space-y-2">
          {docs.map(d => (
            <div key={d.id} className="rounded-xl border p-3 text-xs space-y-1 bg-gray-50">
              <div className="flex justify-between gap-2">
                <b>{d.title}</b>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteDoc(d.id)}
                    className="text-rose-600 underline"
                  >
                    মুছুন
                  </button>
                )}
              </div>
              <p className="text-gray-600 whitespace-pre-wrap">{d.content}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <h3 className="font-bold text-sm">অডিট লগ (সর্বশেষ পরিবর্তনসমূহ)</h3>
        {logs.length === 0 ? (
          <p className="text-xs text-gray-500">এখনও কোনো অডিট লগ নেই।</p>
        ) : (
          <div className="divide-y text-xs">
            {logs.map(l => (
              <div key={l.id} className="py-2 flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    {l.action} · {l.entity_table}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {l.actor_name || 'System'} ({l.actor_role || '-'}) · উৎস: {l.source}
                  </p>
                </div>
                <span className="text-[10px] text-gray-400 shrink-0">{fmtDT(l.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
