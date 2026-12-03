import React, { useEffect, useState } from 'react'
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
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="inline-block mr-1 -mt-0.5 text-emerald-600 shrink-0">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

/* --- সিএসএস অ্যানিমেশন --- */
const CSS = `
.lp-card-enter{animation:lp-card-in .35s cubic-bezier(.22,1,.36,1)}
@keyframes lp-card-in{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.lp-card-enter{animation:none}}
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
const MINT = '#6349EB'
const inputCls =
  'w-full h-11 rounded-xl bg-white border border-slate-200 focus:border-[#6349EB] text-slate-900 placeholder:text-slate-400 text-sm outline-none transition shadow-[0_1px_2px_rgba(16,24,40,.04)]'

function Field({ icon, right, ...p }: any) {
  return (
    <div className="relative flex items-center">
      {icon && <span className="absolute left-3 text-slate-400 pointer-events-none">{icon}</span>}
      <input {...p} className={inputCls + (icon ? ' pl-10' : ' px-3.5') + (right ? ' pr-10' : ' pr-3.5')} />
      {right}
    </div>
  )
}

function Brand({ st, title, sub }: any) {
  return (
    <div className="text-center space-y-1.5 mb-5">
      <div className="mx-auto w-16 h-16 rounded-[20px] overflow-hidden flex items-center justify-center bg-white ring-1 ring-slate-200/80"
        style={{ boxShadow: '0 14px 28px -12px rgba(99,73,235,.45)' }}>
        {st?.logo_url ? (
          <img src={st.logo_url} className="w-full h-full object-cover" alt="logo" />
        ) : (
          <span className="text-2xl font-extrabold" style={{ color: MINT }}>{(st?.org_name || 'ম').slice(0, 1)}</span>
        )}
      </div>
      <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">{title}</h1>
      <p className="text-slate-500 text-xs">{sub}</p>
    </div>
  )
}

/* আধুনিক সাদা কার্ড — উপরে মিন্ট গ্র্যাডিয়েন্ট স্ট্রিপ */
function Glass({ children, mode }: any) {
  const isReg = mode === 'apply'
  return (
    <div
      key={mode}
      className="lp-card-enter relative bg-white rounded-3xl border border-slate-200/70 overflow-hidden text-slate-900"
      style={{ boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 24px 48px -20px rgba(38,24,92,.25)' }}
    >
      <div className="h-1.5" style={{
        background: isReg
          ? 'linear-gradient(90deg, #F59E0B, #FBBF24, #6349EB)'
          : 'linear-gradient(90deg, #6349EB, #8B66FF, #AF50FF)',
      }} />
      <div className="p-5 sm:p-6">{children}</div>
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
            <button type="button" className="absolute right-3 text-slate-400 hover:text-slate-600" onClick={() => setShow(!show)}>
              {show ? <EyeIco /> : <EyeOffIco />}
            </button>
          }
        />
        <div className="text-right">
          <button type="button" className="text-xs font-semibold hover:underline" style={{ color: MINT }} onClick={forgot}>
            পাসওয়ার্ড ভুলে গেছেন?
          </button>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full text-white font-bold h-11 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60 transition hover:brightness-110 shadow-[0_10px_20px_-8px_rgba(99,73,235,.55)]"
          style={{ background: 'linear-gradient(150deg, #7447F5, #6349EB 55%, #5234C9)' }}
        >
          {busy ? 'যাচাই হচ্ছে...' : <>লগইন করুন <ArrowRightIco /></>}
        </button>
        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-2 text-[10px] text-slate-400">অথবা</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={googleLogin}
          className="w-full h-11 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 shadow-[0_1px_2px_rgba(16,24,40,.05)]"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          <span>Google দিয়ে লগইন করুন</span>
        </button>
        {msg && <p className={'text-xs text-center font-medium ' + (ok ? 'text-emerald-600' : 'text-rose-600')}>{msg}</p>}
      </form>
      <p className="text-center text-xs text-slate-500 mt-4">
        নতুন সদস্য হতে চান?{' '}
        <button type="button" onClick={onSwitch} className="underline font-bold" style={{ color: MINT }}>
          রেজিস্ট্রেশন করুন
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
            <button type="button" className="absolute right-3 text-slate-400 hover:text-slate-600" onClick={() => setShowPass(!showPass)}>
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
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 space-y-1.5">
          <Field
            icon={<KeyIco />}
            placeholder="গোপন কোড (থাকলে দিন — অপেক্ষা লাগবে না)"
            value={f.join_code}
            onChange={(e: any) => set('join_code', e.target.value)}
          />
          <p className="text-[11px] leading-snug text-amber-800">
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
          className="w-full font-bold h-11 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60 transition text-white hover:brightness-110 shadow-[0_10px_20px_-8px_rgba(99,73,235,.55)]"
          style={{ background: 'linear-gradient(150deg, #7447F5, #6349EB 55%, #5234C9)' }}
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
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : statusKind === 'pending'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200')
            }
          >
            {msg}
          </div>
        )}
      </form>
      <p className="text-center text-xs text-slate-500 mt-3.5">
        আগে থেকেই সদস্য?{' '}
        <button type="button" onClick={onSwitch} className="underline font-bold" style={{ color: MINT }}>
          লগইন করুন
        </button>
      </p>
    </Glass>
  )
}

/* --- মূল AuthPair মঞ্চ — আধুনিক, পরিষ্কার অথ টেমপ্লেট --- */
export function AuthPair({ supabase, settings, onDone, onMemberJoined, initial = 'login' }: any) {
  const st = useBrand(supabase)
  const [mode, setMode] = useState<'login' | 'apply'>(initial === 'apply' ? 'apply' : 'login')

  useEffect(() => {
    setMode(initial === 'apply' ? 'apply' : 'login')
  }, [initial])

  function triggerSwitch(target?: 'login' | 'apply') {
    playSound('tap')
    setMode(prev => target || (prev === 'login' ? 'apply' : 'login'))
  }

  const isApply = mode === 'apply'
  const org = st?.org_name || settings?.org_name || 'মানবসেবা ফাউন্ডেশন'

  return (
    <div className="relative overflow-hidden rounded-3xl px-3.5 py-8 sm:py-10">
      <style>{CSS}</style>

      {/* হালকা মিন্ট-ল্যাভেন্ডার ওয়াশ + সূক্ষ্ম ডট প্যাটার্ন */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          'radial-gradient(560px 300px at 88% -6%, rgba(175,80,255,.16), transparent 60%),' +
          'radial-gradient(520px 320px at -8% 108%, rgba(99,73,235,.14), transparent 58%),' +
          'linear-gradient(170deg, #F5F2FF 0%, #EFEBFD 52%, #F8F6FE 100%)',
      }} />
      <div className="absolute inset-0 pointer-events-none opacity-[.35]" style={{
        backgroundImage: 'radial-gradient(rgba(99,73,235,.20) 1px, transparent 1.4px)',
        backgroundSize: '22px 22px',
        maskImage: 'radial-gradient(90% 60% at 50% 0%, black, transparent)',
        WebkitMaskImage: 'radial-gradient(90% 60% at 50% 0%, black, transparent)',
      }} />

      <div className="relative z-10 w-full max-w-sm mx-auto space-y-4">
        {/* পরিচিতি */}
        <div className="text-center space-y-1">
          <p className="text-[15px] font-extrabold tracking-tight text-slate-900">{org}</p>
          <p className="text-xs text-slate-500">মানুষের পাশে, মানবতার পাশে</p>
        </div>

        {/* লগইন / রেজিস্ট্রেশন ট্যাব */}
        <div className="flex rounded-2xl p-1 bg-white/80 border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,.05)] gap-1">
          <button
            type="button"
            onClick={() => triggerSwitch('login')}
            className={
              'flex-1 py-2.5 rounded-xl text-sm font-bold transition ' +
              (!isApply ? 'text-white shadow-[0_8px_16px_-6px_rgba(99,73,235,.55)]' : 'text-slate-500 hover:text-slate-800')
            }
            style={!isApply ? { background: 'linear-gradient(150deg, #7447F5, #6349EB 55%, #5234C9)' } : undefined}
          >
            সদস্য লগইন
          </button>
          <button
            type="button"
            onClick={() => triggerSwitch('apply')}
            className={
              'flex-1 py-2.5 rounded-xl text-sm font-bold transition ' +
              (isApply ? 'text-white shadow-[0_8px_16px_-6px_rgba(99,73,235,.55)]' : 'text-slate-500 hover:text-slate-800')
            }
            style={isApply ? { background: 'linear-gradient(150deg, #7447F5, #6349EB 55%, #5234C9)' } : undefined}
          >
            নতুন রেজিস্ট্রেশন
          </button>
        </div>

        {/* ফর্ম কনটেইনার */}
        {mode === 'login' ? (
          <LoginForm
            supabase={supabase}
            st={st}
            onDone={onDone}
            onSwitch={() => triggerSwitch('apply')}
          />
        ) : (
          <ApplyForm
            supabase={supabase}
            st={st}
            settings={settings}
            onDone={onDone}
            onMemberJoined={onMemberJoined}
            onSwitch={() => triggerSwitch('login')}
          />
        )}

        <p className="text-center text-[11px] text-slate-400">
          আপনার তথ্য নিরাপদে সংরক্ষিত থাকে — পাসওয়ার্ড কখনোই শেয়ার করবেন না।
        </p>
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
