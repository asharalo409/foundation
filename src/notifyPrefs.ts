import { AYAT, HADITH } from './HomeExtras'
import { getCfg } from './alarm'

/* বিজ্ঞপ্তির ধরন ও পছন্দ (I1/I2) —
   ব্যবহারকারীর পছন্দ localStorage-এ; অ্যাডমিনের "মৌলিক" (আবশ্যিক) নির্ধারণ
   settings.features.notify_mandatory-তে থাকে। আবশ্যিক ধরন ব্যবহারকারী
   বন্ধ করতে পারে না — টগল লক দেখায়। */

export type NotifyCat = 'verse' | 'prayer' | 'news' | 'notices' | 'tools' | 'birthdays'
export const NOTIFY_CATS: { key: NotifyCat; label: string; desc: string }[] = [
  { key: 'verse', label: 'প্রতিদিনের আয়াত ও হাদিস', desc: 'প্রতিদিন সকাল ৬টায় আজকের আয়াত ও হাদিস' },
  { key: 'prayer', label: 'নামাজের সময়', desc: 'ওয়াক্ত শুরু হলে অ্যালার্ম/বিজ্ঞপ্তি (বিস্তারিত নামাজ সেকশনে)' },
  { key: 'news', label: 'সংবাদ', desc: 'অ্যাপ খুললে নতুন প্রধান সংবাদ থাকলে জানানো হয়' },
  { key: 'notices', label: 'ফাউন্ডেশনের নোটিশ ও আপডেট', desc: 'নতুন নোটিশ এলে সাথে সাথে জানানো হয়' },
  { key: 'tools', label: 'টুলস রিমাইন্ডার', desc: 'প্রতিদিন রাত ৮টায় দরকারি টুলসের কথা মনে করিয়ে দেওয়া' },
  { key: 'birthdays', label: 'জন্মদিনের মনে করানো', desc: 'কোনো সদস্যের জন্মদিন যেদিন, সেদিন অ্যাপ খুললে জানানো হয়' },
]

const PREF_KEY = 'notify-prefs-v1'
const DEF: Record<string, boolean> = { verse: true, news: true, notices: true, tools: false, birthdays: true }

export function getNotifyPrefs(): Record<string, boolean> {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') } } catch { return { ...DEF } }
}
export function setNotifyPref(cat: NotifyCat, on: boolean) {
  const p = { ...getNotifyPrefs(), [cat]: on }
  try { localStorage.setItem(PREF_KEY, JSON.stringify(p)) } catch {}
  try { window.dispatchEvent(new CustomEvent('notify-prefs')) } catch {}
}

export function getMandatory(settings: any): Record<string, boolean> {
  const m = settings?.features?.notify_mandatory
  return m && typeof m === 'object' ? m : {}
}

/* কার্যকর অবস্থা: আবশ্যিক হলে on=true ও locked=true */
export function effectiveNotify(settings: any): Record<NotifyCat, { on: boolean; locked: boolean }> {
  const prefs = getNotifyPrefs()
  const mand = getMandatory(settings)
  const out = {} as Record<NotifyCat, { on: boolean; locked: boolean }>
  for (const { key } of NOTIFY_CATS) {
    const locked = !!mand[key]
    const userOn = key === 'prayer' ? getCfg().on : prefs[key] !== false
    out[key] = { on: locked ? true : userOn, locked }
  }
  return out
}

/* নোটিফিকেশন সাউন্ড (রিংটোন পছন্দ) */
export function getNotifySound(): string {
  try { return localStorage.getItem('notify-sound') || '' } catch { return '' }
}
export function setNotifySound(f: string) {
  try { localStorage.setItem('notify-sound', f) } catch {}
}

function capLN(): any | null {
  try { return (window as any).Capacitor?.Plugins?.LocalNotifications || null } catch { return null }
}

export function todaysVerse() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 0)
  const doy = Math.floor((now.getTime() - start.getTime()) / 86400000)
  return { ayat: AYAT[doy % AYAT.length], hadith: HADITH[doy % HADITH.length] }
}

let immId = 4300

