import { hijri, HIJRI_BN } from './prayer'

export type Season = 'ramadan' | 'eidfitr' | 'eidadha' | 'none'
export type SeasonMode = 'auto' | 'off' | 'ramadan' | 'eidfitr' | 'eidadha'

const KEY = 'seasonal-theme-v1'

export function seasonMode(): SeasonMode {
  try { return (localStorage.getItem(KEY) as SeasonMode) || 'auto' } catch { return 'auto' }
}
export function setSeasonMode(m: SeasonMode) {
  try { localStorage.setItem(KEY, m) } catch {}
}

/** Hijri-based detection: Ramadan = month 9; Eid al-Fitr = Shawwal 1–3; Eid al-Adha = Dhu al-Hijjah 10–13. */
export function detectSeason(d = new Date()): Season {
  const h = hijri(d)
  if (h.m === 9) return 'ramadan'
  if (h.m === 10 && h.d <= 3) return 'eidfitr'
  if (h.m === 12 && h.d >= 10 && h.d <= 13) return 'eidadha'
  return 'none'
}

export function activeSeason(): Season {
  const m = seasonMode()
  if (m === 'off') return 'none'
  if (m === 'auto') return detectSeason()
  return m
}

export function seasonInfo(s: Season): { title: string; sub: string; emoji: string } | null {
  const h = hijri(new Date())
  const hline = `${h.d} ${HIJRI_BN[h.m - 1]} ${h.y} হিজরি`
  if (s === 'ramadan') return { title: 'রমজান মোবারক', sub: 'পবিত্র মাহে রমজান চলছে · ' + hline, emoji: '🌙' }
  if (s === 'eidfitr') return { title: 'ঈদ মোবারক', sub: 'পবিত্র ঈদুল ফিতর · ' + hline, emoji: '🎉' }
  if (s === 'eidadha') return { title: 'ঈদ মোবারক', sub: 'পবিত্র ঈদুল আজহা · ' + hline, emoji: '🎉' }
  return null
}
