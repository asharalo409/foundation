import { useEffect, useRef, useState } from 'react'
import { Download, Pause, Play, Trash2 } from 'lucide-react'
import { setNotifySound } from './notifyPrefs'
import { schedulePrayerNotifications } from './notify'
import { getCfg, saveCfg } from './alarm'
import { AZAN_SOUNDS, TONE_SOUNDS, deleteDownloadedSound, downloadSound, getSoundChoice, listDownloadedSounds, setSoundChoice, soundById, soundPlaySrc } from './alarmSounds'
import type { AlarmSound } from './alarmSounds'
import { Ic } from './UI'
import { playSound } from './sound'
import { bn } from './MiniTools'

/* অ্যালার্মের সাউন্ড লাইব্রেরি — যাচাই করা আজান (archive.org) + বান্ডল
   রিংটোন। প্রতিটি সাউন্ড: শুনুন, ডাউনলোড করুন (Cache Storage
   'alarm-sounds-v1' — অফলাইনে চলবে), "সেট করুন" চাপলে সেটি অ্যাপের
   অ্যালার্ম/বিজ্ঞপ্তির শব্দ হয় (ইন-অ্যাপ ইঞ্জিন + LocalNotifications
   নাম — প্লাগইন সাপোর্ট সাপেক্ষে)।
   সত্য কথা: ফোনের সিস্টেম রিংটোন কোনো অ্যাপ বদলাতে পারে না — ফাইলটি
   নামিয়ে ফোনের Settings → Sound থেকে নিজে বসাতে হয়। */

export const TONES: { file: string; name: string; desc: string }[] =
  TONE_SOUNDS.map(s => ({ file: s.file, name: s.name, desc: s.desc }))

const fmtMB = (b: number) => bn((b / 1048576).toFixed(1)) + ' MB'

