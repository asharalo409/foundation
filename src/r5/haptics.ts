/* হ্যাপটিক্স — বাটনে চাপে হালকা ভাইব্রেশন (শব্দ নয়, প্রজেক্টের নিয়ম) */
export function hapticsOn(): boolean {
  try { return localStorage.getItem('haptics-v1') !== 'off' } catch { return true }
}
export function setHaptics(on: boolean): void {
  try { localStorage.setItem('haptics-v1', on ? 'on' : 'off') } catch {}
}
export function installHaptics(): void {
  const w = window as any
  if (w.__hapticsInstalled) return
  w.__hapticsInstalled = true
  document.addEventListener('pointerdown', (e: Event) => {
    if (!hapticsOn()) return
    const el = e.target as Element | null
    if (!el || typeof (el as any).closest !== 'function') return
    if (el.closest('button, a, [role="button"], input[type="checkbox"], input[type="radio"]')) {
      try { navigator.vibrate?.(8) } catch {}
    }
  }, true)
}
