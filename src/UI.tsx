import type { LucideIcon } from 'lucide-react'

export const cn = (...a: any[]) => a.filter(Boolean).join(' ')

export function Avatar({ src, name, size = 36 }: { src?: string | null; name?: string; size?: number }) {
  const ini = (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('')
  const style: any = { width: size, height: size, fontSize: size * 0.38 }
  return src ? (
    <img src={src} alt={name || ''} style={{ ...style, boxShadow: '0 6px 14px -6px rgba(15,34,51,.45)', border: '2px solid #fff' }} className="rounded-full object-cover shrink-0" />
  ) : (
    <span style={{
      ...style, color: '#fff',
      background: 'linear-gradient(145deg, #C77DFF, #AF50FF 60%, #9B30E8)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.4), 0 6px 14px -6px rgba(8,122,67,.55)',
    }}
      className="rounded-full font-semibold flex items-center justify-center shrink-0">
      {ini}
    </span>
  )
}

const TONES: Record<string, string> = {
  green: '#16a34a', amber: '#d97706', red: '#dc2626',
  blue: '#2563eb', gray: '#6b7280', purple: '#9333ea',
}

export function Badge({ tone = 'gray', children }: { tone?: string; children: any }) {
  const c = TONES[tone] || TONES.gray
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
      style={{
        color: c, background: `linear-gradient(165deg, ${c}30, ${c}18)`, border: `1px solid ${c}55`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.7), 0 4px 8px -4px ${c}66`,
      }}>
      {children}
    </span>
  )
}

export function Table({ children, min = 640 }: { children: any; min?: number }) {
  return (
    <div className="card-3d relative w-full overflow-x-auto bg-white">
      <table className="w-full caption-bottom text-sm" style={{ minWidth: min }}>{children}</table>
    </div>
  )
}

export const THead = ({ children }: any) => <thead className="[&_tr]:border-b">{children}</thead>
export const TBody = ({ children }: any) => <tbody className="[&_tr:last-child]:border-0">{children}</tbody>
export const TR = ({ children, className }: any) => (
  <tr className={cn('border-b transition-colors hover:bg-black/5', className)}>{children}</tr>
)
export const TH = ({ children, className }: any) => (
  <th className={cn('h-11 px-3 text-left align-middle font-bold text-[11px] uppercase tracking-wide whitespace-nowrap', className)}
    style={{
      background: 'linear-gradient(180deg, rgba(13,169,92,.18), rgba(13,169,92,.06))',
      color: '#9B30E8',
      borderBottom: '2px solid rgba(8,122,67,.28)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.8)',
    }}>
    {children}
  </th>
)
export const TD = ({ children, className }: any) => (
  <td className={cn('p-3 align-middle', className)}>{children}</td>
)

// ইমোজির বদলে লাইন-আইকন। লেখার সাথে একই লাইনে বসে, রঙ নেয় চারপাশের লেখা থেকে।
export function Ic({ i: C, s = 14, className = '' }: { i: LucideIcon; s?: number; className?: string }) {
  return <C width={s} height={s} strokeWidth={2} className={cn('inline-block align-[-2px]', className)} />
}
