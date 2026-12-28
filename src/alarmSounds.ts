/* অ্যালার্মের সাউন্ড লাইব্রেরি — বান্ডল রিংটোন + যাচাই করা আজান।
   আজানগুলো archive.org-এর উন্মুক্ত অডিও সংগ্রহ থেকে; 2026-12-03-এ
   প্রতিটি ফাইল HTTP রেঞ্জ-চেকে যাচাই করা (206 + audio/mpeg + MP3)।
   ডাউনলোড করা সাউন্ড Cache Storage 'alarm-sounds-v1'-এ থাকে — অফলাইনেও
   ইন-অ্যাপ অ্যালার্ম ইঞ্জিন (alarm.ts) সেখান থেকে বাজায়।
   বাছাই করা সাউন্ড localStorage 'alarm-sound-choice-v1'-এ থাকে এবং
   notifyPrefs-এর 'notify-sound'-এও লেখা হয় (LocalNotifications-এর
   sound নাম হিসেবে — প্লাগইন/APK সাপোর্ট সাপেক্ষে)। */

export type AlarmSound = {
  id: string
  name: string
  desc: string
  kind: 'tone' | 'azan'
  file: string // tones: public/sounds ফাইল; azan: ডাউনলোড ফাইলের নাম
  url?: string // azan: সরাসরি উৎস (প্রিভিউয়ের জন্য)
  size?: number // azan: যাচাই করা বাইট
  source?: string
}

export const TONE_SOUNDS: AlarmSound[] = [
  { id: 'tone:bhorer-sur.mp3', kind: 'tone', file: 'bhorer-sur.mp3', name: 'ভোরের সুর', desc: 'ধীর নরম সাইন সুর · ১৪ সেকেন্ড' },
  { id: 'tone:shanto-sur.mp3', kind: 'tone', file: 'shanto-sur.mp3', name: 'শান্ত সুর', desc: 'দীর্ঘ-স্থায়ী নরম ধ্বনি · ১৪ সেকেন্ড' },
  { id: 'tone:prokritir-hawa.mp3', kind: 'tone', file: 'prokritir-hawa.mp3', name: 'প্রকৃতির হাওয়া', desc: 'নরম বাতাসের শব্দ · ১৬ সেকেন্ড' },
  { id: 'tone:megher-pad.mp3', kind: 'tone', file: 'megher-pad.mp3', name: 'মেঘের প্যাড', desc: 'ধীর কর্ড প্যাড · ১৬ সেকেন্ড' },
  { id: 'tone:brishtir-rimjhim.mp3', kind: 'tone', file: 'brishtir-rimjhim.mp3', name: 'বৃষ্টির রিমঝিম', desc: 'নরম বৃষ্টির শব্দ · ১৫ সেকেন্ড' },
]

const ia = (id: string, file: string) =>
  'https://archive.org/download/' + id.split('/').map(encodeURIComponent).join('/') + '/' + file.split('/').map(encodeURIComponent).join('/')

export const AZAN_SOUNDS: AlarmSound[] = [
  {
    id: 'azan:makkah-fajr', kind: 'azan', file: 'azan-makkah-fajr.mp3',
    name: 'মক্কার আজান (ফজর)', desc: 'মসজিদুল হারাম · মুয়াজ্জিন শেখ ফারুক হাদরাওয়ি',
    url: ia('fajr1', 'AZAN Sheikh Farooq Abdul Rahman Hadhrawi 30 November Fajr Via Islami City.mp3'),
    size: 4590574, source: 'archive.org (Islamic City রেকর্ডিং)',
  },
  {
    id: 'azan:makkah-isha', kind: 'azan', file: 'azan-makkah-isha.mp3',
    name: 'মক্কার আজান (এশা)', desc: 'মসজিদুল হারাম · মুয়াজ্জিন শেখ নায়েফ',
    url: ia('3913MakkahIshaAdhanSheikhNayf', '3-9-13 Makkah Isha Adhan Sheikh Nayf.mp3'),
    size: 2685839, source: 'archive.org',
  },
  {
    id: 'azan:madinah-isha', kind: 'azan', file: 'azan-madinah-isha.mp3',
    name: 'মদিনার আজান (এশা)', desc: 'মসজিদে নববী · শেখ আহমদ আল-হুদাইফি',
    url: ia('December162021MadeenahIsha', '16thDec2021MadeenahIshaSheikhAhmadalHudhaify.mp3'),
    size: 9797916, source: 'archive.org',
  },
  {
    id: 'azan:mishary-fajr', kind: 'azan', file: 'azan-mishary-fajr.mp3',
    name: 'মিশারি রশিদ আল-আফাসির আজান', desc: 'ফজরের আজান · মাকাম হিজাজ',
    url: ia('adhan-call-to-prayer-mishary-rashid-alafasy-fajr-maqam-hijaz-hd-320-kbps-1', 'Adhan (Call to prayer) _ Mishary Rashid Alafasy _ Fajr _ Maqam Hijaz ᴴᴰ (320 kbps) (1).mp3'),
    size: 3588014, source: 'archive.org',
  },
  {
    id: 'azan:haram-asr', kind: 'azan', file: 'azan-haram-asr.mp3',
    name: 'হারামাইনের আজান (আসর)', desc: 'মসজিদুল হারাম রেকর্ডিং · শেখ নুমান',
    url: ia('August12012Adhaan', 'SheikhNumaan_Asr_8-1-12_32kbps.mp3'),
    size: 1119744, source: 'archive.org (Islamic City রেকর্ডিং)',
  },
]

