import React, { useEffect, useRef, useState } from 'react'
import { playSound } from './sound'

/* --- নিরাপদ ইনলাইন SVG আইকন --- */
function MailIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  )
}

function LockIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function EyeIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  )
}

function ArrowRightIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

function KeyIco() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  )
}

function CheckCircleIco() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="inline-block mr-1 -mt-0.5 text-emerald-300 shrink-0">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

/* --- সিএসএস অ্যানিমেশন --- */
const CSS = `
@keyframes lp-sway{0%,100%{transform:rotate(-1.8deg)}50%{transform:rotate(1.8deg)}}
@keyframes lp-pulse-glow{0%,100%{filter:drop-shadow(0 0 6px rgba(134,239,172,.55))}50%{filter:drop-shadow(0 0 13px rgba(253,224,71,.95))}}
@keyframes lp-twinkle{0%,100%{opacity:.2;transform:scale(.85)}50%{opacity:.85;transform:scale(1.15)}}
.lp-cord-sway{transform-origin:122px 84px;animation:lp-sway 3.2s ease-in-out infinite}
.lp-tassel{animation:lp-pulse-glow 2.2s ease-in-out infinite}
.lp-star{animation:lp-twinkle 3.4s ease-in-out infinite}
.lp-card-enter{animation:lp-card-in .35s cubic-bezier(.22,1,.36,1)}
@keyframes lp-card-in{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.lp-cord-sway,.lp-tassel,.lp-star,.lp-card-enter{animation:none}}
`

function useBrand(supabase: any) {
  const [st, setSt] = useState<any>(null)
  useEffect(() => {
    if (supabase) {
      supabase.from('settings').select('org_name, logo_url, features, hotline').eq('id', 1).single()
        .then(({ data }: any) => { if (data) setSt(data) })
        .catch(() => {})
    }
  }, [supabase])
  return st
}

/* --- ইনপুট ফিল্ড ও ফ্রেম --- */
const inputCls =
  'w-full h-11 rounded-xl bg-slate-900/75 border border-emerald-400/25 focus:border-emerald-300 focus:bg-slate-900 text-white placeholder:text-slate-400 text-sm outline-none transition'

function Field({ icon, right, ...p }: any) {
  return (
    <div className="relative flex items-center">
      {icon && <span className="absolute left-3 text-emerald-200/70 pointer-events-none">{icon}</span>}
      <input {...p} className={inputCls + (icon ? ' pl-10' : ' px-3.5') + (right ? ' pr-10' : ' pr-3.5')} />
      {right}
    </div>
  )
}

function Brand({ st, title, sub }: any) {
  return (
    <div className="text-center space-y-1 mb-4">
      <div className="mx-auto w-14 h-14 rounded-full border-2 border-emerald-300/40 overflow-hidden flex items-center justify-center bg-white/10 shadow-md">
        {st?.logo_url ? (
          <img src={st.logo_url} className="w-full h-full object-cover" alt="logo" />
        ) : (
          <span className="text-xl font-bold text-white">{(st?.org_name || 'ফ').slice(0, 1)}</span>
        )}
      </div>
      <h1 className="text-xl font-extrabold text-white">{title}</h1>
      <p className="text-emerald-100/75 text-xs">{sub}</p>
    </div>
  )
}

function Glass({ children, mode }: any) {
  const isReg = mode === 'apply'
  return (
    <div
      key={mode}
      className="lp-card-enter relative bg-slate-950/75 backdrop-blur-xl rounded-2xl p-5 border overflow-hidden text-white"
      style={{
        borderColor: isReg ? 'rgba(250, 204, 21, 0.35)' : 'rgba(74, 222, 128, 0.35)',
        boxShadow: isReg
          ? '0 0 0 1px rgba(250,204,21,.22), 0 0 32px rgba(250,204,21,.16), 0 12px 40px rgba(0,0,0,.55)'
          : '0 0 0 1px rgba(74,222,128,.22), 0 0 32px rgba(74,222,128,.16), 0 12px 40px rgba(0,0,0,.55)',
      }}
    >
      {children}
    </div>
  )
}