export default function Ringtones() {
  const [choice, setChoice] = useState(getSoundChoice())
  const [playing, setPlaying] = useState('')
  const [dl, setDl] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState<{ id: string; size: number }[]>([])
  const [err, setErr] = useState('')
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const refreshSaved = () => listDownloadedSounds().then(setSaved).catch(() => {})
  useEffect(() => { refreshSaved() }, [])
  const savedIds = new Set(saved.map(s => s.id))
  const totalSize = saved.reduce((t, s) => t + s.size, 0)

  async function preview(s: AlarmSound) {
    if (playing === s.id) {
      audioRef.current?.pause()
      setPlaying('')
      return
    }
    if (!audioRef.current) audioRef.current = new Audio()
    audioRef.current.pause()
    audioRef.current.src = await soundPlaySrc(s)
    audioRef.current.onended = () => setPlaying('')
    audioRef.current.play().catch(() => setErr('শব্দটি বাজানো যায়নি — ইন্টারনেট সংযোগ দেখুন (ডাউনলোড করা থাকলে অফলাইনেও বাজে)।'))
    setPlaying(s.id)
  }

  async function doDownload(s: AlarmSound) {
    if (dl[s.id] != null) return
    setErr('')
    setDl(d => ({ ...d, [s.id]: 0 }))
    try {
      await downloadSound(s, p => setDl(d => ({ ...d, [s.id]: p })))
      refreshSaved()
    } catch {
      setErr('"' + s.name + '" ডাউনলোড হয়নি — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')
    }
    setDl(d => { const n = { ...d }; delete n[s.id]; return n })
  }

  async function doDelete(id: string) {
    await deleteDownloadedSound(id)
    refreshSaved()
  }

  function useSound(s: AlarmSound) {
    playSound('tap')
    if (choice === s.id) {
      setChoice('')
      setSoundChoice('')
      setNotifySound('')
    } else {
      setChoice(s.id)
      setSoundChoice(s.id)
      /* LocalNotifications-এর sound নাম (APK-তে ফাইল বান্ডল থাকলে বাজে) */
      setNotifySound(s.file)
      /* ইন-অ্যাপ ইঞ্জিন যেন এই শব্দই বাজায়: শব্দের ধরন 'আজান' মোডে রাখুন */
      const cfg = getCfg()
      if (cfg.sound !== 'adhan') saveCfg({ ...cfg, sound: 'adhan' })
    }
    schedulePrayerNotifications()
  }

  const row = (s: AlarmSound) => {
    const active = choice === s.id
    const isSaved = savedIds.has(s.id)
    const p = dl[s.id]
    return (
      <div key={s.id} className={'bg-white rounded-2xl border p-3.5 flex items-center gap-3 shadow-sm ' + (active ? 'ring-2' : 'border-slate-200/70')}
        style={active ? { ['--tw-ring-color' as any]: '#6349EB' } : undefined}>
        <button type="button" aria-label="শুনুন" onClick={() => preview(s)}
          className="w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0"
          style={{ background: s.kind === 'azan' ? 'linear-gradient(150deg,#059669,#0d9488)' : 'linear-gradient(150deg,#8B66FF,#6349EB)' }}>
          <Ic i={playing === s.id ? Pause : Play} s={18} />
        </button>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-sm">{s.name} {active && <span className="text-[10px] text-white px-1.5 py-0.5 rounded-md align-middle" style={{ background: '#6349EB' }}>অ্যালার্মে সেট করা</span>}</span>
          <span className="block text-[11px] text-gray-500">{s.desc}{s.size ? ' · ' + fmtMB(s.size) : ''}{isSaved ? ' · 📥 নামানো আছে' : ''}</span>
          {p != null && (
            <span className="block mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden max-w-[200px]">
              <span className="block h-full rounded-full" style={{ width: p + '%', background: '#6349EB' }} />
            </span>
          )}
        </span>
        {p != null
          ? <span className="text-sm font-extrabold shrink-0" style={{ color: '#6349EB' }}>{bn(p)}%</span>
          : !isSaved && (
            <button type="button" aria-label="ডাউনলোড" onClick={() => doDownload(s)}
              className="w-9 h-9 rounded-xl border flex items-center justify-center text-slate-500 shrink-0">
              <Ic i={Download} s={16} />
            </button>
          )}
        <button type="button" onClick={() => useSound(s)}
          className={'px-3 py-2 rounded-xl text-xs font-extrabold shrink-0 ' + (active ? 'text-white' : 'border')}
          style={active ? { background: '#6349EB' } : { color: '#6349EB', borderColor: '#6349EB55' }}>
          {active ? 'সেট আছে ✓' : 'সেট করুন'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200/70 p-4 space-y-2 shadow-sm">
        <p className="font-bold text-sm">অ্যালার্মের সাউন্ড</p>
        <p className="text-xs text-gray-500 leading-relaxed">
          পছন্দের আজান বা সুর <b>"সেট করুন"</b> চাপলে নামাজের অ্যালার্মে সেটাই বাজবে (অ্যাপের ভেতরের ইঞ্জিনে;
          ইনস্টল করা অ্যাপে লোকাল নোটিফিকেশনের শব্দ হিসেবেও নামটি পাঠানো হয় — প্ল্যাটফর্ম সাপোর্ট সাপেক্ষে)।
          ডাউনলোড করে রাখলে <b>ইন্টারনেট ছাড়াই</b> বাজবে। প্রথম ডাউনলোডে ইন্টারনেট লাগবে।
        </p>
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
          ফোনের <b>সিস্টেম রিংটোন</b> কোনো অ্যাপ সরাসরি বদলাতে পারে না। ফাইলটি ডাউনলোড করে
          ফোনের Settings → Sound → Phone ringtone থেকে নিজে বসিয়ে নিন।
        </p>
        {err && <p className="text-xs font-bold text-red-500">{err}</p>}
      </div>

      <p className="text-xs font-extrabold text-gray-400 px-1 tracking-wide">আজান সংগ্রহ (উৎস: archive.org)</p>
      {AZAN_SOUNDS.map(row)}

      <p className="text-xs font-extrabold text-gray-400 px-1 tracking-wide pt-1">রিংটোন (অ্যাপে বান্ডল করা)</p>
      {TONE_SOUNDS.map(row)}

      {saved.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/70 p-4 space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="font-bold text-sm">ডাউনলোড করা সাউন্ড</p>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: '#6349EB14', color: '#6349EB' }}>{bn(saved.length)}টি · মোট {fmtMB(totalSize)}</span>
          </div>
          {saved.map(sv => {
            const s = soundById(sv.id)
            if (!s) return null
            return (
              <div key={sv.id} className="flex items-center gap-3 border-t first:border-t-0 pt-2 first:pt-0">
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold truncate">{s.name}</span>
                  <span className="block text-[11px] text-gray-500">{fmtMB(sv.size)}</span>
                </span>
                {choice === sv.id && <span className="text-[10px] font-extrabold px-2 py-1 rounded-full text-white shrink-0" style={{ background: '#6349EB' }}>সেট করা</span>}
                <button type="button" aria-label="মুছুন" onClick={() => doDelete(sv.id)}
                  className="w-9 h-9 rounded-xl border border-red-200 text-red-500 flex items-center justify-center shrink-0">
                  <Ic i={Trash2} s={15} />
                </button>
              </div>
            )
          })}
          <p className="text-[11px] text-gray-400">সেট করা সাউন্ড মুছলে অ্যালার্ম আবার আগের আজান/বিপে ফিরে যাবে।</p>
        </div>
      )}
    </div>
  )
}
