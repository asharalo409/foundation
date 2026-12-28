import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangle, Megaphone, Search } from 'lucide-react'
import Pages from './pages'
import DonateBox from './DonateBox'
import Sidebar from './Sidebar'
import ProfilePanel from './ProfilePanel'
import Backdrop from './Backdrop'
import ThemeStudio from './ThemeStudio'
import Splash from './Splash'
import GlobalSearch from './GlobalSearch'
import { Ico } from './Icons'
import './Icons2'
import { useAlerts, AlertBanner, AlertsPanel } from './Notify'
import { startFx } from './fx'
import { startMotion3d } from './motion3d'
import { resolveTheme, accentOf, applyTheme } from './theme'
import { t, getLang, setLang } from './i18n'
import { setFeatures, feat, subscribeUserFeatures } from './features'
import { MENU } from './menu'
import PollFloat from './PollFloat'
import { navKeys, NAV_SHORT } from './navconf'
import type { Tab } from './menu'
import { useRoles, can, setMe } from './roles'
import { Ic } from './UI'
import { supabase } from './supabase'
import FloatingAssistant from './ai/FloatingAssistant'
import { installGlobalClickSounds, playSound } from './sound'
import AppLockScreen from './AppLockScreen'
import { getAppLockConfig, setAppLockState, subscribeAppLock } from './appLock'
import { handleSubPop } from './subnav'
import { forceUnlockScroll, scrubBodyInline } from './scrollLock'
import { initPrayerNotifications } from './notify'
import { syncNotifications, checkNoticesAndNotify, effectiveNotify } from './notifyPrefs'
import { withCache } from './cache'
import './round5.css'
import { activeSeason, seasonInfo } from './seasonal'
import { installHaptics } from './r5/haptics'
import QuickFab from './r5/fab'
import { upcomingBirthdays } from './r5/birthdays'

const PUBLIC: Tab[] = ['home', 'apply', 'login', 'islamic', 'weather', 'ai', 'calendar', 'tools', 'settings']
const read = (k: string, d: string) => {
  try { return localStorage.getItem(k) || d } catch { return d }
}
const write = (k: string, v: string) => {
  try { localStorage.setItem(k, v) } catch {}
}

