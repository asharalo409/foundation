import { useState } from 'react'
import { Download, Copy, Check, QrCode } from 'lucide-react'

export function qrUrl(text: string, size = 220): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`
}

export default function ShareQR({ title, text }: { title?: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const full = String(text || '')
  const truncated = full.length > 700
  const qrText = truncated ? full.slice(0, 700) : full
  const url = qrUrl(qrText)

  async function copy() {
    try {
      await navigator.clipboard.writeText(full)
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="pl-card p-4 sm:p-5 space-y-3 text-center">
      <div className="flex items-center justify-center gap-2">
        <QrCode size={18} className="text-violet-600" />
        <h3 className="font-extrabold text-slate-900">{title || 'QR কোডে শেয়ার করুন'}</h3>
      </div>
      <img src={url} alt="QR কোড" width={220} height={220} className="mx-auto rounded-2xl border border-slate-100" loading="lazy" />
      {truncated && <p className="text-[11px] font-semibold text-amber-600">QR-এর সীমার জন্য লেখা ছোট করা হয়েছে</p>}
      <pre className="text-left text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3 whitespace-pre-wrap break-words max-h-36 overflow-y-auto">{full}</pre>
      <div className="flex gap-2">
        <a className="pl-btn pl-btn-primary flex-1" href={url} download="qr-code.png" target="_blank" rel="noreferrer">
          <Download size={15} /> QR ডাউনলোড
        </a>
        <button className="pl-btn pl-btn-ghost flex-1" onClick={copy}>
          {copied ? <><Check size={15} className="text-emerald-600" /> কপি হয়েছে</> : <><Copy size={15} /> লেখা কপি করুন</>}
        </button>
      </div>
    </div>
  )
}
