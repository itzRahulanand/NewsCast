/** 75 → "1:15", 3725 → "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = String(s % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

/** Rounded listening length, e.g. "12 min" or "Under a minute". */
export function formatListenTime(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  return minutes < 1 ? 'Under a minute' : `${minutes} min`
}

/** "2026-12-03" → "3 Dec 2026"; returns null for missing or unparsable dates. */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