export const ALL_SOUNDS: AlarmSound[] = [...AZAN_SOUNDS, ...TONE_SOUNDS]
export const soundById = (id: string) => ALL_SOUNDS.find(s => s.id === id)

/* ── বাছাই (choice) ── */
const CHOICE_KEY = 'alarm-sound-choice-v1'
export function getSoundChoice(): string {
  try { return localStorage.getItem(CHOICE_KEY) || '' } catch { return '' }
}
export function setSoundChoice(id: string) {
  try { if (id) localStorage.setItem(CHOICE_KEY, id); else localStorage.removeItem(CHOICE_KEY) } catch {}
}

/* ── Cache Storage 'alarm-sounds-v1' ── */
export const SOUND_CACHE = 'alarm-sounds-v1'
const KEY_PREFIX = '/__alarm_sound__/'
const cacheKey = (id: string) => KEY_PREFIX + encodeURIComponent(id)

export async function listDownloadedSounds(): Promise<{ id: string; size: number }[]> {
  try {
    const c = await caches.open(SOUND_CACHE)
    const keys = await c.keys()
    const out: { id: string; size: number }[] = []
    for (const k of keys) {
      const path = new URL(k.url).pathname
      if (!path.startsWith(KEY_PREFIX)) continue
      const res = await c.match(k)
      const len = res ? (await res.clone().blob()).size : 0
      out.push({ id: decodeURIComponent(path.slice(KEY_PREFIX.length)), size: len })
    }
    return out
  } catch { return [] }
}

export async function downloadSound(s: AlarmSound, onPct: (p: number) => void): Promise<void> {
  const c = await caches.open(SOUND_CACHE)
  if (s.kind === 'tone') {
    const { TONE_DATA } = await import('./toneSoundsData')
    const b64 = TONE_DATA[s.file]
    if (!b64) throw new Error('dl')
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    await c.put(cacheKey(s.id), new Response(new Blob([bytes], { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }))
    onPct(100)
    return
  }
  /* আজান: archive.org CORS দেয় না — সরাসরি চেষ্টা, ব্যর্থ হলে /api/azan প্রক্সি */
  let res: Response | null = null
  try { res = await fetch(s.url!); if (!res.ok) res = null } catch { res = null }
  if (!res) {
    res = await fetch('/api/azan?id=' + encodeURIComponent(s.id))
    if (!res.ok) throw new Error('dl')
  }
  const total = Number(res.headers.get('Content-Length') || 0) || s.size || 0
  if (res.body && total > 0) {
    const reader = res.body.getReader()
    const chunks: BlobPart[] = []
    let got = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value); got += value.length
      onPct(Math.min(99, Math.round(got / total * 100)))
    }
    await c.put(cacheKey(s.id), new Response(new Blob(chunks, { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }))
  } else {
    await c.put(cacheKey(s.id), res)
  }
  onPct(100)
}

export async function deleteDownloadedSound(id: string) {
  try { const c = await caches.open(SOUND_CACHE); await c.delete(cacheKey(id)) } catch {}
}

/* প্রিভিউ/ইঞ্জিনের জন্য বাজানোর উৎস: ডাউনলোড থাকলে blob URL, নাহলে সরাসরি */
export async function soundPlaySrc(s: AlarmSound): Promise<string> {
  try {
    const c = await caches.open(SOUND_CACHE)
    const hit = await c.match(cacheKey(s.id))
    if (hit) return URL.createObjectURL(await hit.blob())
  } catch {}
  if (s.kind === 'tone') {
    const { TONE_DATA } = await import('./toneSoundsData')
    return TONE_DATA[s.file] ? 'data:audio/mpeg;base64,' + TONE_DATA[s.file] : ''
  }
  return s.url || ''
}

/* alarm.ts ইন-অ্যাপ ইঞ্জিনের জন্য: বাছাই করা সাউন্ডের src (ক্যাশ অগ্রাধিকার) */
export async function chosenSoundSrc(): Promise<string | null> {
  const id = getSoundChoice()
  if (!id) return null
  const s = soundById(id)
  if (!s) return null
  try {
    const c = await caches.open(SOUND_CACHE)
    const hit = await c.match(cacheKey(id))
    if (hit) return URL.createObjectURL(await hit.blob())
  } catch {}
  if (s.kind === 'tone') {
    const { TONE_DATA } = await import('./toneSoundsData')
    return TONE_DATA[s.file] ? 'data:audio/mpeg;base64,' + TONE_DATA[s.file] : null
  }
  return null
}
