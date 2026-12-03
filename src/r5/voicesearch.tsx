import { useRef, useState } from 'react'
import { Mic } from 'lucide-react'

export default function VoiceSearchButton({ onResult, onUnsupported, size = 40 }: { onResult: (text: string) => void; onUnsupported?: () => void; size?: number }) {
  const [listening, setListening] = useState(false)
  const recRef = useRef<any>(null)

  const stop = () => {
    try { recRef.current?.stop() } catch {}
    recRef.current = null
    setListening(false)
  }

  const onClick = () => {
    if (listening) { stop(); return }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { onUnsupported?.(); return }
    try {
      const rec = new SR()
      recRef.current = rec
      rec.lang = 'bn-BD'
      rec.interimResults = false
      rec.maxAlternatives = 1
      rec.onresult = (e: any) => {
        const text = e?.results?.[0]?.[0]?.transcript || ''
        if (text) onResult(text)
      }
      rec.onerror = () => { setListening(false); recRef.current = null }
      rec.onend = () => { setListening(false); recRef.current = null }
      setListening(true)
      rec.start()
    } catch {
      setListening(false)
      recRef.current = null
    }
  }

  return (
    <button type="button" aria-label="ভয়েস সার্চ" title="ভয়েস সার্চ" onClick={onClick}
      className={'rounded-full flex items-center justify-center shrink-0 border transition-colors ' + (listening ? 'animate-pulse bg-red-500 text-white border-red-500' : 'bg-white text-slate-600')}
      style={{ width: size, height: size }}>
      <Mic size={Math.round(size * 0.5)} />
    </button>
  )
}
