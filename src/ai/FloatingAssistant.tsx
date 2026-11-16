import React, { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  FolderKanban,
  History,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react'
import { buildFoundationAiContext } from './aiContext'
import {
  checkAiHealth,
  createConversation,
  deleteConversation,
  executeConfirmedAction,
  loadConversations,
  loadMessages,
  saveMessage,
  sendAiChat,
} from './aiService'
import type { ActionProposal, AiConversation, AiMessage } from './types'
import type { Tab } from '../menu'

const POS_KEY = 'manobseba-ai-btn-pos-v1'

const SUGGESTED_PROMPTS = [
  'মানবসেবা ফাউন্ডেশন কীভাবে কাজ করে?',
  'সদস্যদের মাসিক চাঁদা কত?',
  'এই মাসে মোট কত টাকা জমা হয়েছে?',
  'কার কার চাঁদা বাকি আছে?',
  'নতুন সদস্য কীভাবে যুক্ত করবো?',
  'হাতে লেখা খাতার ছবি থেকে কীভাবে হিসাব তুলবো?',
  'চলমান প্রকল্পগুলোর অবস্থা কী?',
  'এই মাসের আয়-ব্যয় রিপোর্ট দেখাও',
]

function ManobsebaLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="msai-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="55%" stopColor="#087a43" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="url(#msai-grad)" />
      <path
        d="M20 9.5C21.7 14.3 25.7 18.3 30.5 20C25.7 21.7 21.7 25.7 20 30.5C18.3 25.7 14.3 21.7 9.5 20C14.3 18.3 18.3 14.3 20 9.5Z"
        fill="#ffffff"
      />
      <circle cx="29.5" cy="11.5" r="2.2" fill="#fde68a" />
    </svg>
  )
}

interface FloatingAssistantProps {
  supabase: any
  member: any
  user: any
  settings: any
  activeTab: Tab
  dark: boolean
  lang: string
  onNav: (tab: Tab) => void
}

