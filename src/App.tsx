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

const PUBLIC: Tab[] = ['home', 'apply', 'login', 'islamic', 'weather', 'ai', 'calendar']
const read = (k: string, d: string) => {
  try { return localStorage.getItem(k) || d } catch { return d }
}
const write = (k: string, v: string) => {
  try { localStorage.setItem(k, v) } catch {}
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [settings, setSettings] = useState<any>(null)
  const [user, setUser] = useState<any>(null)
  const [member, setMember] = useState<any>(null)
  const [lang, setL] = useState(getLang())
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

  const eff = canEditTheme ? resolveTheme(ui, settings) : resolveTheme({}, settings)
  const color = accentOf(eff, settings?.theme_color || '#087a43')
  const S = settings ? { ...settings, theme_color: color } : settings
  const bg = settings?.theme_bg_url
  const al = useAlerts(supabase, user, settings?.logo_url)

  function setUi(v: any) {
    setUiS(v)
    write('ui-v1', JSON.stringify(v))
  }
  function loadSettings() {
    return supabase.from('settings').select('*').eq('id', 1).single()
      .then(({ data }: any) => setSettings(data))
  }

  const anyOv = side || panel || studio || bell || donate || searchOpen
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
  useEffect(() => installGlobalClickSounds(), [])
  useEffect(() => {
    // Clean OAuth error query/hash parameters and stabilize mobile viewport on return
    const fixViewport = () => {
      const vp = document.querySelector('meta[name="viewport"]')
      if (vp) {
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
      }
      document.documentElement.style.maxWidth = '100%'
      document.body.style.overflowX = 'hidden'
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

  useEffect(() => {
    try { history.replaceState({ tab: 'home' }, '') } catch {}
    const onPop = (e: PopStateEvent) => {
      if (skipPop.current > 0) { skipPop.current--; return }
      if (ovPushed.current) {
        ovPushed.current = false
        closeAll()
        return
      }
      depth.current = Math.max(0, depth.current - 1)
      setTab(((e.state && e.state.tab) || 'home') as Tab)
      window.scrollTo({ top: 0, behavior: 'smooth' })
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
    const { data: sub } = supabase.auth.onAuthStateChange((_e: any, s: any) =>
      setUser(s?.user ?? null)
    )
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    applyTheme(eff)
  }, [eff.font, eff.palette, eff.glass])

  useEffect(() => {
    if (!user) { setMember(null); return }
    supabase.from('members').select('*').eq('auth_user_id', user.id).maybeSingle()
      .then(({ data }: any) => setMember(data))
  }, [user])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    write('dark', dark ? '1' : '0')
  }, [dark])

  useEffect(() => {
    const load = () =>
      supabase.from('notices').select('id,title,kind,is_urgent,created_at')
        .neq('kind', 'gallery').order('created_at', { ascending: false }).limit(10)
        .then(({ data }: any) => setNotes(data || []))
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
    void el.offsetWidth
    el.classList.add('fx-page')
  }, [cur])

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
    if (depth.current > 0) {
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

  const soon = MENU.find(m => m[0] === cur)
  const title = cur === 'home' ? '' : soon ? soon[2] : ''
  const iconBtn =
    'w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center active:opacity-70 shrink-0'

  const tickLen = notes.reduce((s, n) => s + (n.title || '').length + 6, 0)
  const dur = Math.max(14, Math.round(tickLen * 0.28))

  return (
    <div
      className={'min-h-screen ' + (showNav ? 'pb-28' : 'pb-8')}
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
        html.dark.glass .fixed.inset-0 > .bg-white{background-color:rgba(22,32,51,.98) !important}
      `}</style>

      <Backdrop kind={eff.bg} dark={dark} accent={color} transparent={!!bg} />

      {cur === 'home' && isMember && (
        <PollFloat supabase={supabase} member={member} color={color} onNav={go} />
      )}

      {bg && (
        <div className="fixed inset-0 pointer-events-none"
          style={{ background: dark ? 'rgba(11,18,32,.88)' : 'rgba(248,250,252,.84)' }} />
      )}

      <header className="sticky top-0 z-30 bg-white border-b px-3 py-2 flex items-center gap-2">
        <button className={iconBtn} onClick={() => setSide(true)} aria-label="menu">
          <Ico name="menu" size={22} />
        </button>

        {cur !== 'home' ? (
          <>
            <button className={iconBtn} onClick={back} aria-label="back">
              <Ico name="back" size={22} />
            </button>
            <p className="flex-1 min-w-0 font-bold truncate text-[15px]">{t(title)}</p>
          </>
        ) : (
          <>
            {settings?.logo_url ? (
              <img src={settings.logo_url} className="w-9 h-9 rounded-xl object-cover shrink-0" />
            ) : (
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ background: color }}>
                <Ico name="heart" size={20} tint={0.5} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-bold leading-tight truncate text-sm">{settings?.org_name || '...'}</p>
              <p className="text-[10px] text-gray-500 truncate">{settings?.slogan}</p>
            </div>
          </>
        )}

        <button
          type="button"
          className={iconBtn}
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
        <span className="fx-shimmer absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
          style={{ backgroundImage: `linear-gradient(90deg, transparent, ${color}, #f59e0b, ${color}, transparent)` }} />
      </header>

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

      <main className="relative p-4 max-w-2xl mx-auto">
        <div ref={pageRef} className="fx-page">
          <Pages tab={cur}
            ctx={{ supabase, settings: S, member, user, isAdmin, canEdit, go, setTab: navTo, setMember, soon }} />
        </div>
      </main>

      {showNav && (
        <nav
          className="fixed bottom-3 inset-x-3 z-30 rounded-2xl flex px-1 py-1 border shadow-2xl"
          style={{
            background: dark ? 'rgba(15,23,42,.82)' : 'rgba(255,255,255,.86)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            borderColor: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.06)',
          }}
        >
          {nav.map(([key, label]) => {
            const on = cur === key
            return (
              <button key={key}
                onClick={() => go(key)}
                className="flex-1 py-1.5 rounded-xl flex flex-col items-center transition-all duration-300"
                style={{
                  color: on ? color : dark ? '#94a3b8' : '#6b7280',
                  background: on ? color + '22' : 'transparent',
                }}>
                <span className="transition-transform duration-300"
                  style={{ transform: on ? 'translateY(-2px) scale(1.15)' : 'none' }}>
                  <Ico name={key} size={22} tint={on ? 0.4 : 0.16} />
                </span>
                <span className="text-[10px] font-semibold mt-0.5">{t(label)}</span>
                <span className="h-1 mt-0.5 rounded-full transition-all duration-300"
                  style={{ width: on ? 16 : 0, background: color }} />
              </button>
            )
          })}
        </nav>
      )}

      {toast && (
        <div className={'fixed inset-x-4 z-50 bg-gray-900 text-white text-sm rounded-xl px-4 py-3 text-center shadow-lg ' +
          (showNav ? 'bottom-28' : 'bottom-8')}>
          {toast}
        </div>
      )}

      <Sidebar open={side} onClose={() => setSide(false)} items={sideItems} cur={cur} go={go}
        color={color} settings={S} supabase={supabase} isMember={isMember} />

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
          onSaved={loadSettings} />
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

      {feat('ai_assistant') && (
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
      )}
    </div>
  )
}