/* --- লগইন ফর্ম --- */
function LoginForm({ supabase, st, onDone, onShy, onSwitch }: any) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)

  async function go(e: any) {
    e.preventDefault()
    setOk(false)
    setMsg('')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
    setBusy(false)
    if (error) {
      playSound('error')
      setMsg('লগইন ব্যর্থ: ইমেইল বা পাসওয়ার্ড ভুল')
    } else {
      playSound('success')
      if (onDone) onDone()
    }
  }

  async function forgot() {
    setOk(false)
    if (!email.trim()) { setMsg('আগে উপরে আপনার ইমেইল লিখুন'); return }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) { setMsg('ব্যর্থ: ' + error.message); return }
    setOk(true)
    setMsg('ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।')
  }

  async function googleLogin() {
    setOk(false)
    setMsg('')
    setBusy(true)
    const redirectTo = window.location.origin + window.location.pathname
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: { prompt: 'select_account' },
        },
      })

      if (error || !data?.url) {
        playSound('error')
        setBusy(false)
        setMsg('Google লগইন চালু নেই: ' + (error?.message || 'অ্যাডমিনকে Supabase-এ Google Provider চালু করতে বলুন অথবা ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'))
        return
      }

      // Check whether running inside a cross-origin iframe where external Google redirect forces desktop layout / fails X-Frame-Options
      let inFrame = false
      try {
        inFrame = window.self !== window.top
      } catch {
        inFrame = true
      }

      // Preflight-check Supabase authorize URL so JSON 400 errors ("provider is not enabled") never navigate the user away
      try {
        const probe = await fetch(data.url, { method: 'GET', redirect: 'manual' })
        if (probe.status >= 400) {
          let errTxt = ''
          try {
            const j = await probe.json()
            errTxt = j?.msg || j?.error_description || j?.error || ''
          } catch {}
          playSound('error')
          setBusy(false)
          setMsg(
            /provider is not enabled|unsupported provider/i.test(errTxt)
              ? 'Supabase-এ এখনও Google লগইন সক্রিয় করা হয়নি। অনুগ্রহ করে উপরে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
              : 'Google লগইন শুরু করা যায়নি: ' + (errTxt || `ত্রুটি কোড ${probe.status}`)
          )
          return
        }
      } catch {
        // Ignore CORS preflight opaque network error on valid cross-origin redirects
      }

      if (inFrame) {
        playSound('error')
        setBusy(false)
        setMsg(
          'এই এমবেডেড প্রিভিউয়ের ভেতর Google লগইন মোবাইল লেআউট পরিবর্তন করে বা ব্লক হতে পারে। অনুগ্রহ করে সরাসরি ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
        )
        return
      }

      window.location.assign(data.url)
    } catch (err: any) {
      playSound('error')
      setBusy(false)
      setMsg('Google লগইন ব্যর্থ: ' + (err?.message || 'আবার চেষ্টা করুন'))
    }
  }

  return (
    <Glass mode="login">
      <Brand st={st} title="সদস্য লগইন" sub={(st?.org_name || 'মানবসেবা ফাউন্ডেশন') + '-এ স্বাগতম'} />
      <form onSubmit={go} className="space-y-3">
        <Field
          icon={<MailIco />}
          type="email"
          placeholder="ইমেইল ঠিকানা"
          value={email}
          onChange={(e: any) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <Field
          icon={<LockIco />}
          type={show ? 'text' : 'password'}
          placeholder="পাসওয়ার্ড"
          value={pass}
          onChange={(e: any) => setPass(e.target.value)}
          autoComplete="current-password"
          onFocus={() => onShy && onShy(true)}
          onBlur={() => onShy && onShy(false)}
          right={
            <button type="button" className="absolute right-3 text-slate-300" onClick={() => setShow(!show)}>
              {show ? <EyeIco /> : <EyeOffIco />}
            </button>
          }
        />
        <div className="text-right">
          <button type="button" className="text-xs text-emerald-200/80 hover:text-white" onClick={forgot}>
            পাসওয়ার্ড ভুলে গেছেন?
          </button>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold h-11 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60 transition"
        >
          {busy ? 'যাচাই হচ্ছে...' : <>লগইন করুন <ArrowRightIco /></>}
        </button>
        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-white/15" />
          <span className="px-2 text-[10px] text-slate-400">অথবা</span>
          <div className="flex-1 border-t border-white/15" />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={googleLogin}
          className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          <span>Google দিয়ে লগইন করুন</span>
        </button>
        {msg && <p className={'text-xs text-center ' + (ok ? 'text-emerald-300' : 'text-rose-300')}>{msg}</p>}
      </form>
      <p className="text-center text-xs text-slate-300 mt-4">
        নতুন সদস্য হতে চান?{' '}
        <button type="button" onClick={onSwitch} className="text-amber-300 underline font-bold">
          দড়িতে টান দিন অথবা এখানে চাপুন
        </button>
      </p>
    </Glass>
  )
}

