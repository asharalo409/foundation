import { useEffect, useState } from 'react'
import {
  BarChart3,
  BookOpenCheck,
  FileText,
  History,
  MessageSquare,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { can } from '../roles'
import { fmtDT } from '../time'
import { playSound } from '../sound'
import { setUserFeaturePref } from '../features'
import {
  deleteAllConversations,
  deleteConversation,
  loadConversations,
  loadMessages,
} from './aiService'
import type { AiConversation, AiMessage } from './types'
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
    { id: 'history', label: 'চ্যাট হিস্ট্রি', icon: History, show: true },
    { id: 'vision', label: 'হাতে লেখা খাতা AI', icon: BookOpenCheck, show: canEditFinance || isAdmin },
    {
      id: 'legacy',
      label: 'পুরোনো সদস্য ও লিংক',
      icon: Users,
      show: canManageMembers || canEditFinance || isAdmin,
    },
    { id: 'audit', label: 'জ্ঞানভাণ্ডার ও লগ', icon: ShieldCheck, show: canAudit },
  ].filter(t => t.show)

  const [sec, setSec] = useState(tabs[0]?.id || 'reports')
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
        <p className="text-xs font-bold text-[var(--prem-primary)]">মানবসেবা AI ব্যবস্থাপনা হাব</p>
        <h2 className="text-lg font-bold">হিসাব বিশ্লেষণ, চ্যাট হিস্ট্রি ও খাতা স্ক্যান</h2>
        <p className="text-xs text-gray-500">
          নিচের চ্যাট আইকন থেকে সরাসরি প্রশ্ন করতে পারেন অথবা এখান থেকে পূর্বের চ্যাট হিস্ট্রি পরিচালনা, খাতা স্ক্যান ও পূর্ণাঙ্গ রিপোর্ট দেখুন।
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
                  (active ? 'bg-[var(--prem-primary)] text-white' : 'bg-gray-100 text-gray-700 border')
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

      {sec === 'history' && <ChatHistoryManager supabase={supabase} user={user} />}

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

