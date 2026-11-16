import { playSound } from './sound'

const LOCK_STORAGE_KEY = 'manobseba-app-lock-v1'
const LOCK_EVENT = 'app-lock-updated'

export interface AppLockConfig {
  enabled: boolean
  pinHash: string | null
  pinSalt: string | null
  biometricCredId: string | null
  biometricEnabled: boolean
  lockOnBackground: boolean
  locked: boolean
}

const DEFAULT_CONFIG: AppLockConfig = {
  enabled: false,
  pinHash: null,
  pinSalt: null,
  biometricCredId: null,
  biometricEnabled: false,
  lockOnBackground: true,
  locked: false,
}

export function getAppLockConfig(): AppLockConfig {
  try {
    const raw = localStorage.getItem(LOCK_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_CONFIG }
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

function saveAppLockConfig(next: AppLockConfig) {
  try {
    localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(next))
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCK_EVENT, { detail: next }))
  }
}

export function subscribeAppLock(cb: (cfg: AppLockConfig) => void): () => void {
  const handler = () => cb(getAppLockConfig())
  if (typeof window !== 'undefined') {
    window.addEventListener(LOCK_EVENT, handler)
    window.addEventListener('storage', handler)
    return () => {
      window.removeEventListener(LOCK_EVENT, handler)
      window.removeEventListener('storage', handler)
    }
  }
  return () => {}
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}:msf-lock`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(input)
    const digest = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(digest))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback deterministic hash when subtle crypto is unavailable in non-HTTPS test contexts
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

export function randomSalt(): string {
  const arr = new Uint8Array(12)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr)
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(arr)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function setAppLockPin(pin: string): Promise<AppLockConfig> {
  const cur = getAppLockConfig()
  const salt = randomSalt()
  const pinHash = await hashPin(pin, salt)
  const next: AppLockConfig = {
    ...cur,
    enabled: true,
    pinHash,
    pinSalt: salt,
    locked: false,
  }
  saveAppLockConfig(next)
  playSound('success')
  return next
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  const cur = getAppLockConfig()
  if (!cur.pinHash || !cur.pinSalt) return false
  const candidate = await hashPin(pin, cur.pinSalt)
  if (candidate === cur.pinHash) {
    saveAppLockConfig({ ...cur, locked: false })
    playSound('success')
    return true
  }
  playSound('error')
  return false
}

export function setAppLockState(locked: boolean) {
  const cur = getAppLockConfig()
  if (!cur.enabled) return
  saveAppLockConfig({ ...cur, locked })
}

export function toggleLockOnBackground(on: boolean) {
  const cur = getAppLockConfig()
  saveAppLockConfig({ ...cur, lockOnBackground: on })
  playSound('toggle')
}

export function disableAppLock() {
  saveAppLockConfig({ ...DEFAULT_CONFIG })
  playSound('toggle')
}

function b64UrlEncode(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let str = ''
  bytes.forEach(b => {
    str += String.fromCharCode(b)
  })
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64UrlDecode(str: string): ArrayBuffer {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4))
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !!navigator.credentials
  )
}

export async function registerBiometricPasskey(
  userLabel: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isWebAuthnSupported()) {
    return {
      ok: false,
      error: 'এই ব্রাউজার বা ডিভাইসে বায়োমেট্রিক WebAuthn সুবিধা সক্রিয় নেই। পিন লক ব্যবহার করুন।',
    }
  }
  try {
    const challenge = new Uint8Array(32)
    crypto.getRandomValues(challenge)
    const userId = new TextEncoder().encode((userLabel || 'member').slice(0, 32))

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'মানবসেবা ফাউন্ডেশন',
        },
        user: {
          id: userId,
          name: userLabel || 'member@manobseba',
          displayName: userLabel || 'সদস্য',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'preferred',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null

    if (!credential) {
      return { ok: false, error: 'বায়োমেট্রিক নিবন্ধন সম্পন্ন হয়নি।' }
    }

    const credId = b64UrlEncode(credential.rawId)
    const cur = getAppLockConfig()
    saveAppLockConfig({
      ...cur,
      enabled: true,
      biometricCredId: credId,
      biometricEnabled: true,
      locked: false,
    })
    playSound('success')
    return { ok: true }
  } catch (err: any) {
    const msg = String(err?.message || err?.name || '')
    if (/notallowed|security|policy|iframe|feature/i.test(msg)) {
      return {
        ok: false,
        error:
          'এই এমবেডেড প্রিভিউ ফ্রেমে বা ডিভাইসে বায়োমেট্রিক অনুমতি সীমিত। পিন লক সম্পূর্ণভাবে কাজ করবে।',
      }
    }
    return { ok: false, error: 'বায়োমেট্রিক সেটআপ ব্যর্থ: ' + msg }
  }
}

export async function verifyBiometricPasskey(): Promise<{ ok: boolean; error?: string }> {
  const cur = getAppLockConfig()
  if (!isWebAuthnSupported() || !cur.biometricCredId) {
    return { ok: false, error: 'বায়োমেট্রিক নিবন্ধিত নেই।' }
  }
  try {
    const challenge = new Uint8Array(32)
    crypto.getRandomValues(challenge)
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: b64UrlDecode(cur.biometricCredId),
            type: 'public-key',
          },
        ],
        userVerification: 'preferred',
        timeout: 60000,
      },
    })
    if (!assertion) {
      return { ok: false, error: 'বায়োমেট্রিক যাচাই ব্যর্থ হয়েছে।' }
    }
    saveAppLockConfig({ ...cur, locked: false })
    playSound('success')
    return { ok: true }
  } catch (err: any) {
    playSound('error')
    return {
      ok: false,
      error: 'বায়োমেট্রিক যাচাই হয়নি। দয়া করে পিন দিয়ে আনলক করুন।',
    }
  }
}

export function removeBiometricPasskey() {
  const cur = getAppLockConfig()
  const stillHasPin = Boolean(cur.pinHash)
  saveAppLockConfig({
    ...cur,
    biometricCredId: null,
    biometricEnabled: false,
    enabled: stillHasPin ? cur.enabled : false,
    locked: false,
  })
  playSound('toggle')
}