/* --- নতুন রেজিস্ট্রেশন ফর্ম (কোড দিলে তাৎক্ষণিক ড্যাশবোর্ড, না দিলে অনুমোদনের অপেক্ষা) --- */
function ApplyForm({ supabase, st, settings, onSwitch, onDone, onMemberJoined, onShy }: any) {
  const [f, setF] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    blood_group: '',
    district: '',
    join_code: '',
    message: '',
  })
  const [showPass, setShowPass] = useState(false)
  const [msg, setMsg] = useState('')
  const [statusKind, setStatusKind] = useState<'none' | 'instant' | 'pending' | 'confirm'>('none')
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: string) => setF({ ...f, [k]: v })

  const expectedCode = String(
    settings?.features?.join_code || st?.features?.join_code || 'MSF2026'
  ).trim().toUpperCase()
  const enteredCode = f.join_code.trim().toUpperCase()
  const codeReady = Boolean(enteredCode && enteredCode === expectedCode)

  async function submit(e: any) {
    e.preventDefault()
    setMsg('')
    setStatusKind('none')

    const fullName = f.full_name.trim()
    const phone = f.phone.trim()
    const email = f.email.trim()
    const password = f.password

    if (fullName.length < 2) { playSound('error'); setMsg('আপনার পূর্ণ নাম লিখুন'); return }
    if (phone.replace(/\D/g, '').length < 6) { playSound('error'); setMsg('সঠিক মোবাইল নম্বর দিন'); return }

    if (enteredCode && enteredCode !== expectedCode) {
      playSound('error')
      setMsg('ভুল গোপন কোড! সঠিক কোড দিন অথবা কোড ছাড়া আবেদন করতে ঘরটি খালি রাখুন।')
      return
    }

    if (codeReady) {
      if (!email) { playSound('error'); setMsg('তাৎক্ষণিক সদস্য হতে ইমেইল ঠিকানা দিন'); return }
      if (password.length < 6) { playSound('error'); setMsg('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন'); return }
    } else if (email && password && password.length < 6) {
      playSound('error')
      setMsg('পাসওয়ার্ড দিলে কমপক্ষে ৬ অক্ষরের দিন'); return
    }

    setBusy(true)

    // ১) যদি গোপন কোড সঠিক হয় -> অপেক্ষা ছাড়াই সরাসরি সদস্য + ড্যাশবোর্ড
    if (codeReady) {
      let authUser: any = null
      let hasSession = false

      const signUpRes = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })

      if (signUpRes.error) {
        // আগে থেকেই অ্যাকাউন্ট থাকলে সাইন-ইন চেষ্টা
        const signInRes = await supabase.auth.signInWithPassword({ email, password })
        if (signInRes.error) {
          setBusy(false)
          setMsg('রেজিস্ট্রেশন ব্যর্থ: ' + (signUpRes.error.message || signInRes.error.message))
          return
        }
        authUser = signInRes.data?.user
        hasSession = Boolean(signInRes.data?.session)
      } else {
        authUser = signUpRes.data?.user
        hasSession = Boolean(signUpRes.data?.session)
      }

      const memberCode = 'MSF-' + Math.floor(1000 + Math.random() * 9000)
      const memberPayload: any = {
        full_name: fullName,
        phone,
        email,
        blood_group: f.blood_group || null,
        district: f.district.trim() || null,
        role: 'member',
        is_active: true,
        member_code: memberCode,
        auth_user_id: authUser?.id || null,
      }

      const { data: createdMember, error: memErr } = await supabase
        .from('members')
        .insert(memberPayload)
        .select('*')
        .single()

      if (memErr) {
        // ব্যাকআপ: কোডসহ অনুমোদিত আবেদন সংরক্ষণ
        await supabase.from('applications').insert({
          full_name: fullName,
          phone,
          email,
          blood_group: f.blood_group || null,
          district: f.district.trim() || null,
          message: `[কোড: ${enteredCode}] ${f.message || ''}`.trim(),
          status: 'pending',
        })
        setBusy(false)
        setStatusKind('pending')
        setMsg('অ্যাকাউন্ট তৈরি হয়েছে, তবে ডাটাবেজ অনুমতির জন্য অ্যাডমিনের অনুমোদন লাগবে: ' + memErr.message)
        return
      }

      // রেকর্ড রাখার জন্য applications-এও approved এন্ট্রি
      supabase.from('applications').insert({
        full_name: fullName,
        phone,
        email,
        blood_group: f.blood_group || null,
        district: f.district.trim() || null,
        message: `[তাৎক্ষণিক কোড: ${enteredCode}] ${f.message || ''}`.trim(),
        status: 'approved',
      }).then(() => {}, () => {})

      setBusy(false)
      playSound('success')
      onMemberJoined?.(createdMember)

      if (hasSession || !authUser) {
        setStatusKind('instant')
        setMsg('স্বাগতম! আপনার সদস্যপদ সাথে সাথেই চালু হয়েছে এবং ড্যাশবোর্ড খুলছে...')
        setTimeout(() => {
          onDone?.()
        }, 700)
      } else {
        setStatusKind('confirm')
        setMsg('সদস্যপদ চালু হয়েছে! আপনার ইমেইলে পাঠানো কনফার্মেশন লিংকে ক্লিক করে লগইন করুন।')
      }
      return
    }

    // ২) গোপন কোড না দিলে -> আবেদন জমা হবে ও অ্যাডমিন অনুমোদনের অপেক্ষায় থাকবে
    let pendingUserSession = false
    if (email && password.length >= 6) {
      const su = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })
      if (!su.error && su.data?.session) pendingUserSession = true
      else if (su.error && /already/i.test(su.error.message || '')) {
        const si = await supabase.auth.signInWithPassword({ email, password })
        if (!si.error && si.data?.session) pendingUserSession = true
      }
    }

    const { error } = await supabase.from('applications').insert({
      full_name: fullName,
      phone,
      email: email || null,
      blood_group: f.blood_group || null,
      district: f.district.trim() || null,
      message: f.message.trim() || null,
      status: 'pending',
    })
    setBusy(false)

    if (error) {
      playSound('error')
      setMsg('আবেদন জমা হয়নি: ' + error.message)
      return
    }

    playSound('success')
    try {
      localStorage.setItem(
        'msf-pending-app',
        JSON.stringify({
          full_name: fullName,
          phone,
          email: email || null,
          created_at: new Date().toISOString(),
        })
      )
    } catch {}

    setStatusKind('pending')
    setMsg(
      pendingUserSession
        ? 'আবেদন জমা হয়েছে! গোপন কোড না থাকায় অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে। ড্যাশবোর্ডে স্ট্যাটাস দেখতে পারবেন।'
        : 'আবেদন জমা হয়েছে! গোপন কোড না থাকায় অ্যাডমিন অনুমোদন করলে আপনার সদস্যপদ ও ড্যাশবোর্ড চালু হবে।'
    )
    setF({
      full_name: '',
      phone: '',
      email: '',
      password: '',
      blood_group: '',
      district: '',
      join_code: '',
      message: '',
    })
    if (pendingUserSession) {
      setTimeout(() => onDone?.(), 1300)
    }
  }

  return (
    <Glass mode="apply">
      <Brand
        st={st}
        title="নতুন সদস্য রেজিস্ট্রেশন"
        sub={(st?.org_name || 'মানবসেবা ফাউন্ডেশন') + ' পরিবারে যুক্ত হোন'}
      />
      <form onSubmit={submit} className="space-y-2.5">
        <Field
          placeholder="পূর্ণ নাম *"
          value={f.full_name}
          onChange={(e: any) => set('full_name', e.target.value)}
        />
        <Field
          type="tel"
          placeholder="মোবাইল নম্বর *"
          value={f.phone}
          onChange={(e: any) => set('phone', e.target.value)}
        />
        <Field
          icon={<MailIco />}
          type="email"
          placeholder={codeReady ? 'ইমেইল ঠিকানা *' : 'ইমেইল ঠিকানা (লগইনের জন্য দিন)'}
          value={f.email}
          onChange={(e: any) => set('email', e.target.value)}
          autoComplete="email"
        />
        <Field
          icon={<LockIco />}
          type={showPass ? 'text' : 'password'}
          placeholder={codeReady ? 'নতুন পাসওয়ার্ড * (কমপক্ষে ৬ অক্ষর)' : 'পাসওয়ার্ড (অপেক্ষমাণ ড্যাশবোর্ডের জন্য, ঐচ্ছিক)'}
          value={f.password}
          onChange={(e: any) => set('password', e.target.value)}
          autoComplete="new-password"
          onFocus={() => onShy && onShy(true)}
          onBlur={() => onShy && onShy(false)}
          right={
            <button type="button" className="absolute right-3 text-slate-300" onClick={() => setShowPass(!showPass)}>
              {showPass ? <EyeIco /> : <EyeOffIco />}
            </button>
          }
        />

        <div className="grid grid-cols-2 gap-2">
          <select
            className={inputCls + ' px-3'}
            value={f.blood_group}
            onChange={e => set('blood_group', e.target.value)}
          >
            <option value="" className="text-black">রক্তের গ্রুপ</option>
            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(g => (
              <option key={g} value={g} className="text-black">{g}</option>
            ))}
          </select>
          <Field placeholder="জেলা" value={f.district} onChange={(e: any) => set('district', e.target.value)} />
        </div>

        {/* গোপন কোড ফিল্ড */}
        <div className="rounded-xl border border-amber-400/35 bg-amber-400/10 p-2.5 space-y-1.5">
          <Field
            icon={<KeyIco />}
            placeholder="গোপন কোড (থাকলে দিন — অপেক্ষা লাগবে না)"
            value={f.join_code}
            onChange={(e: any) => set('join_code', e.target.value)}
          />
          <p className="text-[11px] leading-snug text-amber-100/90">
            {codeReady
              ? <><CheckCircleIco /> সঠিক কোড! জমা দিলেই অ্যাডমিন অনুমোদন ছাড়াই সাথে সাথে নতুন ড্যাশবোর্ড খুলবে।</>
              : 'কোড দিলে তাৎক্ষণিক সদস্যপদ পাবেন। কোড না থাকলে খালি রাখুন — অ্যাডমিন যাচাই করে অনুমোদন দেবেন।'}
          </p>
        </div>

        <textarea
          rows={2}
          className={inputCls + ' px-3.5 py-2 h-auto'}
          placeholder="কেন সদস্য হতে চান? (ঐচ্ছিক)"
          value={f.message}
          onChange={e => set('message', e.target.value)}
        />

        <button
          type="submit"
          disabled={busy}
          className={
            'w-full font-bold h-11 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60 transition ' +
            (codeReady
              ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
              : 'bg-amber-400 hover:bg-amber-300 text-slate-950')
          }
        >
          {busy ? (
            'অপেক্ষা করুন...'
          ) : codeReady ? (
            <>কোড দিয়ে সাথে সাথে যোগ দিন <ArrowRightIco /></>
          ) : (
            <>আবেদন জমা দিন (অনুমোদনের অপেক্ষা) <ArrowRightIco /></>
          )}
        </button>

        {msg && (
          <div
            className={
              'rounded-xl p-2.5 text-xs text-center font-medium ' +
              (statusKind === 'instant' || statusKind === 'confirm'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                : statusKind === 'pending'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                  : 'bg-rose-500/20 text-rose-200 border border-rose-400/35')
            }
          >
            {msg}
          </div>
        )}
      </form>
      <p className="text-center text-xs text-slate-300 mt-3.5">
        আগে থেকেই সদস্য?{' '}
        <button type="button" onClick={onSwitch} className="text-emerald-300 underline font-bold">
          লগইন করতে দড়িতে টান দিন
        </button>
      </p>
    </Glass>
  )
}

