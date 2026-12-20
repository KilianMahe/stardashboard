// Human formats for durations and long distances.

import { formatNumber } from './reading'

/** `1 h 05 min`, `4 min 07 s`, `12 s`; `—` for nothing. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '—'
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rest = s % 60
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m > 0) return `${m} min ${String(rest).padStart(2, '0')} s`
  return `${rest} s`
}

/** A distance in metres with a fitting unit: m, km, Mm, Gm. */
export function formatDistance(metres: number | null): string {
  if (metres === null || !Number.isFinite(metres)) return '—'
  const abs = Math.abs(metres)
  if (abs < 1_000) return `${formatNumber(metres)} m`
  if (abs < 1_000_000) return `${formatNumber(metres / 1_000, 1)} km`
  if (abs < 1_000_000_000) return `${formatNumber(metres / 1_000_000, 1)} Mm`
  return `${formatNumber(metres / 1_000_000_000, 2)} Gm`
}
