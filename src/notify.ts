import { getCfg, eventsFor } from './alarm'
import { getNotifySound } from './notifyPrefs'

/* নামাজের লোকাল নোটিফিকেশন —
   • ইনস্টল করা APK (Capacitor) বিল্ডে: window.Capacitor.Plugins.LocalNotifications
     থাকলে সেটি দিয়ে আজ ও কালকের চালু ওয়াক্তগুলো সত্যিকারের শিডিউল করা হয় —
     অ্যাপ বন্ধ থাকলেও অ্যালার্ম বাজবে। প্লাগইনটি রানটাইমে খোঁজা হয়, তাই
     package.json-এ না থাকলেও ওয়েব বিল্ড ভাঙে না; APK বিল্ডে প্লাগইন
     ইনস্টল থাকলেই এটি সক্রিয় হবে।
   • ব্রাউজারে: ভবিষ্যতের নোটিফিকেশন শিডিউল করার নির্ভরযোগ্য উপায় নেই,
     তাই এখানে alarm.ts-র ইন-অ্যাপ ইঞ্জিন (অ্যাপ খোলা থাকলে) + Notification API
     কাজ করে। এই সীমাবদ্ধতা সেটিংসে স্পষ্ট লেখা থাকে। */

export type NotifyStatus = 'capacitor' | 'browser' | 'off'

const ID_BASE = 4100

function capLN(): any | null {
  try {
    const cap = (window as any).Capacitor
    return cap?.Plugins?.LocalNotifications || null
  } catch { return null }
}

export function notifyStatus(): NotifyStatus {
  if (capLN()) return 'capacitor'
  if (typeof Notification !== 'undefined') return 'browser'
  return 'off'
}

let scheduledOnce = false

export async function schedulePrayerNotifications(): Promise<NotifyStatus> {
  const st = notifyStatus()
  const cfg = getCfg()
  const ln = capLN()
  if (!ln) return st
  try {
    if (!cfg.on) {
      await ln.cancel({ notifications: rangeIds() }).catch(() => {})
      return st
    }
    let perm = await ln.checkPermissions().catch(() => null)
    if (perm?.display !== 'granted') {
      perm = await ln.requestPermissions().catch(() => null)
      if (perm?.display !== 'granted') return st
    }
    const now = Date.now()
    const notifs: any[] = []
    const sound = getNotifySound()
    let idx = 0
    for (const off of [0, 1]) {
      for (const ev of eventsFor(new Date(now + off * 86400000), cfg)) {
        if (ev.at <= now + 30000) continue
        notifs.push({
          id: ID_BASE + idx++,
          title: ev.label,
          body: 'নামাজের সময় হয়েছে',
          schedule: { at: new Date(ev.at), allowWhileIdle: true },
          smallIcon: 'ic_stat_icon_config_sample',
          ...(sound ? { sound: sound.replace(/\.(mp3|ogg)$/, '') } : {}),
        })
      }
    }
    await ln.cancel({ notifications: rangeIds() }).catch(() => {})
    if (notifs.length) await ln.schedule({ notifications: notifs })
  } catch {}
  return st
}

function rangeIds() {
  return Array.from({ length: 60 }, (_, i) => ({ id: ID_BASE + i }))
}

/* একবার চালু করলে: এখনই শিডিউল + alarm-cfg বদলালেই আবার শিডিউল।
   alarm.ts-র saveCfg() 'alarm-cfg' ইভেন্ট ছোঁড়ে। */
export function initPrayerNotifications() {
  if (scheduledOnce) return
  scheduledOnce = true
  schedulePrayerNotifications()
  try {
    window.addEventListener('alarm-cfg', () => { schedulePrayerNotifications() })
  } catch {}
}