/* --- মূল AuthPair মঞ্চ (আকর্ষণীয় দড়ি-টানা কিউট ল্যাম্প + লগইন/রেজিস্ট্রেশন) --- */
export function AuthPair({ supabase, settings, onDone, onMemberJoined, initial = 'login' }: any) {
  const st = useBrand(supabase)
  const [mode, setMode] = useState<'login' | 'apply'>(initial === 'apply' ? 'apply' : 'login')
  const [shy, setShy] = useState(false)
  const [pullY, setPullY] = useState(0)
  const [flash, setFlash] = useState(false)

  const dragRef = useRef<{ active: boolean; startY: number; maxPull: number }>({
    active: false,
    startY: 0,
    maxPull: 0,
  })

  useEffect(() => {
    setMode(initial === 'apply' ? 'apply' : 'login')
  }, [initial])

  function triggerSwitch(target?: 'login' | 'apply') {
    playSound('cord')
    setFlash(true)
    setPullY(20)
    setTimeout(() => setPullY(0), 260)
    setTimeout(() => setFlash(false), 380)
    setMode(prev => target || (prev === 'login' ? 'apply' : 'login'))
  }

  function onCordDown(e: React.PointerEvent<SVGGElement | HTMLDivElement>) {
    e.stopPropagation()
    try { (e.currentTarget as any).setPointerCapture?.(e.pointerId) } catch {}
    dragRef.current = { active: true, startY: e.clientY, maxPull: 0 }
  }

  function onCordMove(e: React.PointerEvent<SVGGElement | HTMLDivElement>) {
    if (!dragRef.current.active) return
    const dy = Math.max(0, Math.min(34, e.clientY - dragRef.current.startY))
    dragRef.current.maxPull = Math.max(dragRef.current.maxPull, dy)
    setPullY(dy)
  }

  function onCordUp(e: React.PointerEvent<SVGGElement | HTMLDivElement>) {
    if (!dragRef.current.active) return
    const pulled = dragRef.current.maxPull
    dragRef.current.active = false
    setPullY(0)
    // ট্যাপ (< 6px) বা নিচে টান (>= 6px) যেকোনোটাতেই সাথে সাথে খুলবে/বদলাবে!
    if (pulled >= 6 || Math.abs(e.clientY - dragRef.current.startY) < 12) {
      triggerSwitch()
    }
  }

  const isApply = mode === 'apply'
  const shadeColor = isApply ? '#eab308' : '#34d399'
  const coneColor = isApply ? '#fde047' : '#86efac'

  return (
    <div
      className="relative overflow-hidden rounded-3xl px-3.5 pt-3 pb-7 min-h-[650px] transition-all duration-500"
      style={{
        background: isApply
          ? 'radial-gradient(125% 75% at 50% 6%, #2b2610 0%, #0d1914 54%, #050a09 100%)'
          : 'radial-gradient(125% 75% at 50% 6%, #0e3a28 0%, #081511 54%, #040908 100%)',
      }}
    >
      <style>{CSS}</style>

      {/* হালকা নক্ষত্র/আলো কণা */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-75">
        <span className="lp-star absolute w-1.5 h-1.5 rounded-full bg-emerald-200/70 top-10 left-8" />
        <span className="lp-star absolute w-1 h-1 rounded-full bg-amber-200/80 top-16 right-12" style={{ animationDelay: '.8s' }} />
        <span className="lp-star absolute w-1.5 h-1.5 rounded-full bg-emerald-300/60 top-32 left-16" style={{ animationDelay: '1.6s' }} />
        <span className="lp-star absolute w-1 h-1 rounded-full bg-white/60 top-24 right-20" style={{ animationDelay: '2.1s' }} />
      </div>

      <div className="relative z-10 w-full max-w-sm mx-auto">
        {/* ইন্টারঅ্যাক্টিভ দড়ি-টানা কিউট ল্যাম্প */}
        <div className="flex flex-col items-center select-none touch-none">
          <svg
            viewBox="0 0 180 188"
            width="206"
            height="214"
            role="img"
            aria-label="লগইন ও রেজিস্ট্রেশন ল্যাম্প"
            style={{ overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="lp-cone-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={coneColor} stopOpacity={flash ? '.85' : '.48'} />
                <stop offset="1" stopColor={coneColor} stopOpacity="0" />
              </linearGradient>
              <linearGradient id="lp-pole-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#94a3b8" />
                <stop offset=".5" stopColor="#f8fafc" />
                <stop offset="1" stopColor="#64748b" />
              </linearGradient>
              <radialGradient id="lp-bulb-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="1" />
                <stop offset="60%" stopColor={coneColor} stopOpacity=".5" />
                <stop offset="100%" stopColor={coneColor} stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* আলোর ছটা */}
            <polygon
              points="46,84 126,84 168,184 4,184"
              fill="url(#lp-cone-grad)"
              style={{ transition: 'opacity .35s ease' }}
            />

            {/* ল্যাম্প স্ট্যান্ড */}
            <rect x="82" y="88" width="8" height="78" rx="4" fill="url(#lp-pole-grad)" />
            <ellipse cx="86" cy="170" rx="34" ry="8" fill="#475569" />
            <ellipse cx="86" cy="167" rx="34" ry="8" fill="#cbd5e1" />

            {/* বাল্ব গ্লো */}
            <circle cx="86" cy="88" r={flash ? 24 : 16} fill="url(#lp-bulb-glow)" />

            {/* ল্যাম্পের মাথা (ট্যাপ করলে মোড বদলাবে) */}
            <g style={{ cursor: 'pointer' }} onClick={() => triggerSwitch()}>
              <path
                d="M54 24 H118 L136 84 H36 Z"
                fill={shadeColor}
                stroke="rgba(255,255,255,.35)"
                strokeWidth="1.5"
                style={{ transition: 'fill .4s ease' }}
              />
              <ellipse
                cx="86"
                cy="84"
                rx="50"
                ry="6.5"
                fill={isApply ? '#fef08a' : '#dcfce7'}
                style={{ transition: 'fill .4s ease' }}
              />

              {/* চোখ ও হাসি */}
              {shy ? (
                <g fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round">
                  <path d="M62 49 q7 6 14 0" />
                  <path d="M96 49 q7 6 14 0" />
                </g>
              ) : (
                <g fill="#0f172a">
                  <ellipse cx="69" cy="48" rx="4.2" ry="5.2" />
                  <ellipse cx="103" cy="48" rx="4.2" ry="5.2" />
                  <circle cx="70.5" cy="46" r="1.5" fill="#fff" />
                  <circle cx="104.5" cy="46" r="1.5" fill="#fff" />
                </g>
              )}

              {shy && (
                <g fill="#fb7185" opacity=".6">
                  <ellipse cx="59" cy="59" rx="6" ry="3.5" />
                  <ellipse cx="113" cy="59" rx="6" ry="3.5" />
                </g>
              )}

              <path d="M74 60 q12 13 24 0 z" fill="#0f172a" />
              <path d="M80 65 q6 6 12 0 q-6 -3 -12 0 z" fill="#fb7185" />
            </g>

            {/* বড় এবং সহজে টানার মতো গ্লোয়িং দড়ি */}
            <g
              className={pullY > 0 ? '' : 'lp-cord-sway'}
              style={{ cursor: 'grab' }}
              onPointerDown={onCordDown}
              onPointerMove={onCordMove}
              onPointerUp={onCordUp}
              onPointerCancel={() => { dragRef.current.active = false; setPullY(0) }}
            >
              {/* বড় অদৃশ্য টাচ হিট-বক্স যেন আঙুল দিয়ে সহজেই ধরা যায় */}
              <rect x="100" y="76" width="56" height={78 + pullY} fill="transparent" />
              <line
                x1="126"
                y1="84"
                x2="126"
                y2={132 + pullY}
                stroke="#e2e8f0"
                strokeWidth="2.2"
                strokeDasharray="3 2"
              />
              <circle
                cx="126"
                cy={138 + pullY}
                r="9"
                fill={isApply ? '#fde047' : '#86efac'}
                stroke="#0f172a"
                strokeWidth="1.5"
                className="lp-tassel"
              />
              <circle cx="126" cy={138 + pullY} r="3" fill="#0f172a" opacity=".55" />
            </g>
          </svg>

          {/* স্পষ্ট নির্দেশনা ও সরাসরি সুইচ ট্যাব */}
          <p className="text-[11px] text-emerald-100/80 -mt-2 mb-2.5 text-center">
            {isApply
              ? 'দড়ি টেনে বা নিচে চাপ দিয়ে লগইনে যান'
              : 'দড়ি টেনে বা নিচে চাপ দিয়ে নতুন রেজিস্ট্রেশন খুলুন'}
          </p>

          <div className="inline-flex rounded-full p-1 bg-white/10 border border-white/15 mb-3.5 gap-1">
            <button
              type="button"
              onClick={() => triggerSwitch('login')}
              className={
                'px-4 py-1.5 rounded-full text-xs font-bold transition ' +
                (!isApply ? 'bg-emerald-400 text-slate-950 shadow' : 'text-white/80 hover:text-white')
              }
            >
              সদস্য লগইন
            </button>
            <button
              type="button"
              onClick={() => triggerSwitch('apply')}
              className={
                'px-4 py-1.5 rounded-full text-xs font-bold transition ' +
                (isApply ? 'bg-amber-400 text-slate-950 shadow' : 'text-white/80 hover:text-white')
              }
            >
              নতুন রেজিস্ট্রেশন
            </button>
          </div>
        </div>

        {/* ফর্ম কনটেইনার */}
        {mode === 'login' ? (
          <LoginForm
            supabase={supabase}
            st={st}
            onDone={onDone}
            onShy={setShy}
            onSwitch={() => triggerSwitch('apply')}
          />
        ) : (
          <ApplyForm
            supabase={supabase}
            st={st}
            settings={settings}
            onDone={onDone}
            onMemberJoined={onMemberJoined}
            onShy={setShy}
            onSwitch={() => triggerSwitch('login')}
          />
        )}
      </div>
    </div>
  )
}

/* সেফটি এক্সপোর্ট */
export function Login(props: any) {
  return <AuthPair {...props} initial="login" />
}

export function Apply(props: any) {
  return <AuthPair {...props} initial="apply" />
}

export default AuthPair
