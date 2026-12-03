import React, { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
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
  cleanAiErrorMessage,
  createConversation,
  deleteAllConversations,
  deleteConversation,
  deleteSingleMessage,
  executeConfirmedAction,
  loadConversations,
  loadMessages,
  saveMessage,
  sendAiChat,
} from './aiService'
import type { ActionProposal, AiConversation, AiMessage } from './types'
import type { Tab } from '../menu'
import { isSoundEnabled, playSound, setSoundEnabled, subscribeSound } from '../sound'
import { isUserFeatureOn, setUserFeaturePref, subscribeUserFeatures } from '../features'
import { fmtDT } from '../time'

const POS_KEY = 'manobseba-ai-btn-pos-v1'
const ORB_SIZE = 64
const ORB_MARGIN = 14

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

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
          <stop offset="55%" stopColor="#AF50FF" />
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

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>
  })
}

function FormattedAiReply({ text }: { text: string }) {
  // Break accidental inline numbered items (e.g. "। ২. " or ". 2. ") onto clean new lines
  const normalized = (text || '')
    .replace(/\r\n/g, '\n')
    .replace(/([।.?!:])\s+([০-৯0-9]{1,2}\.\s+)/g, '$1\n$2')
    .trim()

  const lines = normalized.split('\n')

  return (
    <div className="space-y-1.5 text-[13.5px] leading-[1.6]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim()
        if (!line) return <div key={idx} className="h-1" />

        // Markdown heading
        const headingMatch = line.match(/^#{1,3}\s+(.+)$/)
        if (headingMatch) {
          return (
            <p key={idx} className="font-bold text-emerald-800 dark:text-emerald-300 pt-1">
              {renderInlineBold(headingMatch[1])}
            </p>
          )
        }

        // Bullet item (- , * , • )
        const bulletMatch = line.match(/^[-*•]\s+(.+)$/)
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
              <div className="flex-1 min-w-0">{renderInlineBold(bulletMatch[1])}</div>
            </div>
          )
        }

        // Numbered item (১. , 1. )
        const numMatch = line.match(/^([০-৯0-9]{1,2}\.)\s+(.+)$/)
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-0.5 pt-0.5">
              <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                {numMatch[1]}
              </span>
              <div className="flex-1 min-w-0">{renderInlineBold(numMatch[2])}</div>
            </div>
          )
        }

        return (
          <p key={idx} className="break-words">
            {renderInlineBold(line)}
          </p>
        )
      })}
    </div>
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
  const accent = settings?.theme_color || '#AF50FF'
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

  const orbRef = useRef<HTMLButtonElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [soundOn, setSoundOn] = useState(isSoundEnabled)

  const getDockedX = (side: 'left' | 'right') => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 400
    return side === 'right' ? Math.max(8, vw - ORB_SIZE - ORB_MARGIN) : ORB_MARGIN
  }
  const clampYVal = (y: number) => {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 700
    return Math.min(Math.max(72, y), Math.max(88, vh - 104))
  }

  // Spring physics engine state (runs at 60fps outside React re-renders)
  const springRef = useRef<{
    x: number
    y: number
    vx: number
    vy: number
    tx: number
    ty: number
    rafId: number
    dragging: boolean
  }>({
    x: getDockedX(pos.side),
    y: clampYVal(pos.y),
    vx: 0,
    vy: 0,
    tx: getDockedX(pos.side),
    ty: clampYVal(pos.y),
    rafId: 0,
    dragging: false,
  })

  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    origX: number
    origY: number
    lastX: number
    lastY: number
    lastT: number
    vx: number
    vy: number
    maxTravel: number
    moved: boolean
  } | null>(null)
  const suppressClickUntilRef = useRef(0)

  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [panelMounted, setPanelMounted] = useState(false)
  const [drawer, setDrawer] = useState<'none' | 'history' | 'settings'>('none')
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [aiReady, setAiReady] = useState<boolean | null>(null)
  const [aiKeyCount, setAiKeyCount] = useState<number>(0)

  const [convs, setConvs] = useState<AiConversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)
  const [errMsg, setErrMsg] = useState('')
  const [confirmClearCurrent, setConfirmClearCurrent] = useState(false)
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [tickerOn, setTickerOn] = useState(() => isUserFeatureOn('notice_ticker'))

  // Attachment & Voice states
  const [attachedImg, setAttachedImg] = useState<{ base64: string; mimeType: string; name: string } | null>(null)
  const [listening, setListening] = useState(false)
  const [voiceSpeak, setVoiceSpeak] = useState(false)
  const [prefLang, setPrefLang] = useState<'auto' | 'bn' | 'en'>('auto')

  const panelRef = useRef<HTMLDivElement>(null)
  const panelSpringRef = useRef<{ p: number; v: number; target: number; rafId: number }>({
    p: 0,
    v: 0,
    target: 0,
    rafId: 0,
  })
  const dragCleanupRef = useRef<(() => void) | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  function applyOrbTransform(x: number, y: number, scale = 1) {
    const el = orbRef.current
    if (!el) return
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${scale !== 1 ? ` scale(${scale})` : ''}`
  }

  function applyPanelSpringVisual(p: number) {
    const el = panelRef.current
    if (!el) return
    const clampedOp = Math.max(0, Math.min(1, p))
    const scale = 0.86 + 0.14 * p
    const ty = (1 - p) * 34
    el.style.opacity = clampedOp.toFixed(3)
    el.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`
  }

  function runSpringTo(tx: number, ty: number, initVx = 0, initVy = 0) {
    const sp = springRef.current
    if (sp.rafId) {
      cancelAnimationFrame(sp.rafId)
      sp.rafId = 0
    }
    sp.tx = tx
    sp.ty = ty
    sp.vx = initVx
    sp.vy = initVy

    if (prefersReducedMotion()) {
      sp.x = tx
      sp.y = ty
      sp.vx = 0
      sp.vy = 0
      applyOrbTransform(tx, ty)
      return
    }

    const stiffness = 290
    const damping = 22
    let lastTime = performance.now()

    const step = (now: number) => {
      if (sp.dragging) {
        sp.rafId = 0
        return
      }
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000))
      lastTime = now

      const ax = (sp.tx - sp.x) * stiffness - sp.vx * damping
      const ay = (sp.ty - sp.y) * stiffness - sp.vy * damping

      sp.vx += ax * dt
      sp.vy += ay * dt
      sp.x += sp.vx * dt
      sp.y += sp.vy * dt

      applyOrbTransform(sp.x, sp.y)

      const settled =
        Math.abs(sp.tx - sp.x) < 0.35 &&
        Math.abs(sp.ty - sp.y) < 0.35 &&
        Math.abs(sp.vx) < 2 &&
        Math.abs(sp.vy) < 2

      if (settled) {
        sp.x = sp.tx
        sp.y = sp.ty
        sp.vx = 0
        sp.vy = 0
        sp.rafId = 0
        applyOrbTransform(sp.tx, sp.ty)
        return
      }
      sp.rafId = requestAnimationFrame(step)
    }
    sp.rafId = requestAnimationFrame(step)
  }

  useEffect(() => {
    const unsubSound = subscribeSound(setSoundOn)
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    checkAiHealth().then(h => setAiReady(h.ok && h.geminiConfigured))
    return () => {
      unsubSound()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  // Panel Spring Physics for BOTH Opening & Closing
  const shouldShowPanel = open && !minimized
  useEffect(() => {
    if (shouldShowPanel) {
      setPanelMounted(true)
    }
  }, [shouldShowPanel])

  useEffect(() => {
    if (!panelMounted) return
    const sp = panelSpringRef.current
    if (sp.rafId) {
      cancelAnimationFrame(sp.rafId)
      sp.rafId = 0
    }
    const target = shouldShowPanel ? 1 : 0
    sp.target = target

    if (prefersReducedMotion()) {
      sp.p = target
      sp.v = 0
      applyPanelSpringVisual(target)
      if (!shouldShowPanel) setPanelMounted(false)
      return
    }

    if (shouldShowPanel && sp.p <= 0.01) {
      sp.p = 0.02
      sp.v = 0
      applyPanelSpringVisual(sp.p)
    }

    const stiffness = shouldShowPanel ? 320 : 360
    const damping = shouldShowPanel ? 23 : 29
    let lastTime = performance.now()

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000))
      lastTime = now
      const acc = (sp.target - sp.p) * stiffness - sp.v * damping
      sp.v += acc * dt
      sp.p += sp.v * dt
      applyPanelSpringVisual(sp.p)

      const settled = Math.abs(sp.target - sp.p) < 0.006 && Math.abs(sp.v) < 0.04
      if (settled) {
        sp.p = sp.target
        sp.v = 0
        sp.rafId = 0
        applyPanelSpringVisual(sp.target)
        if (!shouldShowPanel) setPanelMounted(false)
        return
      }
      sp.rafId = requestAnimationFrame(step)
    }
    sp.rafId = requestAnimationFrame(step)

    return () => {
      if (sp.rafId) {
        cancelAnimationFrame(sp.rafId)
        sp.rafId = 0
      }
    }
  }, [shouldShowPanel, panelMounted])

  // Sync orb DOM position whenever it mounts or window resizes
  useEffect(() => {
    if (!open || minimized) {
      const tx = getDockedX(pos.side)
      const ty = clampYVal(pos.y)
      springRef.current.x = tx
      springRef.current.y = ty
      springRef.current.tx = tx
      springRef.current.ty = ty
      applyOrbTransform(tx, ty)
    }
  }, [open, minimized])

  useEffect(() => {
    const onResize = () => {
      const nextY = clampYVal(springRef.current.ty)
      const nextX = getDockedX(pos.side)
      setPos(p => ({ ...p, y: nextY }))
      runSpringTo(nextX, nextY)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (springRef.current.rafId) cancelAnimationFrame(springRef.current.rafId)
      dragCleanupRef.current?.()
    }
  }, [pos.side])

  useEffect(() => {
    return subscribeUserFeatures(() => setTickerOn(isUserFeatureOn('notice_ticker')))
  }, [])

  useEffect(() => {
    const reload = () => {
      loadConversations(supabase, user).then(list => setConvs(list))
    }
    const onHistUpd = (e: any) => {
      reload()
      const deletedId = e?.detail?.deletedId
      if (e?.detail?.clearedAll || (deletedId && deletedId === activeConvId)) {
        setActiveConvId(null)
        setMessages([])
      }
    }
    const onOpenConv = (e: any) => {
      const conv = e?.detail as AiConversation | undefined
      setMinimized(false)
      setOpen(true)
      setDrawer('none')
      if (conv?.id) {
        openConversation(conv)
      }
    }
    window.addEventListener('ai-history-updated', onHistUpd)
    window.addEventListener('open-ai-conversation', onOpenConv)
    return () => {
      window.removeEventListener('ai-history-updated', onHistUpd)
      window.removeEventListener('open-ai-conversation', onOpenConv)
    }
  }, [user?.id, activeConvId])

  useEffect(() => {
    if (open) {
      loadConversations(supabase, user).then(list => setConvs(list))
      checkAiHealth().then(h => {
        setAiReady(h.ok && h.geminiConfigured)
        setAiKeyCount(Number(h.configuredKeyCount || 0))
      })
    }
  }, [open, user?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy, open])

  // Passive window pointer drag handling with strict travel threshold + velocity-seeded spring snap
  function onBtnPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    dragCleanupRef.current?.()

    const sp = springRef.current
    if (sp.rafId) {
      cancelAnimationFrame(sp.rafId)
      sp.rafId = 0
    }
    sp.dragging = true
    const now = performance.now()
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: sp.x,
      origY: sp.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: now,
      vx: 0,
      vy: 0,
      maxTravel: 0,
      moved: false,
    }

    const onWinMove = (ev: PointerEvent) => {
      const st = dragRef.current
      if (!st || st.pointerId !== ev.pointerId) return
      const dx = ev.clientX - st.startX
      const dy = ev.clientY - st.startY
      const dist = Math.hypot(dx, dy)
      if (dist > st.maxTravel) st.maxTravel = dist

      if (!st.moved && st.maxTravel > 10) {
        st.moved = true
        setIsDragging(true)
      }

      if (st.moved) {
        const vw = window.innerWidth
        const vh = window.innerHeight
        const nx = Math.min(Math.max(8, st.origX + dx), vw - ORB_SIZE - 8)
        const ny = Math.min(Math.max(68, st.origY + dy), vh - 96)

        const tNow = performance.now()
        const dt = Math.max(0.004, (tNow - st.lastT) / 1000)
        if (dt < 0.12) {
          st.vx = Math.max(-1400, Math.min(1400, (ev.clientX - st.lastX) / dt))
          st.vy = Math.max(-1400, Math.min(1400, (ev.clientY - st.lastY) / dt))
        }
        st.lastX = ev.clientX
        st.lastY = ev.clientY
        st.lastT = tNow

        springRef.current.x = nx
        springRef.current.y = ny
        applyOrbTransform(nx, ny, 1.07)
      }
    }

    const finishPassive = (ev: PointerEvent, cancelled: boolean) => {
      const st = dragRef.current
      if (!st || st.pointerId !== ev.pointerId) return
      dragCleanupRef.current?.()
      dragCleanupRef.current = null
      dragRef.current = null
      springRef.current.dragging = false
      setIsDragging(false)

      if (cancelled || st.moved || st.maxTravel > 10) {
        suppressClickUntilRef.current = Date.now() + 280
        const vw = window.innerWidth
        const spCur = springRef.current
        const side: 'left' | 'right' = spCur.x + ORB_SIZE / 2 < vw / 2 ? 'left' : 'right'
        const targetX = getDockedX(side)
        const targetY = clampYVal(spCur.y + st.vy * 0.045)
        const next = { side, y: targetY }
        setPos(next)
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(next))
        } catch {}
        runSpringTo(targetX, targetY, st.vx * 0.45, st.vy * 0.45)
        if (!cancelled) playSound('tap')
        return
      }

      if (Date.now() < suppressClickUntilRef.current) return
      playSound('pop')
      if (minimized) {
        setMinimized(false)
        setOpen(true)
      } else {
        setOpen(o => !o)
      }
    }

    const onWinUp = (ev: PointerEvent) => finishPassive(ev, false)
    const onWinCancel = (ev: PointerEvent) => finishPassive(ev, true)

    window.addEventListener('pointermove', onWinMove, { passive: true })
    window.addEventListener('pointerup', onWinUp, { passive: true })
    window.addEventListener('pointercancel', onWinCancel, { passive: true })

    dragCleanupRef.current = () => {
      window.removeEventListener('pointermove', onWinMove)
      window.removeEventListener('pointerup', onWinUp)
      window.removeEventListener('pointercancel', onWinCancel)
    }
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
    setConfirmClearCurrent(false)
  }

  async function openConversation(c: AiConversation) {
    setActiveConvId(c.id)
    setDrawer('none')
    setConfirmClearCurrent(false)
    const msgs = await loadMessages(supabase, user, c.id)
    setMessages(msgs)
  }

  async function removeConversation(c: AiConversation, e: React.MouseEvent) {
    e.stopPropagation()
    const res = await deleteConversation(supabase, user, c.id)
    if (!res.ok) {
      playSound('error')
      setErrMsg(res.error || 'কথোপকথন মুছে ফেলা যায়নি।')
      return
    }
    playSound('delete')
    setConfirmDeleteId(null)
    setConvs(prev => prev.filter(x => x.id !== c.id))
    if (activeConvId === c.id) {
      setActiveConvId(null)
      setMessages([])
    }
  }

  async function removeCurrentConversation() {
    if (activeConvId) {
      const res = await deleteConversation(supabase, user, activeConvId)
      if (!res.ok) {
        playSound('error')
        setErrMsg(res.error || 'বর্তমান কথোপকথন মুছে ফেলা যায়নি।')
        return
      }
      setConvs(prev => prev.filter(x => x.id !== activeConvId))
    }
    setActiveConvId(null)
    setMessages([])
    setConfirmClearCurrent(false)
    playSound('delete')
  }

  async function removeAllHistory() {
    const res = await deleteAllConversations(supabase, user)
    if (!res.ok) {
      playSound('error')
      setErrMsg(res.error || 'সব চ্যাট হিস্ট্রি মুছে ফেলা যায়নি।')
      return
    }
    setConvs([])
    setActiveConvId(null)
    setMessages([])
    setConfirmClearAll(false)
    setConfirmClearCurrent(false)
    setConfirmDeleteId(null)
    playSound('delete')
  }

  async function removeOneMessage(msgId: string) {
    if (activeConvId) {
      await deleteSingleMessage(supabase, user, activeConvId, msgId)
    }
    setMessages(prev => prev.filter(m => m.id !== msgId))
    playSound('delete')
  }

  async function handleSend(overrideText?: string) {
    const text = (overrideText !== undefined ? overrideText : input).trim()
    if (!text && !attachedImg) return
    if (busy) return

    setErrMsg('')
    if (!online) {
      playSound('error')
      setErrMsg('আপনি বর্তমানে অফলাইনে আছেন। ইন্টারনেট সংযোগ চালু করুন।')
      return
    }

    playSound('send')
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
      playSound('receive')
      if (res.reply) speakText(res.reply)
    } catch (err: any) {
      playSound('error')
      const msg = cleanAiErrorMessage(
        err?.message || '',
        'AI থেকে উত্তর আনতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
      )
      setErrMsg(msg)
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
    playSound(result.ok ? 'success' : 'error')

    if (activeConvId) {
      const replyMsg = await saveMessage(supabase, user, activeConvId, {
        role: 'assistant',
        content: result.ok ? `সফল: ${result.message}` : `ব্যর্থ: ${result.message}`,
      })
      setMessages(prev => [...prev, replyMsg])
    }
  }

  async function handleCancelAction(msg: AiMessage) {
    playSound('tap')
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

  const displayName = member?.full_name || user?.email?.split('@')[0] || ''

  return (
    <>
      <style>{`
        @keyframes msai-pulse {
          0%, 100% { box-shadow: 0 8px 24px -4px rgba(8,122,67,.48), 0 0 0 0 rgba(16,185,129,.42); }
          50% { box-shadow: 0 10px 30px -2px rgba(2,132,199,.52), 0 0 0 8px rgba(16,185,129,0); }
        }
        @keyframes msai-entry {
          0% { opacity: 0; scale: 0.72; translate: 0 18px; }
          70% { opacity: 1; scale: 1.05; translate: 0 -2px; }
          100% { opacity: 1; scale: 1; translate: 0 0; }
        }
        @keyframes msai-panel-entry {
          from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.97); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        .msai-orb {
          animation: msai-entry .48s cubic-bezier(.22,1,.36,1) both, msai-pulse 3s ease-in-out .5s infinite;
          will-change: transform;
        }
        .msai-panel-enter {
          animation: msai-panel-entry .24s cubic-bezier(.16,1,.3,1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .msai-orb, .msai-panel-enter { animation: none; }
        }
      `}</style>

      {/* Always-present Spring-Physics Draggable Floating Button */}
      {(!open || minimized) && (
        <button
          ref={orbRef}
          type="button"
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: `translate3d(${springRef.current.x}px, ${springRef.current.y}px, 0)`,
            zIndex: 55,
            touchAction: 'none',
          }}
          onPointerDown={onBtnPointerDown}
          aria-label="মানবসেবা AI খুলুন বা সরান"
          className={
            'msai-orb group select-none flex flex-col items-center justify-center w-16 h-16 rounded-full bg-white dark:bg-slate-900 border border-emerald-200/80 ring-4 ring-white/60 shadow-[0_14px_30px_-10px_rgba(6,60,35,.4)] ' +
            (isDragging ? 'cursor-grabbing ring-4 ring-emerald-400/40' : 'cursor-grab hover:brightness-105')
          }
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
          className="msai-panel-enter fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-full px-3.5 py-2 shadow-xl border border-emerald-500/40 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          style={{ maxWidth: 'calc(100vw - 96px)' }}
        >
          <button
            type="button"
            onClick={() => { playSound('pop'); setMinimized(false) }}
            className="flex items-center gap-2 text-xs font-bold"
          >
            <ManobsebaLogo size={22} />
            <span className="truncate">মানবসেবা AI চ্যাট চালু আছে</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('tap')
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

      {/* Gemini-Style Full Chat Interface (Spring-Physics Open & Close) */}
      {panelMounted && (
        <div
          ref={panelRef}
          style={{ willChange: 'transform, opacity' }}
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
              'flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2.5 border-b shrink-0 ' +
              (dark ? 'bg-[#131922] border-slate-800' : 'bg-white border-slate-200')
            }
          >
            <div className="flex items-center gap-2 min-w-0">
              <ManobsebaLogo size={32} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-bold text-[13px] sm:text-sm whitespace-nowrap">মানবসেবা AI</h2>
                  <span
                    className={
                      'inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ' +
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
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {settings?.org_name || 'মানবসেবা ফাউন্ডেশন'} · স্মার্ট সহকারী
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {(messages.length > 0 || activeConvId) && (
                confirmClearCurrent ? (
                  <div className="flex items-center gap-1 mr-1 text-[11px] bg-rose-500/10 border border-rose-500/30 rounded-full px-2 py-0.5">
                    <span className="text-rose-600 font-semibold">মুছবেন?</span>
                    <button
                      type="button"
                      onClick={removeCurrentConversation}
                      className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-bold"
                    >
                      হ্যাঁ
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearCurrent(false)}
                      className="px-1.5 py-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold"
                    >
                      না
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => { playSound('tap'); setConfirmClearCurrent(true) }}
                    title="চ্যাট ডিলিট"
                    aria-label="চ্যাট ডিলিট"
                    className="h-8 px-2 rounded-full flex items-center gap-1 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 text-[11px] font-bold"
                  >
                    <Trash2 size={14} />
                    <span className="hidden sm:inline">চ্যাট ডিলিট</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => { playSound('tap'); startNewChat() }}
                title="নতুন চ্যাট"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Plus size={17} />
              </button>
              <button
                type="button"
                onClick={() => { playSound('tap'); setDrawer(d => (d === 'history' ? 'none' : 'history')) }}
                title="চ্যাট হিস্ট্রি"
                className={
                  'w-8 h-8 rounded-full flex items-center justify-center ' +
                  (drawer === 'history'
                    ? 'bg-emerald-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800')
                }
              >
                <History size={17} />
              </button>
              <button
                type="button"
                onClick={() => { playSound('tap'); setDrawer(d => (d === 'settings' ? 'none' : 'settings')) }}
                title="সেটিংস"
                className={
                  'w-8 h-8 rounded-full flex items-center justify-center ' +
                  (drawer === 'settings'
                    ? 'bg-emerald-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800')
                }
              >
                <Settings size={17} />
              </button>
              <button
                type="button"
                onClick={() => { playSound('pop'); setMinimized(true) }}
                title="ছোট করুন"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Minimize2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => { playSound('pop'); setOpen(false) }}
                title="বন্ধ করুন"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600"
              >
                <X size={17} />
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
                'border-b max-h-72 overflow-y-auto p-3 space-y-2 shrink-0 ' +
                (dark ? 'bg-[#121822] border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  চ্যাট হিস্ট্রি ({convs.length}টি)
                </p>
                <div className="flex items-center gap-2.5">
                  {convs.length > 0 && (
                    confirmClearAll ? (
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <span className="text-rose-600 font-semibold">সব মুছবেন?</span>
                        <button
                          type="button"
                          onClick={removeAllHistory}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold"
                        >
                          হ্যাঁ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="px-2 py-0.5 rounded border font-semibold"
                        >
                          না
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { playSound('tap'); setConfirmClearAll(true) }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                      >
                        <Trash2 size={12} />
                        <span>সব মুছুন</span>
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="text-xs font-semibold text-emerald-600 hover:underline"
                  >
                    + নতুন চ্যাট
                  </button>
                </div>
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
                        : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800')
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.title}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {fmtDT(c.updated_at || c.created_at)}
                      </p>
                    </div>
                    {confirmDeleteId === c.id ? (
                      <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={e => removeConversation(c, e)}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                        >
                          মুছুন
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setConfirmDeleteId(null) }}
                          className="px-2 py-1 rounded-lg border text-[10px]"
                        >
                          বাতিল
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          playSound('tap')
                          setConfirmDeleteId(c.id)
                        }}
                        className="inline-flex items-center gap-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-2 py-1 rounded-lg shrink-0 text-[10px] font-bold"
                        aria-label="চ্যাট ডিলিট"
                      >
                        <Trash2 size={13} />
                        <span>চ্যাট ডিলিট</span>
                      </button>
                    )}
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
                <span>অ্যাপ ও AI সাউন্ড ইফেক্ট</span>
                <button
                  type="button"
                  onClick={() => setSoundEnabled(!soundOn)}
                  className={
                    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold ' +
                    (soundOn
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200')
                  }
                >
                  {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  <span>{soundOn ? 'চালু' : 'বন্ধ'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span>AI উত্তর ভয়েস (বাংলা/ইংরেজি পড়া)</span>
                <button
                  type="button"
                  onClick={() => { playSound('toggle'); setVoiceSpeak(v => !v) }}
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
              <div className="flex items-center justify-between">
                <span>নোটিশ টিকার (টিঙ্কার)</span>
                <button
                  type="button"
                  onClick={() => setUserFeaturePref('notice_ticker', !tickerOn)}
                  className={
                    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold ' +
                    (tickerOn
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200')
                  }
                >
                  <span>{tickerOn ? 'চালু' : 'বন্ধ'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>সার্ভার AI ইঞ্জিন:</span>
                <span className={aiReady ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                  {aiReady === null
                    ? 'যাচাই হচ্ছে...'
                    : aiReady
                      ? aiKeyCount > 1
                        ? `Gemini 4 Hydrogen (${aiKeyCount.toLocaleString('bn-BD')}টি কী অটো-রোটেশন)`
                        : 'Gemini 4 Hydrogen (+ 3.1 Flash Lite)'
                      : 'GEMINI_API_KEY প্রয়োজন'}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">ভাসমান AI বাটন বন্ধ রাখতে চান?</span>
                <button
                  type="button"
                  onClick={() => setUserFeaturePref('ai_assistant', false)}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  বাটন লুকান
                </button>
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
                  className={'group flex flex-col ' + (m.role === 'user' ? 'items-end' : 'items-start')}
                >
                  <div
                    className={
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ' +
                      (m.role === 'user'
                        ? 'text-white rounded-br-sm whitespace-pre-wrap'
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
                    {m.role === 'assistant' ? (
                      <FormattedAiReply text={cleanAiErrorMessage(m.content)} />
                    ) : (
                      m.content
                    )}
                    <div className="flex justify-end mt-1 opacity-55 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => removeOneMessage(m.id)}
                        title="বার্তাটি মুছুন"
                        aria-label="বার্তাটি মুছুন"
                        className="p-0.5 rounded hover:bg-black/10"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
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
              <div className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 max-h-24 overflow-y-auto">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <p className="leading-snug break-words">{errMsg}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setErrMsg('')}
                  aria-label="ত্রুটি বার্তা বন্ধ করুন"
                  className="p-0.5 rounded-full hover:bg-rose-200/60 dark:hover:bg-rose-900/50 shrink-0"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {attachedImg && (
              <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-xs">
                <span className="truncate font-medium">ছবি যুক্ত: {attachedImg.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedImg(null)}
                  className="text-rose-500 p-1 rounded-full hover:bg-rose-500/10"
                  aria-label="ছবি সরান"
                >
                  <X size={14} />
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