// hex রঙ দুটো মেশানো (amt = প্রথম রঙের ভাগ) — নেভ বারের প্যাস্টেল টিন্টের জন্য
const mixHex = (hex: string, other: string, amt: number): string => {
  const p = (h: string): [number, number, number] => {
    const m = h.replace('#', '')
    const v = m.length === 3 ? m.split('').map(c => c + c).join('') : m
    const n = parseInt(v, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  try {
    const a = p(hex), b = p(other)
    return `rgb(${a.map((v, i) => Math.round(v * amt + b[i] * (1 - amt))).join(',')})`
  } catch { return hex }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [settings, setSettings] = useState<any>(null)
  const [user, setUser] = useState<any>(null)
  const [member, setMember] = useState<any>(null)
  const [lang, setL] = useState(getLang())
  /* নতুন ভিজিটরের ডিফল্ট: মিন্ট হালকা থিম (আগের পছন্দ localStorage-এ থাকলে সেটাই) */
  const [dark, setDark] = useState(read('dark', '0') === '1')
  const [side, setSide] = useState(false)
  const [panel, setPanel] = useState(false)
  const [studio, setStudio] = useState(false)
  const [bell, setBell] = useState(false)
  const [donate, setDonate] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [notes, setNotes] = useState<any[]>([])
  const [toast, setToast] = useState('')
  const [, setFeatTick] = useState(0)
  const [lockCfg, setLockCfg] = useState(() => {
    const initial = getAppLockConfig()
    if (initial.enabled) return { ...initial, locked: true }
    return initial
  })
  const [ui, setUiS] = useState<any>(() => {
    try { return JSON.parse(read('ui-v1', '{}')) } catch { return {} }
  })
  const pageRef = useRef<HTMLDivElement>(null)
  const tabRef = useRef<Tab>('home')
  const depth = useRef(0)
  const ovPushed = useRef(false)
  const skipPop = useRef(0)
  /* লোডের সময় বসানো পাহারা-এন্ট্রি: প্রথম ব্যাক-জেসচারেই যেন অ্যাপ
     থেকে ছিটকে বেরিয়ে না যায় — ড্রয়ার/সাব-ভিউ খোলা থাকলে আগে
     সেগুলো বন্ধ হবে; একদম মূলে পৌঁছলেই কেবল পরের ব্যাকে বেরোনো যাবে */
  const guardRef = useRef(false)
  const goRef = useRef<(k: Tab) => void>(() => {})

  useRoles(supabase)
  setFeatures(settings?.features)

  const isMemberEarly = !!member && member.is_active !== false
  const themeEditors: string[] = Array.isArray(settings?.features?.theme_editors)
    ? settings.features.theme_editors
    : []
  const canEditTheme =
    isMemberEarly &&
    (can(member, '*') || can(member, 'manage_theme') || themeEditors.includes(member.id))

  /* ব্যক্তিগত (এই ডিভাইসের) পছন্দ সবার জন্যই প্রযোজ্য; সাইট-ডিফল্ট settings থেকে আসে।
     সবার জন্য সেভ করার ক্ষমতা আগের মতোই শুধু থিম-এডিটরদের। */
  const eff = resolveTheme(ui, settings)
  const color = accentOf(eff, settings?.theme_color || '#AF50FF')
  const S = settings ? { ...settings, theme_color: color } : settings
  /* নিজের ছবি ব্যাকগ্রাউন্ড (ডিভাইস-লোকাল) থাকলে সেটাই আগে */
  const bgPhoto = read('bgphoto-v1', '')
  const bg = bgPhoto || settings?.theme_bg_url
  const season = activeSeason()
  const seasonTxt = seasonInfo(season)
  const al = useAlerts(supabase, user, settings?.logo_url)

  function setUi(v: any) {
    setUiS(v)
    write('ui-v1', JSON.stringify(v))
  }
  function loadSettings() {
    return supabase.from('settings').select('*').eq('id', 1).single()
      .then(({ data }: any) => setSettings(data))
  }

  const backStateRef = useRef({ anyOv: false, depth: 0 })
  const anyOv = side || panel || studio || bell || donate || searchOpen
  backStateRef.current = { anyOv, depth: depth.current }
  function closeAll() {
    setSide(false)
    setPanel(false)
    setStudio(false)
    setBell(false)
    setDonate(false)
    setSearchOpen(false)
  }

  function navTo(k: Tab) {
    if (ovPushed.current) {
      try { history.replaceState({ tab: k }, '') } catch {}
      ovPushed.current = false
      depth.current++
    } else if (k !== tabRef.current) {
      try { history.pushState({ tab: k }, '') } catch {}
      depth.current++
    }
    setTab(k)
  }

  useEffect(() => startFx(), [])
  useEffect(() => startMotion3d(), [])
  useEffect(() => { installHaptics() }, [])

  /* অন-স্ক্রিন কীবোর্ড খোলা থাকলে নিচের নেভ বার ও ভাসমান বাটন (AI/FAB)
     লুকিয়ে থাকে — নাহলে সেগুলো কীবোর্ডের উপরে উঠে ফর্ম ঢেকে ফেলে।
     শনাক্তকরণ দুইভাবে: কোনো লেখার ফিল্ডে ফোকাস, অথবা visualViewport
     উল্লেখযোগ্যভাবে ছোট হয়ে যাওয়া। ফোকাস পাওয়া ফিল্ডটাকে কীবোর্ডের
     উপরে দেখা যায় এমন জায়গায় স্ক্রলও করে আনা হয়। */
  useEffect(() => {
    const isField = (el: any): boolean => {
      if (!el || el === document.body || el === document.documentElement) return false
      const tag = el.tagName
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true
      if (tag === 'INPUT') {
        const t = String(el.type || 'text').toLowerCase()
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image'].includes(t)
      }
      return el.isContentEditable === true
    }
    let focusKb = false
    let vvKb = false
    const apply = () => {
      document.documentElement.classList.toggle('kb-open', focusKb || vvKb)
    }
    const onIn = (e: FocusEvent) => {
      if (!isField(e.target)) return
      focusKb = true
      apply()
      const el = e.target as HTMLElement
      /* কীবোর্ড পুরোপুরি ওঠার পর ফিল্ডটাকে মাঝামাঝি এনে দেখানো */
      setTimeout(() => {
        try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch {}
      }, 380)
    }
    const onOut = () => {
      setTimeout(() => {
        if (!isField(document.activeElement)) { focusKb = false; apply() }
      }, 140)
    }
    const vv = window.visualViewport
    const onVv = () => {
      if (!vv) return
      vvKb = window.innerHeight - vv.height > 130
      apply()
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    vv?.addEventListener('resize', onVv)
    onVv()
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
      vv?.removeEventListener('resize', onVv)
      document.documentElement.classList.remove('kb-open')
    }
  }, [])

  /* ছবি লোডে ব্লার থেকে পরিষ্কার হয়ে ওঠা (সারা অ্যাপে) */
  useEffect(() => {
    const seen = new WeakSet<HTMLImageElement>()
    const tag = (img: HTMLImageElement) => {
      if (seen.has(img)) return
      seen.add(img)
      if (img.complete && img.naturalWidth > 0) return
      img.classList.add('blur-up')
      const done = () => img.classList.add('loaded')
      img.addEventListener('load', done, { once: true })
      img.addEventListener('error', done, { once: true })
    }
    const scan = (root: ParentNode) =>
      root.querySelectorAll?.('img').forEach(n => tag(n as HTMLImageElement))
    scan(document)
    const obs = new MutationObserver(recs => {
      for (const r of recs) {
        r.addedNodes.forEach(n => {
          if (n instanceof HTMLImageElement) tag(n)
          else if (n instanceof Element) scan(n)
        })
      }
    })
    obs.observe(document.body, { childList: true, subtree: true })
    return () => obs.disconnect()
  }, [])
  useEffect(() => installGlobalClickSounds(), [])
  useEffect(() => { initPrayerNotifications() }, [])
  /* বিজ্ঞপ্তি শিডিউল (আয়াত/টুলস রিমাইন্ডার) ও সংবাদ যাচাই — settings এলেই */
  useEffect(() => { if (settings) syncNotifications(settings) }, [settings])
  useEffect(() => { if (settings && notes.length) checkNoticesAndNotify(notes, settings) }, [notes, settings])

  /* ইনস্টল করা APK-তে Android ব্যাক বাটন: সাব-ভিউ/ওভারলে আগে বন্ধ হবে,
     তারপর ইন-অ্যাপ ইতিহাসে ফিরবে; একদম মূল পেজে থাকলেই কেবল অ্যাপ বন্ধ হবে। */
  useEffect(() => {
    const plug = (window as any).Capacitor?.Plugins?.App
    if (!plug?.addListener) return
    let handle: any = null
    try {
      handle = plug.addListener('backButton', () => {
        if (backStateRef.current.anyOv) { closeAll(); return }
        if (handleSubPop()) return
        if (depth.current > 0 || guardRef.current) { history.back(); return }
        try { plug.exitApp() } catch {}
      })
    } catch {}
    return () => { try { handle?.remove?.() } catch {} }
  }, [])
  useEffect(() => {
    // Clean OAuth error query/hash parameters and stabilize mobile viewport on return
    const fixViewport = () => {
      const vp = document.querySelector('meta[name="viewport"]')
      if (vp) {
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
      }
      document.documentElement.style.maxWidth = '100%'
      /* body-তে ইনলাইন overflow-x:hidden বসাবে না — ওটা + overscroll
         মিলে WebView-তে স্ক্রল জমিয়ে দিত (scrollLock.ts দেখুন)।
         html-এ clip-ই যথেষ্ট, আর body-র পুরনো ইনলাইন স্টাইল মুছে দাও। */
      try { document.documentElement.style.overflowX = 'clip' } catch {}
      scrubBodyInline()
    }
    fixViewport()

    try {
      const searchParams = new URLSearchParams(window.location.search)
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const errDesc =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error')
      if (errDesc) {
        setToast('লগইন সম্পন্ন হয়নি: ' + decodeURIComponent(errDesc.replace(/\+/g, ' ')))
        window.history.replaceState({ tab: 'home' }, '', window.location.pathname)
      }
    } catch {}

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        const curLock = getAppLockConfig()
        if (curLock.enabled && curLock.lockOnBackground) {
          setAppLockState(true)
        }
      } else {
        fixViewport()
      }
    }
    window.addEventListener('pageshow', fixViewport)
    window.addEventListener('focus', fixViewport)
    document.addEventListener('visibilitychange', onVis)
    const unsubLock = subscribeAppLock(setLockCfg)

    return () => {
      window.removeEventListener('pageshow', fixViewport)
      window.removeEventListener('focus', fixViewport)
      document.removeEventListener('visibilitychange', onVis)
      unsubLock()
    }
  }, [])

  useEffect(() => {
    const onFeatUpd = (e: any) => {
      if (e?.detail) {
        setSettings((prev: any) => (prev ? { ...prev, features: e.detail } : prev))
      } else {
        loadSettings()
      }
    }
    const unsubUserFeat = subscribeUserFeatures(() => setFeatTick(v => v + 1))
    window.addEventListener('features-updated', onFeatUpd)
    return () => {
      unsubUserFeat()
      window.removeEventListener('features-updated', onFeatUpd)
    }
  }, [])

  /* ড্যাশবোর্ডের Mint সার্চ পিল থেকে GlobalSearch খোলার ইভেন্ট ব্রিজ */
  useEffect(() => {
    const onSearch = () => setSearchOpen(true)
    window.addEventListener('open-global-search', onSearch)
    return () => window.removeEventListener('open-global-search', onSearch)
  }, [])

  useEffect(() => {
    try {
      history.replaceState({ tab: 'home' }, '')
      /* পাহারা-এন্ট্রি: অ্যাপ খোলার পর প্রথম ব্যাক-জেসচার এই এন্ট্রিটাই
         খরচ করবে — ড্রয়ার/সাব-ভিউ খোলা থাকলে সেগুলো আগে বন্ধ হবে,
         সরাসরি অ্যাপ ছেড়ে বেরিয়ে যাবে না */
      history.pushState({ tab: 'home', guard: 1 }, '')
      guardRef.current = true
    } catch {}
    const onPop = (e: PopStateEvent) => {
      if (skipPop.current > 0) { skipPop.current--; return }
      if (ovPushed.current) {
        ovPushed.current = false
        closeAll()
        return
      }
      /* পেজের ভেতরের ড্রিল-ডাউন ভিউ খোলা থাকলে আগে সেটা বন্ধ হবে — অ্যাপ থেকে বের হবে না */
      if (handleSubPop()) {
        try { history.pushState({ tab: tabRef.current }, '') } catch {}
        guardRef.current = true
        return
      }
      if (depth.current > 0) {
        depth.current--
        setTab(((e.state && e.state.tab) || 'home') as Tab)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      /* পাহারা-এন্ট্রি খরচ হয়ে গেল, একদম মূল পেজে আছি — পরের ব্যাকে
         বেরিয়ে যাওয়া চলবে, এখন অ্যাপেই থাকছি */
      guardRef.current = false
      setTab('home')
    }
    window.addEventListener('popstate', onPop)
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'open-tab' && e.data.tab) goRef.current(e.data.tab as Tab)
    }
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => {
      window.removeEventListener('popstate', onPop)
      navigator.serviceWorker?.removeEventListener('message', onMsg)
    }
  }, [])

  /* পাহারা-এন্ট্রি একবার খরচ হয়ে গেলে, মূল ট্যাবে নতুন সাব-ভিউ খুললে
     আবার বসিয়ে দেওয়া হয় — যাতে ব্যাক-জেসচার আগে সাব-ভিউটাই বন্ধ করে */
  useEffect(() => {
    const rearm = () => {
      if (guardRef.current || depth.current > 0 || ovPushed.current) return
      try {
        history.pushState({ tab: tabRef.current, guard: 1 }, '')
        guardRef.current = true
      } catch {}
    }
    window.addEventListener('subnav-open', rearm)
    return () => window.removeEventListener('subnav-open', rearm)
  }, [])

  useEffect(() => {
    if (anyOv && !ovPushed.current) {
      try { history.pushState({ ov: 1 }, '') } catch {}
      ovPushed.current = true
    } else if (!anyOv && ovPushed.current) {
      ovPushed.current = false
      skipPop.current++
      history.back()
    }
  }, [anyOv])

  useEffect(() => {
    loadSettings()
    supabase.auth.getSession().then(({ data }: any) => setUser(data.session?.user ?? null))
    const { data: sub } = supabase.auth.onAuthStateChange((_e: any, s: any) => {
      // TOKEN_REFRESHED-এ নতুন user object এলে member আবার fetch হতো — id এক হলে বদল নয়
      setUser((prev: any) => (prev?.id === s?.user?.id ? prev : (s?.user ?? null)))
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    applyTheme(eff)
  }, [eff.font, eff.palette, eff.glass])

  useEffect(() => {
    if (!user) { setMember(null); return }
    supabase.from('members').select('*').eq('auth_user_id', user.id).maybeSingle()
      .then(({ data }: any) => setMember(data))
  }, [user?.id])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    write('dark', dark ? '1' : '0')
  }, [dark])

  useEffect(() => {
    document.documentElement.classList.toggle('season-on', season !== 'none')
  }, [season])

  /* জন্মদিনের মনে করানো: আজ কারো জন্মদিন হলে দিনে একবার টোস্ট */
  useEffect(() => {
    if (!member || !settings) return
    const effN = effectiveNotify(settings) as any
    if (effN.birthdays && !effN.birthdays.on) return
    const key = 'bday-notified-' + new Date().toDateString()
    if (read(key, '')) return
    supabase.from('members').select('id, full_name').eq('is_active', true)
      .then(({ data }: any) => {
        if (!data) return
        const ups = upcomingBirthdays(data, 0).filter((u: any) => u.inDays === 0)
        if (ups.length) {
          write(key, '1')
          setToast('🎂 আজ জন্মদিন: ' + ups.map((u: any) => u.member.full_name).join(', ') + ' — শুভেচ্ছা জানাতে ভুলবেন না!')
        }
      })
      .catch(() => {})
  }, [member?.id, settings?.id])

  useEffect(() => {
    const load = async () => {
      const { data } = await withCache<any[]>('notices', async () => {
        const { data, error } = await supabase.from('notices').select('id,title,kind,is_urgent,created_at')
          .neq('kind', 'gallery').order('created_at', { ascending: false }).limit(10)
        if (error) return null
        return data || []
      })
      if (data) setNotes(data)
    }
    load()
    const id = setInterval(load, 60000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(id)
  }, [toast])

  const isMember = !!member && member.is_active !== false
  setMe(member)
  const canAdmin = isMember && (can(member, '*') || can(member, 'manage_members') ||
    can(member, 'manage_roles') || can(member, 'manage_settings'))
  const isAdmin = isMember && can(member, '*')
  const canEdit = isMember && can(member, 'edit_finance')

  function allowed(k: Tab) {
    if (k === 'admin') return canAdmin
    if (isMember) return true
    if (PUBLIC.includes(k)) return true
    return k === 'me' && !!user
  }
  const cur: Tab = allowed(tab) ? tab : 'home'
  tabRef.current = cur

  useLayoutEffect(() => {
    const el = pageRef.current
    if (!el) return
    el.classList.remove('fx-page')
    el.classList.remove('fx-page-flip')
    void el.offsetWidth
    el.classList.add(ui?.pagefx === 'flip' ? 'fx-page-flip' : 'fx-page')
  }, [cur, ui?.pagefx])

  /* স্ক্রল পাহারাদার: ট্যাব বদলালেই সব স্ক্রল-লক জোর করে মুক্ত —
     কোনো ওভারলে/ড্রয়ার লক ছাড়তে ভুলে গেলেও নতুন পেজে স্ক্রল
     আটকে থাকবে না (ব্যবহারকারীর "পেজ টানলে ওঠে না" বাগের প্রতিষেধক) */
  useEffect(() => { forceUnlockScroll() }, [cur])
  useEffect(() => { forceUnlockScroll() }, [])

  function openBell() {
    playSound('pop')
    setPanel(false)
    setBell(true)
    al.markSeen()
  }
  function toggleLang() {
    playSound('toggle')
    const next = lang === 'bn' ? 'en' : 'bn'
    setLang(next)
    setL(next)
    setPanel(false)
  }
  async function share() {
    playSound('tap')
    setPanel(false)
    const data = { title: settings?.org_name || '', url: window.location.href }
    if ((navigator as any).share) {
      try { await (navigator as any).share(data) } catch {}
    } else {
      try { await navigator.clipboard.writeText(data.url); setToast(t('লিংক কপি হয়েছে')) } catch {}
    }
  }
  async function logout() {
    playSound('tap')
    await supabase.auth.signOut()
    setPanel(false)
    navTo('home')
  }
  function go(k: Tab) {
    setSide(false)
    setPanel(false)
    setBell(false)
    setSearchOpen(false)
    if (k === 'me' && !user) {
      playSound('tap')
      navTo('login')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (!allowed(k)) {
      playSound('error')
      setToast('এই অংশ শুধু সদস্যদের জন্য। লগইন করুন বা সদস্য হতে আবেদন করুন।')
      navTo(user ? 'home' : 'login')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    playSound('tap')
    navTo(k)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  goRef.current = go

  function back() {
    if (anyOv) { closeAll(); return }
    if (handleSubPop()) return
    if (depth.current > 0 || guardRef.current) {
      history.back()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navTo('home')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function openAlert(tabKey: string) {
    al.clearBanner()
    go((isMember ? tabKey : 'home') as Tab)
  }

  const flagOff = (k: Tab) => (k === 'chat' && !feat('chat')) || (k === 'ledger' && !feat('ledger'))
  const sideItems: [Tab, string, string, string][] = MENU.filter(
    m => !flagOff(m[0]) && allowed(m[0]) && !(isMember && m[0] === 'apply')
  )
  if (!user) sideItems.push(['login', '', 'লগইন', ''])
  if (canAdmin) sideItems.push(['admin', '', 'অ্যাডমিন প্যানেল', ''])

  let nav: [Tab, string][] = []
  if (isMember) {
    navKeys(settings).forEach(k => {
      if (flagOff(k) || !allowed(k)) return
      const m = MENU.find(x => x[0] === k)
      if (m) nav.push([k, NAV_SHORT[k] || m[2]])
    })
  } else if (user) {
    nav = [['home', 'হোম'], ['islamic', 'ইসলামিক'], ['apply', 'সদস্য হোন'], ['me', 'প্রোফাইল']]
  } else {
    nav = [['home', 'হোম'], ['islamic', 'ইসলামিক'], ['apply', 'সদস্য হোন'], ['login', 'লগইন']]
  }
  const showNav = cur !== 'home' && nav.length > 0

  // নেভ বারের উঠে-থাকা বৃত্ত + খাঁজ: একই rAF ঘড়িতে বৃত্ত, খাঁজ আর লাফ একসঙ্গে চলে
  const navBarRef = useRef<HTMLDivElement | null>(null)
  const navBtnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [blobAnim, setBlobAnim] = useState({ x: 0, y: 0, show: false })
  const [barSize, setBarSize] = useState({ w: 0, h: 0 })
  const blobXRef = useRef(0)
  const blobShownRef = useRef(false)
  const blobRafRef = useRef(0)
  const navSig = nav.map(n => n[0]).join('|')
  const activeNavIdx = nav.findIndex(n => n[0] === cur)
  useLayoutEffect(() => {
    if (!showNav) return
    const measureTarget = () => {
      const i = nav.findIndex(n => n[0] === cur)
      const btn = i >= 0 ? navBtnRefs.current[i] : null
      return btn ? btn.offsetLeft + btn.offsetWidth / 2 : null
    }
    const measureBar = () => {
      const el = navBarRef.current
      if (el) setBarSize(s => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    }
    measureBar()
    const target = measureTarget()
    if (target == null) {
      blobShownRef.current = false
      setBlobAnim(b => ({ ...b, show: false }))
    } else {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!blobShownRef.current || reduced) {
        cancelAnimationFrame(blobRafRef.current)
        blobXRef.current = target
        blobShownRef.current = true
        setBlobAnim({ x: target, y: 0, show: true })
      } else if (Math.abs(target - blobXRef.current) > 1) {
        // লাফ: স্প্রিং-ভঙ্গিতে পাশে সরে যায়, মাঝপথে ওপরে লাফিয়ে উঠে আবার নেমে বসে
        const from = blobXRef.current, to = target, t0 = performance.now(), dur = 340
        cancelAnimationFrame(blobRafRef.current)
        const stepFn = (now: number) => {
          const p = Math.min(1, (now - t0) / dur)
          const s = 1.15, q = p - 1
          const ex = p === 1 ? 1 : 1 + (s + 1) * q * q * q + s * q * q
          const x = from + (to - from) * ex
          const y = p === 1 ? 0 : -Math.sin(p * Math.PI) * 15
          blobXRef.current = x
          setBlobAnim({ x, y, show: true })
          if (p < 1) blobRafRef.current = requestAnimationFrame(stepFn)
        }
        blobRafRef.current = requestAnimationFrame(stepFn)
      }
    }
    const onResize = () => {
      measureBar()
      const t2 = measureTarget()
      if (t2 != null) {
        cancelAnimationFrame(blobRafRef.current)
        blobXRef.current = t2
        blobShownRef.current = true
        setBlobAnim({ x: t2, y: 0, show: true })
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, navSig, showNav])
  const navPastel = mixHex(color, '#ffffff', 0.10)
  const navPastelDark = mixHex(color, '#17121f', 0.28)
  const navBorder = mixHex(color, '#ffffff', 0.22)
  const activeNavKey = activeNavIdx >= 0 ? nav[activeNavIdx][0] : null
  // বারের SVG আকৃতি: পিল + সক্রিয় ট্যাবের নিচে মসৃণ অবতল খাঁজ (খাঁজ বৃত্তের সঙ্গে ভ্রমণ করে)
  const barPath = (() => {
    const { w, h } = barSize
    if (!w || !h) return ''
    const r = h / 2
    const pill = `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 ${r} 0 Z`
    if (!blobAnim.show) return pill
    const nw = 36, d = 14
    const cx = Math.max(38, Math.min(w - 38, blobAnim.x))
    const x0 = cx - nw, x1 = cx + nw
    return `M ${r} 0 L ${x0 - 12} 0 C ${x0 + 2} 0, ${x0 + 7} ${d * 1.3}, ${cx - 13} ${d * 0.94} C ${cx - 4.5} ${d * 1.05}, ${cx + 4.5} ${d * 1.05}, ${cx + 13} ${d * 0.94} C ${x1 - 7} ${d * 1.3}, ${x1 - 2} 0, ${x1 + 12} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 ${r} 0 Z`
  })()

  const soon = MENU.find(m => m[0] === cur)
  const title = cur === 'home' ? '' : soon ? soon[2] : ''
  const iconBtn =
    'w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center active:opacity-70 shrink-0'

  const tickLen = notes.reduce((s, n) => s + (n.title || '').length + 6, 0)
  const dur = Math.max(14, Math.round(tickLen * 0.28))

  return (
    <div
      className={'min-h-screen ' + (showNav ? 'pb-36' : 'pb-8')}
      key={lang}
      style={bg ? {
        backgroundImage: `url(${bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      } : undefined}
    >
      <style>{`
        @keyframes tick{from{transform:translateX(100vw)}to{transform:translateX(-100%)}}
        .ticker{animation:tick linear infinite;white-space:nowrap}
        .ticker:hover{animation-play-state:paused}
        .fixed.inset-0 > .bg-white{color:#111827}
        html.dark .fixed.inset-0 > .bg-white{color:#e5e7eb}
        html.glass .fixed.inset-0 > .bg-white{background-color:rgba(255,255,255,.97) !important}
        html.dark.glass .fixed.inset-0 > .bg-white{background-color:rgba(16,16,18,.98) !important}
      `}</style>

      <Backdrop kind={eff.bg} dark={dark} accent={color} transparent={!!bg} />

      {cur === 'home' && isMember && (
        <PollFloat supabase={supabase} member={member} color={color} onNav={go} />
      )}

      {bg && (
        <div className="fixed inset-0 pointer-events-none"
          style={{ background: dark ? 'rgba(5,5,8,.88)' : 'rgba(248,250,252,.84)' }} />
      )}

      <header className="sticky top-0 z-30 bg-white border-b px-3 py-2 lg:px-6 lg:py-2.5 flex items-center gap-2">
        <button className={iconBtn + ' lg:hidden'} onClick={() => setSide(true)} aria-label="menu">
          <Ico name="menu" size={22} />
        </button>

        {cur !== 'home' ? (
          <>
            <button className={iconBtn + ' lg:hidden'} onClick={back} aria-label="back">
              <Ico name="back" size={22} />
            </button>
            <p className="flex-1 min-w-0 font-bold truncate text-[15px] lg:flex-none lg:w-52 lg:text-base lg:tracking-tight">{t(title)}</p>
          </>
        ) : (
          <>
            {settings?.logo_url ? (
              <img src={settings.logo_url} className="w-10 h-10 rounded-xl object-cover shrink-0" style={{ border: '1px solid rgba(16,24,40,.08)' }} />
            ) : (
              <div className="tile-3d w-10 h-10 flex items-center justify-center text-white shrink-0"
                style={{ background: color, borderRadius: 12 }}>
                <Ico name="heart" size={20} tint={0.5} />
              </div>
            )}
            <div className="flex-1 min-w-0 lg:flex-none lg:w-52">
              <p className="font-bold leading-tight truncate text-sm lg:text-[15px] lg:tracking-tight">{settings?.org_name || '...'}</p>
              <p className="text-[10px] text-gray-500 truncate">{settings?.slogan}</p>
            </div>
          </>
        )}

        {/* ডেস্কটপ: Mint-স্টাইল সার্চ পিল (GlobalSearch খোলে) */}
        <button
          type="button"
          aria-label="অনুসন্ধান"
          onClick={() => { playSound('pop'); setSearchOpen(true) }}
          className="hidden lg:flex items-center gap-2.5 flex-1 max-w-md mx-auto rounded-full bg-slate-100 hover:bg-slate-200/70 transition-colors text-slate-400 text-[13px] font-medium pl-4 pr-3 py-2.5"
        >
          <Search size={16} className="shrink-0" />
          <span className="truncate">নোটিশ, সদস্যের নাম/আইডি/ফোন বা রসিদ খুঁজুন...</span>
        </button>

        <button
          type="button"
          className={iconBtn + ' lg:hidden'}
          aria-label="অনুসন্ধান"
          title="অনুসন্ধান"
          onClick={() => { playSound('pop'); setSearchOpen(true) }}
        >
          <Search size={19} />
        </button>
        <button className={iconBtn + ' fx-glow'} aria-label="donate"
          style={{ background: color, color: '#fff', borderColor: color, ['--glow' as any]: color + '99' }}
          onClick={() => { playSound('pop'); setDonate(true) }}>
          <Ico name="heart" size={20} tint={0.5} />
        </button>
        <button className={iconBtn + ' relative'} onClick={openBell} aria-label="notifications">
          <Ico name="bell" size={21} />
          {al.unread > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
              {al.unread}
            </span>
          )}
        </button>
        <button className="w-10 h-10 rounded-full overflow-hidden border-2 flex items-center justify-center bg-gray-100 shrink-0"
          style={{ borderColor: color }} onClick={() => { playSound('pop'); setPanel(true) }} aria-label="profile">
          {member?.photo_url ? (
            <img src={member.photo_url} className="w-full h-full object-cover" />
          ) : user ? (
            <span className="text-base">{(member?.full_name || user.email || '?').slice(0, 1)}</span>
          ) : (
            <Ico name="me" size={20} />
          )}
        </button>
        <span className="fx-shimmer absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none lg:hidden"
          style={{ backgroundImage: `linear-gradient(90deg, transparent, ${color}, #f59e0b, ${color}, transparent)` }} />
      </header>

      {seasonTxt && (
        <div className="relative z-20 px-3 pt-2.5 lg:px-6">
          <div className="season-band px-4 py-2.5 flex items-center gap-3">
            <span className="text-xl relative z-10">{seasonTxt.emoji}</span>
            <div className="relative z-10 min-w-0">
              <p className="font-extrabold text-[15px] leading-tight season-accent">{seasonTxt.title}</p>
              <p className="text-[11px] text-white/85 truncate">{seasonTxt.sub}</p>
            </div>
          </div>
        </div>
      )}

      {notes.length > 0 && feat('notice_ticker') && (
        <div className="relative z-20 overflow-hidden py-1.5 text-sm border-b cursor-pointer"
          style={{ background: color + '18' }}
          onClick={() => go(isMember ? 'notices' : 'home')}>
          <div className="ticker inline-block" style={{ animationDuration: dur + 's' }}>
            {notes.map(n => (
              <span key={n.id}
                className={'mx-6 ' + (n.is_urgent ? 'text-red-500 font-semibold' : '')}>
                {n.is_urgent ? <Ic i={AlertTriangle} s={13} /> : <Ic i={Megaphone} s={13} />}{' '}
                {n.title}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="lg:flex lg:items-start lg:max-w-[1440px] lg:mx-auto">
        <Sidebar docked open onClose={() => {}} items={sideItems} cur={cur} go={go}
          color={color} settings={S} supabase={supabase} isMember={isMember}
          badges={notes.length ? { notices: notes.length > 9 ? '9+' : notes.length } : {}} />
        <main className="desk-main relative px-3 py-4 sm:px-4 w-full mx-auto lg:mx-0 lg:max-w-none lg:flex-1 lg:min-w-0 lg:px-8 lg:py-6">
          <div ref={pageRef} className="fx-page">
            <Pages tab={cur}
              ctx={{
                supabase, settings: S, member, user, isAdmin, canAdmin, canEdit, go, setTab: navTo, setMember, soon,
                dark, setDark, lang, toggleLang, ui, setUi, eff, canEditTheme,
                openTheme: () => { if (canEditTheme) setStudio(true) },
                reloadSettings: loadSettings,
              }} />
          </div>
        </main>
      </div>

      {showNav && (
        <nav className="kb-hide fixed bottom-3 inset-x-3 z-30 lg:hidden">
          <style>{`
            .bnav-lbl{transition:color .25s ease}
            .bnav-slotico{transition:opacity .2s ease}
            .bnav-dot{transition:opacity .25s ease,transform .35s cubic-bezier(.34,1.56,.64,1)}
            @keyframes bnavIconPop{0%{transform:scale(.35);opacity:.2}100%{transform:scale(1);opacity:1}}
            .bnav-blobico{animation:bnavIconPop .4s cubic-bezier(.34,1.56,.64,1)}
            @media (prefers-reduced-motion: reduce){.bnav-blobico{animation:none}.bnav-lbl,.bnav-slotico,.bnav-dot{transition:none}}
          `}</style>
          {/* সিলেবাস-অ্যাপ স্টাইল + রিল #৩: প্যাস্টেল পিল বার, ওপরের ধারে অবতল খাঁজ, খাঁজে বসা ঘন-বেগুনি গ্রেডিয়েন্ট বৃত্তে সক্রিয় আইকন — ট্যাব বদলালে বৃত্ত লাফ দিয়ে নতুন খাঁজে বসে */}
          <div
            ref={navBarRef}
            className="relative flex px-2 pt-1.5 pb-1"
          >
            {/* বারের আকৃতি (খাঁজসহ) — SVG স্তর, বৃত্তের সঙ্গে খাঁজও সরে */}
            <svg aria-hidden="true" className="absolute inset-0 pointer-events-none"
              width="100%" height="100%" style={{ zIndex: 0, filter: 'drop-shadow(0 16px 26px rgba(46,20,90,.30))' }}>
              <path d={barPath} fill={dark ? navPastelDark : navPastel}
                stroke={dark ? 'rgba(255,255,255,.08)' : navBorder} strokeWidth="1" />
            </svg>

            {/* উঠে-থাকা বৃত্ত: ঘন গ্রেডিয়েন্ট, সাদা আইকন; লাফের গতি rAF থেকে আসে */}
            <div aria-hidden="true" className="absolute left-0 pointer-events-none"
              style={{
                bottom: 'calc(100% - 20px)',
                width: 56, height: 56, zIndex: 20,
                opacity: blobAnim.show ? 1 : 0,
                transform: `translateX(${blobAnim.x - 28}px)`,
              }}>
              <div className="relative flex items-center justify-center"
                style={{
                  width: 56, height: 56, borderRadius: '50%',
                  transform: `translateY(${blobAnim.y}px)`,
                  background: `linear-gradient(150deg, ${mixHex(color, '#ffffff', 0.85)}, ${color} 52%, ${mixHex(color, '#160329', 0.78)})`,
                  boxShadow: `0 12px 22px -8px ${color}cc, inset 0 1.5px 2px rgba(255,255,255,.5)`,
                  color: '#fff',
                }}>
                {activeNavKey && (
                  <span key={activeNavKey} className="bnav-blobico flex items-center justify-center">
                    <Ico name={activeNavKey} size={25} tint={0.5} />
                  </span>
                )}
              </div>
              {activeNavKey === 'notices' && notes.length > 0 && (
                <span className="absolute bg-red-600 text-white text-[9.5px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center shadow"
                  style={{ top: -2, right: -2 }}>
                  {notes.length > 9 ? '9+' : notes.length}
                </span>
              )}
              {activeNavKey === 'plus' && (
                <span className="absolute text-white text-[9.5px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center shadow"
                  style={{ top: -2, right: -2, background: color }}>নতুন</span>
              )}
            </div>

            {nav.map(([key, label], i) => {
              const on = cur === key
              return (
                <button key={key}
                  ref={el => { navBtnRefs.current[i] = el }}
                  onClick={() => go(key)}
                  aria-current={on ? 'page' : undefined}
                  className="flex-1 rounded-full flex flex-col items-center relative z-10 active:opacity-80"
                  style={{ color: on ? color : dark ? '#a49ebd' : '#7e7a8f' }}>
                  <span className="relative flex items-center justify-center" style={{ width: 38, height: 30 }}>
                    <span className="bnav-slotico flex items-center justify-center"
                      style={{ opacity: on ? 0 : 1 }}>
                      <Ico name={key} size={22} tint={0.16} />
                    </span>
                    {!on && key === 'notices' && notes.length > 0 && (
                      <span className="absolute -top-0.5 right-0.5 bg-red-600 text-white text-[9.5px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center shadow">
                        {notes.length > 9 ? '9+' : notes.length}
                      </span>
                    )}
                    {!on && key === 'plus' && (
                      <span className="absolute -top-0.5 -right-1 text-white text-[9.5px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center shadow"
                        style={{ background: color }}>নতুন</span>
                    )}
                  </span>
                  <span className="bnav-lbl text-[10px] leading-tight"
                    style={{ color: on ? color : undefined, fontWeight: on ? 800 : 600 }}>{t(label)}</span>
                  <span className="bnav-dot rounded-full" aria-hidden="true"
                    style={{
                      width: 4, height: 4, marginTop: 2, background: color,
                      opacity: on ? 1 : 0, transform: on ? 'scale(1)' : 'scale(.3)',
                    }} />
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {toast && (
        <div className={'fixed inset-x-4 z-50 bg-gray-900 text-white text-sm rounded-xl px-4 py-3 text-center shadow-lg ' +
          (showNav ? 'bottom-36' : 'bottom-8')}>
          {toast}
        </div>
      )}

      <Sidebar open={side} onClose={() => setSide(false)} items={sideItems} cur={cur} go={go}
        color={color} settings={S} supabase={supabase} isMember={isMember}
        badges={notes.length ? { notices: notes.length > 9 ? '9+' : notes.length } : {}} />

      {panel && (
        <ProfilePanel
          onClose={() => setPanel(false)} member={member} user={user}
          dark={dark} setDark={setDark} lang={lang} toggleLang={toggleLang} share={share}
          unread={al.unread}
          canEditTheme={canEditTheme}
          openBell={openBell} openDonate={() => { setPanel(false); setDonate(true) }}
          openTheme={() => { if (canEditTheme) { setPanel(false); setStudio(true) } }}
          go={go} logout={logout}
        />
      )}

      {studio && canEditTheme && (
        <ThemeStudio ui={ui} setUi={setUi} eff={eff} isAdmin={isAdmin} canEditTheme={canEditTheme}
          settings={settings} supabase={supabase} color={color} onClose={() => setStudio(false)}
          onSaved={loadSettings} dark={dark} setDark={setDark} />
      )}

      <GlobalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        supabase={supabase}
        settings={S}
        isMember={isMember}
        go={go}
      />

      {bell && (
        <AlertsPanel list={al.list} onClose={() => setBell(false)}
          onOpen={tabKey => openAlert(tabKey)} onDismiss={al.dismiss} />
      )}

      {al.banner && !bell && (
        <AlertBanner a={al.banner} onClose={al.clearBanner} onOpen={tabKey => openAlert(tabKey)} />
      )}

      {donate && (
        <DonateBox
          supabase={supabase}
          settings={S}
          member={member}
          isMember={isMember}
          onClose={() => setDonate(false)}
          onFinance={() => { setDonate(false); go('finance') }}
        />
      )}

      <Splash ready={!!settings} />

      {lockCfg.enabled && lockCfg.locked && (cur !== 'home' || isMember) && (
        <AppLockScreen
          color={color}
          orgName={settings?.org_name || 'মানবসেবা ফাউন্ডেশন'}
          onUnlocked={() => setLockCfg(getAppLockConfig())}
          onReturnHome={() => {
            setAppLockState(false)
            navTo('home')
          }}
        />
      )}

      {isMember && (
        <div className="kb-hide">
          <QuickFab go={go} onDonate={() => setDonate(true)} color={color} isAdmin={isAdmin} />
        </div>
      )}

      {feat('ai_assistant') && (
        <div className="kb-hide">
        <FloatingAssistant
          supabase={supabase}
          member={member}
          user={user}
          settings={S}
          activeTab={cur}
          dark={dark}
          lang={lang}
          onNav={go}
        />
        </div>
      )}
    </div>
  )
}
