import { playSound } from './sound'

const USER_FEATURES_KEY = 'manobseba-user-features-v1'

export interface FeatureControlItem {
  key: string
  label: string
  desc: string
  group: 'core' | 'home'
}

export const USER_FEATURE_ITEMS: FeatureControlItem[] = [
  {
    key: 'notice_ticker',
    label: 'নোটিশ টিকার (টিঙ্কার)',
    desc: 'উপরের চলমান নোটিশ ও জরুরি বার্তার পট্টি',
    group: 'core',
  },
  {
    key: 'ai_assistant',
    label: 'এআই অ্যাসিস্ট্যান্ট (মানবসেবা AI)',
    desc: 'ভাসমান এআই চ্যাট বাটন ও স্মার্ট সহকারী',
    group: 'core',
  },
  {
    key: 'clock',
    label: 'সময় ও ইসলামিক ক্যালেন্ডার',
    desc: 'হোম পেজের ঘড়ি, তারিখ ও নামাজের সময়',
    group: 'home',
  },
  {
    key: 'home_actions',
    label: 'দ্রুত আবেদন ও হটলাইন',
    desc: 'রক্তদান, সাহায্য আবেদন ও যোগাযোগ বাটন',
    group: 'home',
  },
  {
    key: 'home_blood',
    label: 'জরুরি রক্তের আবেদন বোর্ড',
    desc: 'রক্তের জরুরি আবেদন ও রক্তদাতা তথ্য',
    group: 'home',
  },
  {
    key: 'home_summary',
    label: 'এক নজরে ফাউন্ডেশন কার্ড',
    desc: 'মোট সদস্য, প্রকল্প ও AI সারসংক্ষেপ কার্ড',
    group: 'home',
  },
  {
    key: 'home_progress',
    label: 'তহবিল সংগ্রহ প্রোগ্রেস বার',
    desc: 'সংগৃহীত অনুদান বনাম লক্ষ্যমাত্রা অগ্রগতি',
    group: 'home',
  },
  {
    key: 'home_donations',
    label: 'সাম্প্রতিক অনুদান তালিকা',
    desc: 'সর্বশেষ ৫টি অনুদান লেনদেনের তালিকা',
    group: 'home',
  },
  {
    key: 'home_projects',
    label: 'চলমান প্রকল্পসমূহ',
    desc: 'হোম পেজে চলমান প্রকল্পের কার্ডসমূহ',
    group: 'home',
  },
  {
    key: 'home_committee',
    label: 'কার্যনির্বাহী কমিটি',
    desc: 'হোম পেজে দায়িত্বশীল কমিটির তালিকা',
    group: 'home',
  },
  {
    key: 'home_notices',
    label: 'সর্বশেষ নোটিশ ও গ্যালারি',
    desc: 'ঘোষণা এবং কার্যক্রমের ছবির গ্যালারি',
    group: 'home',
  },
  {
    key: 'home_map',
    label: 'ইন্টারেক্টিভ ত্রাণ মানচিত্র',
    desc: 'হোম পেজে ত্রাণ ও সহায়তা ক্যাম্পের লোকেশন ম্যাপ',
    group: 'home',
  },
  {
    key: 'home_activity',
    label: 'সাম্প্রতিক কার্যক্রম ফিড',
    desc: 'সর্বশেষ অনুদান, নতুন সদস্য ও আসন্ন ইভেন্টের ফিড',
    group: 'home',
  },
]

let cur: Record<string, boolean> = {}
let userPrefsCache: Record<string, boolean> | null = null
const listeners = new Set<() => void>()

function loadUserPrefs(): Record<string, boolean> {
  if (userPrefsCache) return userPrefsCache
  const prefs: Record<string, boolean> = {}
  try {
    const raw = localStorage.getItem(USER_FEATURES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        Object.assign(prefs, parsed)
      }
    } else {
      // Legacy preference migration
      if (localStorage.getItem('hideTicker') === '1') prefs.notice_ticker = false
      if (localStorage.getItem('showAi') === '0') prefs.ai_assistant = false
      if (Object.keys(prefs).length > 0) {
        localStorage.setItem(USER_FEATURES_KEY, JSON.stringify(prefs))
      }
    }
  } catch {}
  userPrefsCache = prefs
  return prefs
}

function notifyFeatureListeners() {
  listeners.forEach(fn => {
    try {
      fn()
    } catch {}
  })
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('user-features-updated'))
  }
}

export const setFeatures = (f: any) => {
  cur = f && typeof f === 'object' ? f : {}
}

export const isGlobalFeatureOn = (k: string) => cur[k] !== false

export const getUserFeaturePrefs = (): Record<string, boolean> => ({ ...loadUserPrefs() })

export const isUserFeatureOn = (k: string) => loadUserPrefs()[k] !== false

export function setUserFeaturePref(k: string, on: boolean) {
  const prefs = { ...loadUserPrefs(), [k]: on }
  userPrefsCache = prefs
  try {
    localStorage.setItem(USER_FEATURES_KEY, JSON.stringify(prefs))
    if (k === 'notice_ticker') localStorage.setItem('hideTicker', on ? '0' : '1')
    if (k === 'ai_assistant') localStorage.setItem('showAi', on ? '1' : '0')
  } catch {}
  playSound('toggle')
  notifyFeatureListeners()
}

export function resetUserFeaturePrefs() {
  userPrefsCache = {}
  try {
    localStorage.removeItem(USER_FEATURES_KEY)
    localStorage.setItem('hideTicker', '0')
    localStorage.setItem('showAi', '1')
  } catch {}
  playSound('toggle')
  notifyFeatureListeners()
}

export function subscribeUserFeatures(cb: () => void): () => void {
  listeners.add(cb)
  if (typeof window !== 'undefined') {
    const onWin = () => cb()
    window.addEventListener('user-features-updated', onWin)
    return () => {
      listeners.delete(cb)
      window.removeEventListener('user-features-updated', onWin)
    }
  }
  return () => {
    listeners.delete(cb)
  }
}

export const feat = (k: string) => cur[k] !== false && loadUserPrefs()[k] !== false
