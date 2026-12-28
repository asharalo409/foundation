import type { ReactNode } from 'react'
import { playSound } from './sound'
import { ArrowLeft, ArrowDown, ArrowUp } from 'lucide-react'

/* ছোট টাইল গ্রিড — রেফারেন্স ইসলামিক অ্যাপের ধাঁচ:
   হালকা পেছনের রঙে সাদা গোল-কোণা ছোট ছোট ঘর, প্রতিটিতে রঙিন আইকন + বাংলা নাম।
   বিভাগের শিরোনামে বামে ছোট বেগুনি দাগ। */

export type Tile = {
  key: string
  label: string
  icon: ReactNode
  bg: string // আইকনের পেছনের হালকা রঙ
  fg: string // আইকনের রঙ
}

export function TileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="flex items-center gap-2 text-[16px] font-extrabold tracking-tight text-slate-900 px-0.5">
        <span className="w-1.5 h-6 rounded-full shrink-0" style={{ background: '#6349EB' }} />
        {title}
      </h3>
      <div className="grid grid-cols-4 gap-2.5">{children}</div>
    </section>
  )
}

export function TileBtn({ tile, onOpen, edit, onMove }: { tile: Tile; onOpen: (k: string) => void; edit?: boolean; onMove?: (k: string, dir: number) => void }) {
  if (edit) {
    return (
      <div className="bg-white rounded-[20px] border-2 border-dashed px-1.5 pt-2.5 pb-2 flex flex-col items-center gap-1"
        style={{ borderColor: tile.fg + '66' }}>
        <span className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: tile.bg, color: tile.fg }}>
          {tile.icon}
        </span>
        <span className="text-[10px] font-bold leading-tight text-center text-slate-700">{tile.label}</span>
        <span className="flex gap-1 mt-0.5">
          <button type="button" aria-label="আগে নিন" className="w-11 h-11 rounded-lg bg-slate-100 font-extrabold text-slate-600 flex items-center justify-center"
            onClick={() => { playSound('tap'); onMove?.(tile.key, -1) }}><ArrowUp size={18} /></button>
          <button type="button" aria-label="পরে নিন" className="w-11 h-11 rounded-lg bg-slate-100 font-extrabold text-slate-600 flex items-center justify-center"
            onClick={() => { playSound('tap'); onMove?.(tile.key, 1) }}><ArrowDown size={18} /></button>
        </span>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => { playSound('tap'); onOpen(tile.key) }}
      className="bg-white rounded-[20px] border border-slate-200/60 shadow-[0_2px_8px_-2px_rgba(30,20,80,.08)] px-1.5 pt-3 pb-2.5 flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
    >
      <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: tile.bg, color: tile.fg }}>
        {tile.icon}
      </span>
      <span className="text-[11px] font-bold leading-tight text-center text-slate-700">{tile.label}</span>
    </button>
  )
}

export function TileGrid({ sections, onOpen, edit, onMove }: {
  sections: { title: string; tiles: Tile[] }[]
  onOpen: (k: string) => void
  edit?: boolean
  onMove?: (section: string, k: string, dir: number) => void
}) {
  return (
    <div className="space-y-5">
      {sections.map(s => (
        <TileSection key={s.title} title={s.title}>
          {s.tiles.map(t => (
            <TileBtn key={t.key} tile={t} onOpen={onOpen} edit={edit}
              onMove={onMove ? (k, dir) => onMove(s.title, k, dir) : undefined} />
          ))}
        </TileSection>
      ))}
    </div>
  )
}

/* ড্রিল-ডাউন ভিউয়ের মাথা — ফিরে যাওয়ার বাটন + শিরোনাম */
export function DrillHead({ title, onBack, backLabel }: { title: string; onBack: () => void; backLabel: string }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => { playSound('tap'); onBack() }}
        className="mint-card prem-lift flex items-center gap-1.5 px-3.5 min-h-[44px] text-sm font-bold text-slate-800 shrink-0"
      >
        <ArrowLeft size={17} /> {backLabel}
      </button>
      <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">{title}</h2>
    </div>
  )
}
