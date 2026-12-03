import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { GROUPS } from './menu'
import { Ico } from './Icons'
import { t } from './i18n'

export default function Sidebar({ open, onClose, items, cur, go, color, settings, supabase, isMember, docked, badges }: any) {
  const [prog, setProg] = useState<any>(null)

  useEffect(() => {
    if ((!open && !docked) || !isMember) return
    const d = new Date()
    Promise.all([
      supabase.from('public_members').select('id'),
      supabase.from('monthly_fees').select('member_id')
        .eq('year', d.getFullYear()).eq('month', d.getMonth() + 1).eq('status', 'paid'),
    ]).then(([m, f]: any) => {
      setProg({
        total: (m.data || []).length,
        paid: new Set((f.data || []).map((x: any) => x.member_id)).size,
      })
    })
  }, [open, docked])

  if (!open && !docked) return null

  const byKey: Record<string, any> = {}
  items.forEach((it: any) => { byKey[it[0]] = it })
  const used = new Set<string>()
  const sections: [string, any[]][] = GROUPS.map(([title, keys]: any) => {
    const rows = keys.filter((k: string) => byKey[k]).map((k: string) => { used.add(k); return byKey[k] })
    return [title, rows] as [string, any[]]
  }).filter(([, rows]: any) => rows.length)
  const rest = items.filter((it: any) => !used.has(it[0]))
  if (rest.length) sections.push(['অন্যান্য', rest])

  const pct = prog && prog.total > 0 ? Math.round((prog.paid / prog.total) * 100) : 0
  const bn = (n: number) => n.toLocaleString('bn-BD')

  return (
    <div className={docked ? 'hidden lg:block sticky top-0 h-screen shrink-0 w-[290px] z-30' : 'fixed inset-0 z-40'}
      style={docked ? undefined : { background: 'rgba(0,0,0,.45)' }} onClick={docked ? undefined : onClose}>
      <style>{`@keyframes sb-in{from{transform:translateX(-100%)}to{transform:translateX(0)}}`}</style>
      <aside onClick={e => e.stopPropagation()}
        className={docked
          ? 'relative w-full h-full bg-white overflow-y-auto'
          : 'absolute left-0 top-0 bottom-0 w-[82%] max-w-xs bg-white overflow-y-auto'}
        style={docked
          ? { boxShadow: '1px 0 0 rgba(15,34,51,.05), 16px 0 36px -24px rgba(15,34,51,.18)', borderRight: '1px solid rgba(15,34,51,.05)' }
          : { animation: 'sb-in .25s ease-out', boxShadow: '24px 0 60px -24px rgba(10,30,22,.5)', borderRight: '1px solid rgba(15,34,51,.06)' }}>
        <div className="flex items-center gap-3 p-4 border-b"
          style={docked
            ? { borderColor: 'rgba(15,34,51,.06)' }
            : { background: `linear-gradient(135deg, ${color}14, transparent 65%)` }}>
          {settings?.logo_url ? (
            <img src={settings.logo_url} className="w-11 h-11 rounded-2xl object-cover" style={{ boxShadow: '0 14px 24px -8px rgba(10,30,22,.55)', border: '1.5px solid rgba(255,255,255,.7)' }} />
          ) : (
            <div className="tile-3d w-11 h-11 flex items-center justify-center text-white shrink-0"
              style={{ background: `linear-gradient(150deg, ${color}f2, ${color} 55%, ${color}b0)`, borderRadius: 15 }}>
              <Ico name="heart" size={20} tint={0.5} />
            </div>
          )}
          <p className={'font-bold flex-1 min-w-0 truncate ' + (docked ? 'text-[15px] text-slate-800 tracking-tight' : '')}>{settings?.org_name || '...'}</p>
          {!docked && (
            <button type="button" aria-label="বন্ধ করুন" className="text-gray-400 p-1.5 rounded-full hover:bg-gray-100" onClick={onClose}>
              <X size={20} />
            </button>
          )}
        </div>

        <div className={docked ? 'px-3 py-2' : 'p-2'}>
          {sections.map(([title, rows]) => (
            <div key={title}>
              <p className={docked
                ? 'text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 px-3 pt-4 pb-1.5'
                : 'text-[11px] font-bold text-gray-500 px-3 pt-3 pb-1'}>{t(title)}</p>
              {rows.map(([k, , label]: any) => {
                const on = cur === k
                if (docked) {
                  /* ── Mint-clean docked nav: pale green pill for active ── */
                  return (
                    <button key={k} onClick={() => go(k)}
                      className={'w-full flex items-center gap-2.5 px-3 py-[9px] rounded-xl text-left text-[13.5px] mb-0.5 transition-colors ' +
                        (on ? 'font-bold' : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900')}
                      style={on ? { background: `${color}14`, color } : undefined}>
                      <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={on ? { background: `${color}1f` } : undefined}>
                        <Ico name={k} size={19} tint={on ? 0.42 : 0.16} />
                      </span>
                      <span className="flex-1">{t(label)}</span>
                      {badges?.[k] != null && (
                        <span className="bg-red-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center shrink-0">{badges[k]}</span>
                      )}
                    </button>
                  )
                }
                return (
                  <button key={k} onClick={() => go(k)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left text-sm font-semibold"
                    style={on ? {
                      background: `linear-gradient(92deg, ${color}38, ${color}16)`,
                      color,
                      boxShadow: `inset 3px 0 0 ${color}, inset 0 1px 0 rgba(255,255,255,.65), 0 12px 22px -10px ${color}99`,
                      transform: 'translateX(2px)',
                    } : undefined}>
                    <span className={'w-10 h-10 flex items-center justify-center shrink-0 ' + (on ? 'tile-3d' : 'rounded-xl')}
                      style={on
                        ? { background: `linear-gradient(150deg, ${color}f2, ${color} 55%, ${color}b0)`, color: '#fff', borderRadius: 13 }
                        : { background: 'rgba(100,116,139,.12)' }}>
                      <Ico name={k} size={20} tint={on ? 0.5 : 0.16} />
                    </span>
                    <span className="flex-1">{t(label)}</span>
                    {badges?.[k] != null && (
                      <span className="bg-red-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center shrink-0">{badges[k]}</span>
                    )}
                    {on && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        {prog && prog.total > 0 && (docked ? (
          <div className="mx-3 my-4 rounded-2xl p-3.5 bg-white"
            style={{ border: '1px solid rgba(15,34,51,.07)', boxShadow: '0 1px 2px rgba(16,24,40,.05), 0 10px 24px -14px rgba(16,24,40,.14)' }}>
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
                style={{ background: `${color}14`, color }}>
                <Ico name="finance" size={19} tint={0.4} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-slate-800 leading-tight">এ মাসের ফি সংগ্রহ</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{bn(prog.paid)}/{bn(prog.total)} জন</p>
              </div>
              <b className="ml-auto text-lg mint-num">{bn(pct)}%</b>
            </div>
            <div className="h-2 rounded-full mt-3 bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: pct + '%', background: color }} />
            </div>
          </div>
        ) : (
          <div className="m-3 rounded-2xl p-3" style={{ background: '#221238', color: '#E1BDFF' }}>
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: '#2A1850' }}>
                <Ico name="finance" size={20} />
              </span>
              <div>
                <p className="text-sm font-bold">এ মাসের ফি সংগ্রহ</p>
                <p className="text-[11px] opacity-80">{bn(prog.paid)}/{bn(prog.total)} জন</p>
              </div>
            </div>
            <div className="flex justify-between text-[11px] mt-2">
              <span>অগ্রগতি</span>
              <b>{bn(pct)}%</b>
            </div>
            <div className="h-2 rounded-full mt-1" style={{ background: '#2A1850' }}>
              <div className="h-full rounded-full" style={{ width: pct + '%', background: '#AF50FF' }} />
            </div>
          </div>
        ))}
        <div className="h-6" />
      </aside>
    </div>
  )
}
