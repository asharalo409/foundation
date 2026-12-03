import { Fingerprint } from 'lucide-react'

export default function FingerprintPulse({ color = '#6349EB', size = 96 }: { color?: string; size?: number }) {
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} aria-hidden="true">
      <span className="fp-ring" style={{ color }} />
      <span className="fp-ring d2" style={{ color }} />
      <span className="fp-ring d3" style={{ color }} />
      <span className="fp-scan relative rounded-full flex items-center justify-center overflow-hidden"
        style={{ width: size * 0.68, height: size * 0.68, background: 'rgba(255,255,255,0.10)', color }}>
        <Fingerprint size={size * 0.52} style={{ color }} />
      </span>
    </div>
  )
}