function ChatHistoryManager({ supabase, user }: { supabase: any; user: any }) {
  const [convs, setConvs] = useState<AiConversation[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<AiMessage[]>([])
  const [msgsLoading, setMsgsLoading] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function refresh() {
    setLoading(true)
    const list = await loadConversations(supabase, user)
    setConvs(list)
    setLoading(false)
  }

  useEffect(() => {
    refresh()
    const onHist = () => refresh()
    window.addEventListener('ai-history-updated', onHist)
    return () => window.removeEventListener('ai-history-updated', onHist)
  }, [user?.id])

  async function openPreview(c: AiConversation) {
    if (selectedId === c.id) {
      setSelectedId(null)
      setMsgs([])
      return
    }
    setSelectedId(c.id)
    setMsgsLoading(true)
    const list = await loadMessages(supabase, user, c.id)
    setMsgs(list)
    setMsgsLoading(false)
  }

  function openInAssistant(c?: AiConversation) {
    setUserFeaturePref('ai_assistant', true)
    playSound('pop')
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('open-ai-conversation', { detail: c || null }))
    }, 30)
  }

  async function handleDeleteOne(c: AiConversation) {
    setBusyId(c.id)
    setStatusMsg(null)
    const res = await deleteConversation(supabase, user, c.id)
    setBusyId(null)
    if (!res.ok) {
      playSound('error')
      setStatusMsg({ ok: false, text: res.error || 'চ্যাট সেশন মুছে ফেলা যায়নি।' })
      return
    }
    playSound('delete')
    setConfirmDeleteId(null)
    setConvs(prev => prev.filter(x => x.id !== c.id))
    if (selectedId === c.id) {
      setSelectedId(null)
      setMsgs([])
    }
    setStatusMsg({ ok: true, text: 'চ্যাট সেশনটি সফলভাবে মুছে ফেলা হয়েছে।' })
  }

  async function handleClearAll() {
    setBusyId('all')
    setStatusMsg(null)
    const res = await deleteAllConversations(supabase, user)
    setBusyId(null)
    if (!res.ok) {
      playSound('error')
      setStatusMsg({ ok: false, text: res.error || 'সব হিস্ট্রি মুছে ফেলা যায়নি।' })
      return
    }
    playSound('delete')
    setConfirmClearAll(false)
    setConfirmDeleteId(null)
    setConvs([])
    setSelectedId(null)
    setMsgs([])
    setStatusMsg({ ok: true, text: 'সকল চ্যাট হিস্ট্রি মুছে ফেলা হয়েছে।' })
  }

  const filtered = convs.filter(c => !q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm flex items-center gap-1.5">
            <History size={16} className="text-[var(--prem-primary)]" />
            <span>চ্যাট হিস্ট্রি ম্যানেজমেন্ট ({convs.length}টি সেশন)</span>
          </h3>
          <p className="text-[11px] text-gray-500">
            প্রতিটি কথোপকথন দেখুন, চ্যাট বক্সে চালু করুন অথবা প্রয়োজন না হলে স্থায়ীভাবে মুছে ফেলুন।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openInAssistant()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--prem-primary)] text-white text-xs font-bold"
          >
            <MessageSquarePlus size={14} />
            <span>নতুন চ্যাট</span>
          </button>

          {convs.length > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5 text-xs">
                <span className="text-rose-700 font-semibold">সব মুছবেন?</span>
                <button
                  type="button"
                  disabled={busyId === 'all'}
                  onClick={handleClearAll}
                  className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-bold"
                >
                  হ্যাঁ
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-0.5 rounded-lg bg-white border font-semibold"
                >
                  না
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { playSound('tap'); setConfirmClearAll(true) }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
              >
                <Trash2 size={14} />
                <span>সব মুছুন</span>
              </button>
            )
          )}
        </div>
      </div>

      {convs.length > 0 && (
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full border border-gray-300 rounded-xl pl-9 pr-3 py-2 text-xs bg-white outline-none focus:border-[var(--prem-primary)]"
            placeholder="চ্যাট শিরোনাম দিয়ে খুঁজুন..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
      )}

      {statusMsg && (
        <p
          className={
            'text-xs font-semibold px-3 py-2 rounded-xl ' +
            (statusMsg.ok ? 'bg-slate-50 text-[var(--prem-primary)]' : 'bg-rose-50 text-rose-700')
          }
        >
          {statusMsg.text}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-gray-500 text-center py-6">চ্যাট হিস্ট্রি লোড হচ্ছে...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-6 text-center space-y-2">
          <MessageSquare size={26} className="mx-auto text-gray-400" />
          <p className="text-xs font-semibold text-gray-600">
            {convs.length === 0 ? 'এখনও কোনো চ্যাট হিস্ট্রি সংরক্ষিত নেই।' : 'অনুসন্ধানের সাথে মেলে এমন কোনো চ্যাট পাওয়া যায়নি।'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(c => {
            const isSel = selectedId === c.id
            const isLocal = c.id.startsWith('local-')
            return (
              <div
                key={c.id}
                className={
                  'rounded-xl border transition overflow-hidden ' +
                  (isSel ? 'border-[var(--prem-primary)] bg-slate-50' : 'border-gray-200 bg-gray-50/70')
                }
              >
                <div className="p-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openPreview(c)}
                    className="flex-1 min-w-0 text-left space-y-0.5"
                  >
                    <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{c.title}</p>
                    <p className="text-[11px] text-gray-500">
                      {fmtDT(c.updated_at || c.created_at)} · {isLocal ? 'লোকাল স্টোরেজ' : 'ডাটাবেস'}
                    </p>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openInAssistant(c)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-bold hover:bg-slate-50"
                    >
                      খুলুন
                    </button>

                    {confirmDeleteId === c.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => handleDeleteOne(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold disabled:opacity-50"
                        >
                          {busyId === c.id ? '...' : 'নিশ্চিত'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg bg-white border text-[11px] font-semibold"
                        >
                          বাতিল
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { playSound('tap'); setConfirmDeleteId(c.id) }}
                        aria-label="চ্যাট ডিলিট"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold"
                      >
                        <Trash2 size={13} />
                        <span>চ্যাট ডিলিট</span>
                      </button>
                    )}
                  </div>
                </div>

                {isSel && (
                  <div className="border-t border-slate-200 bg-white p-3 space-y-2 max-h-64 overflow-y-auto">
                    {msgsLoading ? (
                      <p className="text-xs text-gray-500">বার্তা লোড হচ্ছে...</p>
                    ) : msgs.length === 0 ? (
                      <p className="text-xs text-gray-400">এই কথোপকথনে কোনো বার্তা নেই।</p>
                    ) : (
                      msgs.map(m => (
                        <div
                          key={m.id}
                          className={
                            'rounded-xl px-3 py-2 text-xs ' +
                            (m.role === 'user'
                              ? 'bg-[var(--prem-primary)] text-white ml-6'
                              : 'bg-gray-100 text-slate-800 mr-6')
                          }
                        >
                          <p className="text-[10px] font-bold opacity-75 mb-0.5">
                            {m.role === 'user' ? 'আপনি' : 'মানবসেবা AI'}
                          </p>
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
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
          <FileText size={16} className="text-[var(--prem-primary)]" />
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
              className="bg-[var(--prem-primary)] text-white font-bold rounded-xl px-4 py-2 text-xs"
            >
              জ্ঞানভাণ্ডারে যোগ করুন
            </button>
          </form>
        )}
        {msg && <p className="text-xs text-[var(--prem-primary)] font-semibold">{msg}</p>}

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
