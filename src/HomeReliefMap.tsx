import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ChevronRight, MapPin, Navigation, ShieldCheck, Users } from 'lucide-react'
import { DISTRICTS, DIVISIONS } from './districts'
import { playSound } from './sound'

const bn = (n: number) => Number(n || 0).toLocaleString('bn-BD')
const taka = (n: number) => '৳' + Math.round(n || 0).toLocaleString('bn-BD')

function resolveCoords(row: any): [number, number] | null {
  const lat = Number(row?.lat)
  const lng = Number(row?.lng)
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
    return [lat, lng]
  }
  const text = `${row?.district || ''} ${row?.area || ''} ${row?.location || ''} ${row?.title || ''}`.trim()
  for (const [, name, dla, dlng] of DISTRICTS) {
    if (text.includes(name)) return [dla, dlng]
  }
  return null
}

function makeMarkerIcon(active: boolean, color: string) {
  const fill = active ? '#dc2626' : color
  const size = active ? 32 : 26
  const html = `
    <div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;transform:translate(-50%,-85%);filter:drop-shadow(0 3px 6px rgba(0,0,0,0.32));">
      <svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
        <circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"/>
      </svg>
    </div>
  `
  return L.divIcon({
    className: '',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size * 0.85],
  })
}

export default function HomeReliefMap({
  supabase,
  color = '#087a43',
  isMem,
  onNav,
}: {
  supabase: any
  color?: string
  isMem: boolean
  onNav: (tab: any) => void
}) {
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  const [locations, setLocations] = useState<any[]>([])
  const [division, setDivision] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string>('')
  const [ready, setReady] = useState(false)
  const [mapFail, setMapFail] = useState(false)

  useEffect(() => {
    let dead = false
    Promise.all([
      supabase
        .from('relief_locations')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('field_reports')
        .select('id, title, location, activity_at, spent, beneficiaries')
        .eq('status', 'verified')
        .order('activity_at', { ascending: false })
        .limit(12),
    ])
      .then(([relRes, repRes]: any) => {
        if (dead) return
        const relRows = (relRes?.data || []).map((r: any) => ({
          ...r,
          source: 'relief',
          coords: resolveCoords(r),
        }))
        const repRows = (repRes?.data || [])
          .filter((r: any) => r.location)
          .map((r: any) => {
            const coords = resolveCoords({ location: r.location, title: r.title })
            const matchDist = DISTRICTS.find(([, nm]) => String(r.location || '').includes(nm))
            return {
              id: 'rep-' + r.id,
              title: r.title,
              division: matchDist ? matchDist[0] : 'অন্যান্য',
              district: matchDist ? matchDist[1] : r.location,
              area: r.location,
              disaster_type: 'মাঠ কার্যক্রম',
              families_helped: Number(r.beneficiaries || 0),
              amount_distributed: Number(r.spent || 0),
              distributed_date: r.activity_at,
              source: 'report',
              coords,
            }
          })
          .filter((r: any) => r.coords !== null)

        const merged = [...relRows, ...repRows]
        setLocations(merged)
        setReady(true)
      })
      .catch(() => {
        if (!dead) setReady(true)
      })
    return () => {
      dead = true
    }
  }, [])

  const filtered = useMemo(() => {
    const base = locations.filter(x => x.coords)
    if (division === 'all') return base
    return base.filter(x => x.division === division)
  }, [locations, division])

  const selected = useMemo(() => {
    return filtered.find(x => x.id === selectedId) || filtered[0] || null
  }, [filtered, selectedId])

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    try {
      const map = L.map(mapEl.current, {
        center: [23.75, 90.35],
        zoom: 7,
        minZoom: 6,
        maxZoom: 16,
        scrollWheelZoom: false,
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 18,
      }).addTo(map)

      const group = L.layerGroup().addTo(map)
      mapRef.current = map
      layerRef.current = group

      setTimeout(() => {
        try {
          map.invalidateSize()
        } catch {}
      }, 250)
    } catch {
      setMapFail(true)
    }

    return () => {
      try {
        mapRef.current?.remove()
      } catch {}
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerRef.current
    if (!map || !group) return

    group.clearLayers()
    const coordsList: [number, number][] = []

    filtered.forEach(item => {
      if (!item.coords) return
      const [lat, lng] = item.coords as [number, number]
      coordsList.push([lat, lng])
      const isActive = selected?.id === item.id
      const marker = L.marker([lat, lng], {
        icon: makeMarkerIcon(isActive, color),
      }).addTo(group)

      const popupHtml = `
        <div style="font-family:'Noto Sans Bengali',sans-serif;min-width:160px;line-height:1.4;">
          <b style="font-size:13px;color:#0f172a;">${item.title || item.area || item.district || 'ত্রাণ ক্যাম্প'}</b>
          <div style="font-size:11px;color:#475569;margin-top:2px;">
            ${item.district ? item.district : ''}${item.area ? ' · ' + item.area : ''}
          </div>
          <div style="font-size:11px;color:#059669;font-weight:700;margin-top:4px;">
            উপকৃত পরিবার: ${bn(item.families_helped || 0)} · ${taka(item.amount_distributed || 0)}
          </div>
        </div>
      `
      marker.bindPopup(popupHtml)
      marker.on('click', () => {
        playSound('tap')
        setSelectedId(item.id)
      })
    })

    if (coordsList.length > 0 && division !== 'all') {
      try {
        map.fitBounds(coordsList, { padding: [36, 36], maxZoom: 10 })
      } catch {}
    } else if (division === 'all') {
      map.setView([23.75, 90.35], 7)
    }
  }, [filtered, selected?.id, color, division])

  const totalFamilies = filtered.reduce((s, r) => s + Number(r.families_helped || 0), 0)
  const totalDistributed = filtered.reduce((s, r) => s + Number(r.amount_distributed || 0), 0)

  function focusMarker(item: any) {
    playSound('tap')
    setSelectedId(item.id)
    if (item.coords && mapRef.current) {
      mapRef.current.flyTo(item.coords, 10, { duration: 0.7 })
    }
  }

  return (
    <section className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-emerald-100 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold flex items-center gap-1.5" style={{ color }}>
            <MapPin size={14} />
            <span>ইন্টারেক্টিভ ত্রাণ ও সহায়তা মানচিত্র</span>
          </p>
          <h2 className="text-lg font-extrabold text-slate-900">
            সাম্প্রতিক ত্রাণ ক্যাম্প ও মাঠ কার্যক্রম
          </h2>
        </div>

        {isMem && (
          <button
            type="button"
            onClick={() => {
              playSound('tap')
              onNav('map')
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-200 text-emerald-800 hover:bg-emerald-50 inline-flex items-center gap-1 shrink-0"
          >
            <span>পূর্ণ মানচিত্র</span>
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {/* বিভাগ ভিত্তিক ফিল্টার */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {['all', ...DIVISIONS].map(d => (
          <button
            key={d}
            type="button"
            onClick={() => {
              playSound('tap')
              setDivision(d)
              setSelectedId('')
            }}
            className={
              'min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ' +
              (division === d
                ? 'text-white shadow-xs'
                : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100')
            }
            style={division === d ? { background: color } : undefined}
          >
            {d === 'all' ? 'সমগ্র বাংলাদেশ' : d.replace(' বিভাগ', '')}
          </button>
        ))}
      </div>

      {/* মানচিত্র ক্যানভাস */}
      {!mapFail ? (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200">
          <div ref={mapEl} className="w-full h-64 sm:h-72 bg-emerald-50/60" />
          {!ready && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center text-xs font-semibold text-slate-500">
              মানচিত্র লোড হচ্ছে...
            </div>
          )}
          <div className="bg-slate-50/95 border-t border-slate-200/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>মোট ক্যাম্প/স্থান: <b>{bn(filtered.length)}টি</b></span>
            <span>উপকৃত পরিবার: <b style={{ color }}>{bn(totalFamilies)}</b></span>
            <span>বিতরণকৃত সহায়তা: <b style={{ color }}>{taka(totalDistributed)}</b></span>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center text-xs text-slate-500">
          অফলাইন থাকায় মানচিত্র টাইলস লোড হয়নি; নিচে ত্রাণ ক্যাম্পগুলোর তালিকা দেখুন।
        </div>
      )}

      {/* নির্বাচিত ক্যাম্পের বিস্তারিত তথ্য */}
      {selected ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">
                {selected.disaster_type || 'ত্রাণ ও সহায়তা'} · {selected.district || selected.division || 'বাংলাদেশ'}
              </p>
              <h3 className="font-bold text-sm text-slate-900">
                {selected.title || selected.area || selected.district}
              </h3>
              {selected.area && (
                <p className="text-xs text-slate-600 mt-0.5">{selected.area}</p>
              )}
            </div>
            {selected.coords && (
              <button
                type="button"
                onClick={() => focusMarker(selected)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 shrink-0 hover:bg-slate-100"
              >
                <Navigation size={12} style={{ color }} />
                <span>পিনে যান</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Users size={13} style={{ color }} />
              <b>{bn(selected.families_helped || 0)}</b> পরিবার উপকৃত
            </span>
            {Number(selected.amount_distributed || 0) > 0 && (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck size={13} style={{ color }} />
                <b>{taka(selected.amount_distributed)}</b> বিতরণ
              </span>
            )}
            {selected.distributed_date && (
              <span className="text-slate-500">
                তারিখ: {new Date(selected.distributed_date).toLocaleDateString('bn-BD')}
              </span>
            )}
          </div>
        </div>
      ) : (
        ready && (
          <p className="text-xs text-center text-slate-500 py-2">
            এই বিভাগে এখনও কোনো ত্রাণ ক্যাম্পের রেকর্ড যুক্ত হয়নি।
          </p>
        )
      )}

      {/* দ্রুত ক্যাম্প নির্বাচন তালিকা */}
      {filtered.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filtered.slice(0, 8).map(item => {
            const on = selected?.id === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => focusMarker(item)}
                className={
                  'min-h-[38px] px-3 py-1.5 rounded-xl border text-xs whitespace-nowrap transition shrink-0 ' +
                  (on
                    ? 'font-bold text-white border-transparent'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')
                }
                style={on ? { background: color } : undefined}
              >
                {item.district || item.area || item.title}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