export default function FloatingAssistant({
  supabase,
  member,
  user,
  settings,
  activeTab,
  dark,
  lang,
  onNav,
}: FloatingAssistantProps) {
  const accent = settings?.theme_color || '#087a43'
  const isMember = !!member && member.is_active !== false

  // Position state persisted in localStorage
  const [pos, setPos] = useState<{ side: 'left' | 'right'; y: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null')
      if (saved && (saved.side === 'left' || saved.side === 'right') && typeof saved.y === 'number') {
        return saved
      }
    } catch {}
    const h = typeof window !== 'undefined' ? window.innerHeight : 700
    return { side: 'right', y: Math.max(90, h - 164) }
  })

  // Live drag coordinates when pointer is moving
  const [dragXY, setDragXY] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    startX: number
    startY: number
    origX: number
    origY: number
    moved: boolean
  } | null>(null)

  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [drawer, setDrawer] = useState<'none' | 'history' | 'settings'>('none')
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [aiReady, setAiReady] = useState<boolean | null>(null)

  const [convs, setConvs] = useState<AiConversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)
  const [errMsg, setErrMsg] = useState('')

  // Attachment & Voice states
  const [attachedImg, setAttachedImg] = useState<{ base64: string; mimeType: string; name: string } | null>(null)
  const [listening, setListening] = useState(false)
  const [voiceSpeak, setVoiceSpeak] = useState(false)
  const [prefLang, setPrefLang] = useState<'auto' | 'bn' | 'en'>('auto')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    checkAiHealth().then(h => setAiReady(h.ok && h.geminiConfigured))
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    const clampY = () => {
      const maxY = Math.max(88, window.innerHeight - 108)
      setPos(p => ({ ...p, y: Math.min(Math.max(72, p.y), maxY) }))
    }
    clampY()
    window.addEventListener('resize', clampY)
    return () => window.removeEventListener('resize', clampY)
  }, [])

  useEffect(() => {
    if (open) {
      loadConversations(supabase, user).then(list => setConvs(list))
      checkAiHealth().then(h => setAiReady(h.ok && h.geminiConfigured))
    }
  }, [open, user?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy, open])

  // Pointer drag handling with strict click vs drag threshold
  function onBtnPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    const btnSize = 64
    const margin = 14
    const vw = window.innerWidth
    const origX = pos.side === 'right' ? vw - btnSize - margin : margin
    const origY = pos.y
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
      moved: false,
    }
  }

  function onBtnPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const st = dragRef.current
    if (!st) return
    const dx = e.clientX - st.startX
    const dy = e.clientY - st.startY
    if (!st.moved && Math.hypot(dx, dy) > 8) {
      st.moved = true
    }
    if (st.moved) {
      const btnSize = 64
      const vw = window.innerWidth
      const vh = window.innerHeight
      const nx = Math.min(Math.max(8, st.origX + dx), vw - btnSize - 8)
      const ny = Math.min(Math.max(68, st.origY + dy), vh - 96)
      setDragXY({ x: nx, y: ny })
    }
  }

  function onBtnPointerUp() {
    const st = dragRef.current
    dragRef.current = null
    if (!st) return
    if (!st.moved) {
      setDragXY(null)
      if (minimized) {
        setMinimized(false)
        setOpen(true)
      } else {
        setOpen(o => !o)
      }
      return
    }
    if (dragXY) {
      const vw = window.innerWidth
      const side: 'left' | 'right' = dragXY.x + 32 < vw / 2 ? 'left' : 'right'
      const next = { side, y: dragXY.y }
      setPos(next)
      try {
        localStorage.setItem(POS_KEY, JSON.stringify(next))
      } catch {}
    }
    setDragXY(null)
  }

  function speakText(text: string) {
    if (!voiceSpeak || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const ut = new SpeechSynthesisUtterance(text.slice(0, 500))
      ut.lang = /[\u0980-\u09FF]/.test(text) ? 'bn-BD' : 'en-US'
      window.speechSynthesis.speak(ut)
    } catch {}
  }

  function toggleVoiceInput() {
    if (listening) {
      try { recognitionRef.current?.stop() } catch {}
      setListening(false)
      return
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setErrMsg('আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে টাইপ করুন।')
      return
    }
    try {
      const rec = new SR()
      rec.lang = prefLang === 'en' ? 'en-US' : 'bn-BD'
      rec.interimResults = false
      rec.maxAlternatives = 1
      rec.onresult = (ev: any) => {
        const transcript = ev?.results?.[0]?.[0]?.transcript || ''
        if (transcript) {
          setInput(prev => (prev ? prev + ' ' + transcript : transcript))
        }
      }
      rec.onerror = () => setListening(false)
      rec.onend = () => setListening(false)
      recognitionRef.current = rec
      setListening(true)
      rec.start()
    } catch {
      setListening(false)
      setErrMsg('মাইক্রোফোন চালু করা যায়নি। অনুমতি পরীক্ষা করুন।')
    }
  }

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      const base64 = dataUrl.split(',')[1] || ''
      setAttachedImg({
        base64,
        mimeType: file.type || 'image/jpeg',
        name: file.name,
      })
    }
    reader.readAsDataURL(file)
  }

  async function startNewChat() {
    setActiveConvId(null)
    setMessages([])
    setDrawer('none')
    setErrMsg('')
  }

  async function openConversation(c: AiConversation) {
    setActiveConvId(c.id)
    setDrawer('none')
    const msgs = await loadMessages(supabase, user, c.id)
    setMessages(msgs)
  }

  async function removeConversation(c: AiConversation, e: React.MouseEvent) {
    e.stopPropagation()
    await deleteConversation(supabase, user, c.id)
    setConvs(prev => prev.filter(x => x.id !== c.id))
    if (activeConvId === c.id) {
      setActiveConvId(null)
      setMessages([])
    }
  }

  async function handleSend(overrideText?: string) {
    const text = (overrideText !== undefined ? overrideText : input).trim()
    if (!text && !attachedImg) return
    if (busy) return

    setErrMsg('')
    if (!online) {
      setErrMsg('আপনি বর্তমানে অফলাইনে আছেন। ইন্টারনেট সংযোগ চালু করুন।')
      return
    }

    const userText = text || 'এই ছবিটি বিশ্লেষণ করে তথ্য দাও।'
    const currentAttach = attachedImg
    if (overrideText === undefined) setInput('')
    setAttachedImg(null)
    setBusy(true)

    let convId = activeConvId
    if (!convId) {
      const created = await createConversation(
        supabase,
        user,
        member,
        userText,
        prefLang === 'auto' ? lang : prefLang
      )
      convId = created.id
      setActiveConvId(convId)
      setConvs(prev => [created, ...prev])
    }

    const savedUserMsg = await saveMessage(supabase, user, convId, {
      role: 'user',
      content: userText,
      attachments: currentAttach
        ? [{ name: currentAttach.name, mimeType: currentAttach.mimeType }]
        : [],
    })
    const nextHistory = [...messages, savedUserMsg]
    setMessages(nextHistory)

    try {
      const ctx = await buildFoundationAiContext({
        supabase,
        member,
        user,
        settings,
        activeTab,
      })

      const effectiveLang =
        prefLang === 'auto' ? (/^[A-Za-z0-9\s?!.,'"]+$/.test(userText) ? 'en' : 'bn') : prefLang

      const res = await sendAiChat({
        supabase,
        messages: nextHistory.map(m => ({ role: m.role, content: m.content })),
        systemContext: ctx,
        member,
        lang: effectiveLang,
        imageBase64: currentAttach?.base64 || null,
        mimeType: currentAttach?.mimeType,
      })

      const savedAssistantMsg = await saveMessage(supabase, user, convId, {
        role: 'assistant',
        content: res.reply || 'উত্তর প্রস্তুত করা যায়নি।',
        action_preview: res.hasActionProposal && res.actionProposal ? res.actionProposal : null,
      })
      savedAssistantMsg.suggestedFollowUps = res.suggestedFollowUps || []
      if (savedAssistantMsg.action_preview) {
        savedAssistantMsg.action_status = 'pending'
      }

      setMessages(prev => [...prev, savedAssistantMsg])
      if (res.reply) speakText(res.reply)
    } catch (err: any) {
      const msg = err?.message || 'AI থেকে উত্তর আনতে সমস্যা হয়েছে।'
      setErrMsg(msg)
      const fallbackErr = await saveMessage(supabase, user, convId, {
        role: 'assistant',
        content: `দুঃখিত: ${msg}`,
      })
      setMessages(prev => [...prev, fallbackErr])
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmAction(msg: AiMessage, proposal: ActionProposal) {
    if (actionBusyId) return
    setActionBusyId(msg.id)
    const result = await executeConfirmedAction({
      supabase,
      proposal,
      member,
      user,
      conversationId: activeConvId || undefined,
    })
    setActionBusyId(null)

    setMessages(prev =>
      prev.map(m =>
        m.id === msg.id ? { ...m, action_status: result.ok ? 'executed' : 'failed' } : m
      )
    )

    if (activeConvId) {
      const replyMsg = await saveMessage(supabase, user, activeConvId, {
        role: 'assistant',
        content: result.ok ? `✓ ${result.message}` : `✕ ${result.message}`,
      })
      setMessages(prev => [...prev, replyMsg])
    }
  }

  async function handleCancelAction(msg: AiMessage) {
    setMessages(prev =>
      prev.map(m => (m.id === msg.id ? { ...m, action_status: 'cancelled' } : m))
    )
    if (activeConvId) {
      const cancelMsg = await saveMessage(supabase, user, activeConvId, {
        role: 'assistant',
        content: 'কাজটি বাতিল করা হয়েছে। কোনো তথ্য পরিবর্তন করা হয়নি।',
      })
      setMessages(prev => [...prev, cancelMsg])
    }
  }

  // Dynamic button placement style
  const btnStyle: React.CSSProperties = dragXY
    ? {
        position: 'fixed',
        left: dragXY.x,
        top: dragXY.y,
        zIndex: 55,
        touchAction: 'none',
      }
    : {
        position: 'fixed',
        top: pos.y,
        ...(pos.side === 'right' ? { right: 14 } : { left: 14 }),
        zIndex: 55,
        touchAction: 'none',
      }

  const displayName = member?.full_name || user?.email?.split('@')[0] || ''

  return (
    <>
      <style>{`
        @keyframes msai-pulse {
          0%, 100% { box-shadow: 0 8px 24px -4px rgba(8,122,67,.48), 0 0 0 0 rgba(16,185,129,.42); }
          50% { box-shadow: 0 10px 30px -2px rgba(2,132,199,.52), 0 0 0 8px rgba(16,185,129,0); }
        }
        .msai-orb { animation: msai-pulse 3s ease-in-out infinite; }
      `}</style>

      {/* Always-present Draggable Floating Button (cannot be permanently disabled) */}
      {(!open || minimized) && (
        <button
          type="button"
          style={btnStyle}
          onPointerDown={onBtnPointerDown}
          onPointerMove={onBtnPointerMove}
          onPointerUp={onBtnPointerUp}
          aria-label="মানবসেবা AI খুলুন বা সরান"
          className="msai-orb group select-none flex flex-col items-center justify-center w-16 h-16 rounded-full bg-white dark:bg-slate-900 border-2 border-emerald-500/70 shadow-2xl transition-transform active:scale-95 cursor-grab active:cursor-grabbing"
        >
          <ManobsebaLogo size={36} />
          <span className="mt-0.5 px-1.5 py-[1px] rounded-full text-[9px] font-bold leading-none bg-emerald-700 text-white whitespace-nowrap shadow">
            মানবসেবা AI
          </span>
        </button>
      )}

      {/* Minimized Quick Pill */}
      {open && minimized && (
        <div
          className="fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-full px-3.5 py-2 shadow-xl border border-emerald-500/40 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          style={{ maxWidth: 'calc(100vw - 96px)' }}
        >
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex items-center gap-2 text-xs font-bold"
          >
            <ManobsebaLogo size={22} />
            <span className="truncate">মানবসেবা AI চ্যাট চালু আছে</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMinimized(false)
              setOpen(false)
            }}
            aria-label="বন্ধ করুন"
            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Gemini-Style Full Chat Interface */}
      {open && !minimized && (
        <div
          className={
            'fixed inset-0 sm:inset-auto sm:right-5 sm:bottom-5 sm:w-[430px] sm:h-[660px] sm:max-h-[88vh] sm:rounded-3xl z-50 flex flex-col overflow-hidden shadow-2xl border ' +
            (dark
              ? 'bg-[#0d1117] text-slate-100 border-slate-700/80'
              : 'bg-[#f8fafc] text-slate-900 border-slate-200')
          }
        >
          {/* Top Bar */}
          <div
            className={
              'flex items-center justify-between gap-2 px-3.5 py-2.5 border-b shrink-0 ' +
              (dark ? 'bg-[#131922] border-slate-800' : 'bg-white border-slate-200')
            }
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ManobsebaLogo size={34} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-bold text-sm truncate">মানবসেবা AI</h2>
                  <span
                    className={
                      'inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ' +
                      (online
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400')
                    }
                  >
                    <span
                      className={
                        'w-1.5 h-1.5 rounded-full ' + (online ? 'bg-emerald-500' : 'bg-rose-500')
                      }
                    />
                    {online ? 'অনলাইন' : 'অফলাইন'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {settings?.org_name || 'মানবসেবা ফাউন্ডেশন'} · স্মার্ট সহকারী
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={startNewChat}
                title="নতুন চ্যাট"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Plus size={18} />
              </button>
              <button
                type="button"
                onClick={() => setDrawer(d => (d === 'history' ? 'none' : 'history'))}
                title="চ্যাট হিস্ট্রি"
                className={
                  'w-9 h-9 rounded-full flex items-center justify-center ' +
                  (drawer === 'history'
                    ? 'bg-emerald-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800')
                }
              >
                <History size={18} />
              </button>
              <button
                type="button"
                onClick={() => setDrawer(d => (d === 'settings' ? 'none' : 'settings'))}
                title="সেটিংস"
                className={
                  'w-9 h-9 rounded-full flex items-center justify-center ' +
                  (drawer === 'settings'
                    ? 'bg-emerald-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800')
                }
              >
                <Settings size={18} />
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title="ছোট করুন"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Minimize2 size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="বন্ধ করুন"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Quick Jump Bar to AI Hub */}
          <div
            className={
              'px-3.5 py-1.5 border-b flex items-center justify-between gap-2 text-xs shrink-0 ' +
              (dark ? 'bg-slate-900/60 border-slate-800' : 'bg-emerald-50/70 border-emerald-100')
            }
          >
            <span className="text-slate-600 dark:text-slate-300 truncate">
              {isMember
                ? 'খাতা স্ক্যান, পুরোনো সদস্য ও রিপোর্ট দেখতে:'
                : 'ফাউন্ডেশনের স্বচ্ছ হিসাব ও AI রিপোর্ট:'}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onNav('ai')
              }}
              className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
            >
              <FolderKanban size={14} />
              <span>AI হাব খুলুন</span>
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Drawer: History or Settings */}
          {drawer === 'history' && (
            <div
              className={
                'border-b max-h-64 overflow-y-auto p-3 space-y-2 shrink-0 ' +
                (dark ? 'bg-[#121822] border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500">পূর্বের কথোপকথন</p>
                <button
                  type="button"
                  onClick={startNewChat}
                  className="text-xs font-semibold text-emerald-600 hover:underline"
                >
                  + নতুন চ্যাট
                </button>
              </div>
              {convs.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">এখনও কোনো চ্যাট হিস্ট্রি নেই</p>
              ) : (
                convs.map(c => (
                  <div
                    key={c.id}
                    onClick={() => openConversation(c)}
                    className={
                      'flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer text-xs border ' +
                      (activeConvId === c.id
                        ? 'border-emerald-500 bg-emerald-500/10 font-semibold'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800')
                    }
                  >
                    <span className="truncate">{c.title}</span>
                    <button
                      type="button"
                      onClick={e => removeConversation(c, e)}
                      className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                      aria-label="মুছুন"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {drawer === 'settings' && (
            <div
              className={
                'border-b p-3.5 space-y-3 text-xs shrink-0 ' +
                (dark ? 'bg-[#121822] border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <p className="font-bold text-sm">মানবসেবা AI সেটিংস</p>
              <div className="flex items-center justify-between">
                <span>AI উত্তর ভয়েস (বাংলা/ইংরেজি পড়া)</span>
                <button
                  type="button"
                  onClick={() => setVoiceSpeak(v => !v)}
                  className={
                    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold ' +
                    (voiceSpeak
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200')
                  }
                >
                  {voiceSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  <span>{voiceSpeak ? 'চালু' : 'বন্ধ'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span>কথোপকথনের ভাষা</span>
                <div className="flex gap-1">
                  {(
                    [
                      ['auto', 'স্বয়ংক্রিয়'],
                      ['bn', 'বাংলা'],
                      ['en', 'English'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPrefLang(k)}
                      className={
                        'px-2.5 py-1 rounded-lg font-semibold ' +
                        (prefLang === k
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800')
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>সার্ভার AI ইঞ্জিন:</span>
                <span className={aiReady ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                  {aiReady === null
                    ? 'যাচাই হচ্ছে...'
                    : aiReady
                      ? 'Gemini 4 Hydrogen সংযুক্ত'
                      : 'GEMINI_API_KEY প্রয়োজন'}
                </span>
              </div>
            </div>
          )}

          {/* Main Scrollable Message Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-5 pt-2">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                    <Sparkles size={15} />
                    <span>{displayName ? `আসসালামু আলাইকুম, ${displayName}` : 'আসসালামু আলাইকুম'}</span>
                  </div>
                  <h3 className="text-xl font-bold leading-snug">
                    আজ ফাউন্ডেশনের কোন বিষয়ে সাহায্য করতে পারি?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    হিসাব-নিকাশ, সদস্যদের চাঁদা, বকেয়া, প্রকল্প, নোটিশ কিংবা হাতে লেখা খাতার ছবি সম্পর্কে প্রশ্ন করুন।
                  </p>
                </div>

                {/* 8 Suggested Prompts */}
                <div className="grid grid-cols-1 gap-2">
                  {SUGGESTED_PROMPTS.map(prompt => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className={
                        'text-left text-xs px-3.5 py-2.5 rounded-2xl border transition flex items-center justify-between gap-2 min-h-[42px] ' +
                        (dark
                          ? 'bg-[#161e29] border-slate-800 hover:border-emerald-500/60'
                          : 'bg-white border-slate-200 hover:border-emerald-500 shadow-xs')
                      }
                    >
                      <span>{prompt}</span>
                      <ChevronRight size={14} className="text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map(m => (
                <div
                  key={m.id}
                  className={'flex flex-col ' + (m.role === 'user' ? 'items-end' : 'items-start')}
                >
                  <div
                    className={
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ' +
                      (m.role === 'user'
                        ? 'text-white rounded-br-sm'
                        : dark
                          ? 'bg-[#161e29] text-slate-100 border border-slate-800 rounded-bl-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-xs')
                    }
                    style={m.role === 'user' ? { background: accent } : undefined}
                  >
                    {m.attachments && m.attachments.length > 0 && (
                      <div className="mb-1.5 text-[11px] opacity-85 flex items-center gap-1">
                        <ImagePlus size={13} />
                        <span>{m.attachments.map(a => a.name).join(', ')}</span>
                      </div>
                    )}
                    {m.content}
                  </div>

                  {/* Action Proposal Confirmation Card */}
                  {m.action_preview && (
                    <div
                      className={
                        'mt-2 w-full max-w-[92%] rounded-2xl p-3.5 border space-y-2.5 text-xs ' +
                        (dark
                          ? 'bg-emerald-950/30 border-emerald-700/50'
                          : 'bg-emerald-50 border-emerald-200')
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {m.action_preview.title || 'কাজ নিশ্চিতকরণ'}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                          {m.action_status === 'executed'
                            ? 'সংরক্ষিত'
                            : m.action_status === 'cancelled'
                              ? 'বাতিল'
                              : m.action_status === 'failed'
                                ? 'ব্যর্থ'
                                : 'অনুমোদন প্রয়োজন'}
                        </span>
                      </div>

                      <p className="text-slate-700 dark:text-slate-200">{m.action_preview.summary}</p>

                      <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-white/70 dark:bg-slate-900/60 rounded-xl p-2">
                        {m.action_preview.memberName && (
                          <div>
                            <span className="text-slate-500">সদস্য: </span>
                            <b>{m.action_preview.memberName}</b>
                          </div>
                        )}
                        {m.action_preview.donorName && !m.action_preview.memberName && (
                          <div>
                            <span className="text-slate-500">দাতা: </span>
                            <b>{m.action_preview.donorName}</b>
                          </div>
                        )}
                        {typeof m.action_preview.amount === 'number' && m.action_preview.amount > 0 && (
                          <div>
                            <span className="text-slate-500">টাকা: </span>
                            <b className="tabular-nums">৳{m.action_preview.amount.toLocaleString('bn-BD')}</b>
                          </div>
                        )}
                        {m.action_preview.category && (
                          <div>
                            <span className="text-slate-500">ক্যাটাগরি: </span>
                            <b>{m.action_preview.category}</b>
                          </div>
                        )}
                        {m.action_preview.date && (
                          <div>
                            <span className="text-slate-500">তারিখ: </span>
                            <b>{m.action_preview.date}</b>
                          </div>
                        )}
                        {m.action_preview.noticeTitle && (
                          <div className="col-span-2">
                            <span className="text-slate-500">শিরোনাম: </span>
                            <b>{m.action_preview.noticeTitle}</b>
                          </div>
                        )}
                      </div>

                      {(!m.action_status || m.action_status === 'pending') && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={actionBusyId === m.id}
                            onClick={() => handleConfirmAction(m, m.action_preview!)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 bg-emerald-700 text-white font-bold hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {actionBusyId === m.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={14} />
                            )}
                            <span>নিশ্চিত ও সংরক্ষণ</span>
                          </button>
                          <button
                            type="button"
                            disabled={actionBusyId === m.id}
                            onClick={() => handleCancelAction(m)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl py-2 px-3 border border-slate-300 dark:border-slate-700 font-semibold"
                          >
                            <XCircle size={14} />
                            <span>বাতিল</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Follow-up suggestions */}
                  {m.role === 'assistant' && m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {m.suggestedFollowUps.slice(0, 3).map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSend(q)}
                          className="text-[11px] px-2.5 py-1 rounded-full border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 size={15} className="animate-spin text-emerald-600" />
                <span>মানবসেবা AI তথ্য যাচাই করছে...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer Area */}
          <div
            className={
              'border-t p-3 space-y-2 shrink-0 ' +
              (dark ? 'bg-[#131922] border-slate-800' : 'bg-white border-slate-200')
            }
          >
            {errMsg && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 px-1">{errMsg}</p>
            )}

            {attachedImg && (
              <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-xs">
                <span className="truncate font-medium">ছবি যুক্ত: {attachedImg.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedImg(null)}
                  className="text-rose-500 font-bold"
                >
                  ✕
                </button>
              </div>
            )}

            <div
              className={
                'flex items-end gap-1.5 rounded-2xl border px-2 py-1.5 ' +
                (dark ? 'bg-[#0d1117] border-slate-700' : 'bg-slate-50 border-slate-300')
              }
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFilePick}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFilePick}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="ছবি আপলোড করুন"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0"
              >
                <ImagePlus size={18} />
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                title="ক্যামেরা দিয়ে ছবি তুলুন"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0"
              >
                <Camera size={18} />
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                placeholder="মানবসেবা AI-কে লিখুন বা বলুন..."
                className="flex-1 bg-transparent resize-none outline-none text-sm py-2 px-1 max-h-28"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                title={listening ? 'ভয়েস বন্ধ করুন' : 'ভয়েস ইনপুট'}
                className={
                  'w-9 h-9 rounded-full flex items-center justify-center shrink-0 ' +
                  (listening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'hover:bg-slate-200 dark:hover:bg-slate-800')
                }
              >
                {listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="button"
                disabled={busy || (!input.trim() && !attachedImg)}
                onClick={() => handleSend()}
                title="পাঠান"
                className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 disabled:opacity-40"
                style={{ background: accent }}
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