/* সাথে সাথে একটি বিজ্ঞপ্তি দেখাও (APK: লোকাল নোটিফিকেশন; ব্রাউজার: Notification API) */
export async function fireNow(title: string, body: string) {
  const ln = capLN()
  const sound = getNotifySound()
  if (ln) {
    try {
      const perm = await ln.checkPermissions().catch(() => null)
      if (perm?.display !== 'granted') return
      await ln.schedule({
        notifications: [{
          id: immId++ % 4400,
          title, body,
          schedule: { at: new Date(Date.now() + 1200), allowWhileIdle: true },
          ...(sound ? { sound: sound.replace(/\.(mp3|ogg)$/, '') } : {}),
        }],
      })
      return
    } catch {}
  }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body, icon: './icon-192.png' })
    }
  } catch {}
}

const VERSE_ID = 4200
const TOOLS_ID = 4205

/* প্রতিদিনের আয়াত (সকাল ৬টা) ও টুলস রিমাইন্ডার (রাত ৮টা) শিডিউল —
   শুধু Capacitor APK-তে সত্যিকারের শিডিউল হয়; ব্রাউজারে ভবিষ্যৎ শিডিউল সম্ভব নয়। */
export async function scheduleDaily(settings: any) {
  const ln = capLN()
  if (!ln) return
  const eff = effectiveNotify(settings)
  try {
    const perm = await ln.checkPermissions().catch(() => null)
    if (perm?.display !== 'granted') return
    await ln.cancel({ notifications: [{ id: VERSE_ID }, { id: TOOLS_ID }] }).catch(() => {})
    const sound = getNotifySound()
    const notifs: any[] = []
    if (eff.verse.on) {
      const { ayat, hadith } = todaysVerse()
      const at = new Date(); at.setHours(6, 0, 0, 0)
      if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1)
      notifs.push({
        id: VERSE_ID,
        title: 'আজকের আয়াত ও হাদিস',
        body: '“' + ayat.bn + '” — ' + ayat.ref + ' · হাদিস: “' + hadith.bn + '”',
        schedule: { at, every: 'day', allowWhileIdle: true },
        ...(sound ? { sound: sound.replace(/\.(mp3|ogg)$/, '') } : {}),
      })
    }
    if (eff.tools.on) {
      const at = new Date(); at.setHours(20, 0, 0, 0)
      if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1)
      notifs.push({
        id: TOOLS_ID,
        title: 'দরকারি টুলস',
        body: 'যাকাত হিসাব, নামাজের ক্যালেন্ডারসহ সব টুলস অ্যাপের টুলস পেজে — একবার দেখে নিন।',
        schedule: { at, every: 'day', allowWhileIdle: true },
        ...(sound ? { sound: sound.replace(/\.(mp3|ogg)$/, '') } : {}),
      })
    }
    if (notifs.length) await ln.schedule({ notifications: notifs })
  } catch {}
}

/* নতুন নোটিশ এলে জানাও (অ্যাপ খোলা অবস্থায় যাচাই হয়) */
export function checkNoticesAndNotify(notices: any[], settings: any) {
  if (!notices?.length) return
  const eff = effectiveNotify(settings)
  const newest = notices[0]
  const stamp = String(newest.created_at || newest.id || '')
  let last = ''
  try { last = localStorage.getItem('last-notice-seen') || '' } catch {}
  try { localStorage.setItem('last-notice-seen', stamp) } catch {}
  if (last && stamp && stamp !== last && eff.notices.on) {
    fireNow('ফাউন্ডেশনের নতুন নোটিশ', newest.title || 'নতুন আপডেট এসেছে')
  }
}

/* নতুন প্রধান সংবাদ থাকলে জানাও (অ্যাপ খুললে যাচাই হয়) */
export async function checkNewsAndNotify(settings: any) {
  const eff = effectiveNotify(settings)
  if (!eff.news.on) return
  try {
    const r = await fetch('/api/news')
    if (!r.ok) return
    const j = await r.json()
    const first = (j.items || [])[0]
    if (!first?.link) return
    const last = localStorage.getItem('last-news-seen') || ''
    try { localStorage.setItem('last-news-seen', first.link) } catch {}
    if (last && last !== first.link) fireNow('নতুন সংবাদ', first.title || '')
  } catch {}
}

/* সব শিডিউল একসাথে হালনাগাদ (App থেকে settings এলেই ডাকা হয়) */
export function syncNotifications(settings: any) {
  scheduleDaily(settings)
  checkNewsAndNotify(settings)
}
