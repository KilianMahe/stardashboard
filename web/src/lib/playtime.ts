// Play time (ticket 483): measured by the bridge, only while it runs, only in game.

import { formatNumber, t } from './i18n/index.svelte'
import { call, type Answer } from './settings'

/** The play time fields the bridge sends, in seconds. */
export const PLAY_SESSION = 'sd.play_session'
export const PLAY_TOTAL = 'sd.play_total'

export interface PlaySession {
  /** When the time in game started (ms since the Unix epoch). */
  startMs: number
  seconds: number
  shard: string | null
  /** The session being played. */
  current: boolean
  /** Found in the game's logs, not measured by StarDashboard. */
  imported?: boolean
  /** Part of its time found in the game's logs: an estimate. */
  estimated?: boolean
  /** The periods in game, UTC ms. */
  spans?: [number, number][]
}

/** The last synchronisation with the game's logs. */
export interface PlaySync {
  atMs: number
  addedMs: number
  files: number
  unreadable: number
}

/** What reading all the game's logs again gives (`applied`: done, or only previewed). */
export interface PlayPreview {
  totalSeconds: number
  totalAfterSeconds: number
  sessions: number
  firstMs: number | null
  lastMs: number | null
  files: number
  unreadable: string[]
  /** The total was reset: the games from before the reset count again. */
  undoesReset: boolean
  applied: boolean
}

/** What `/api/playtime` answers. */
export interface PlayTime {
  /** Hours played before StarDashboard. */
  startHours: number
  sessionSeconds: number
  totalSeconds: number
  /** Newest first. */
  sessions: PlaySession[]
  /** Kept in a file (false in demo and replay). */
  saved: boolean
  /** The file could not be read and was set aside under this name. */
  setAside: string | null
  /** The time found in the game's logs and not measured by StarDashboard, and its sessions. */
  importedSeconds?: number
  importedSessions?: number
  importedFirstMs?: number | null
  importedLastMs?: number | null
  /** The total was reset then: only what was played after counts. */
  syncFromMs?: number | null
  lastSync?: PlaySync | null
  /** The history starts then (first game log read, or first session), UTC ms. */
  dataFromMs?: number | null
  /** The game's logs can be read. */
  logs?: boolean
}

/** A duration as hours and minutes, `2 h 05` (by language), with a thousands separator. */
export function playDuration(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return t('units.playTime', { h: formatNumber(h, { maximumFractionDigits: 0 }), m: String(m).padStart(2, '0') })
}

type Fetch = typeof fetch
const browserFetch: Fetch = (input, init) => fetch(input, init)

export function loadPlayTime(fetcher: Fetch = browserFetch): Promise<Answer<PlayTime>> {
  return call<PlayTime>('/api/playtime', { cache: 'no-store' }, fetcher)
}

/** The hours played before StarDashboard (0 to 100 000). */
export function saveStartHours(startHours: number, fetcher: Fetch = browserFetch): Promise<Answer<PlayTime>> {
  return call<PlayTime>('/api/playtime', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ startHours }) }, fetcher)
}

/** Resets the total (hours played before and time measured) and/or the history of the sessions. */
export function resetPlayTime(what: { total: boolean; history: boolean }, fetcher: Fetch = browserFetch): Promise<Answer<PlayTime>> {
  return call<PlayTime>('/api/playtime/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) }, fetcher)
}

/** Reads all the game's logs again: a preview, or done once the player confirmed (`apply`). */
export function importPlayTime(apply: boolean, fetcher: Fetch = browserFetch): Promise<Answer<PlayPreview>> {
  return call<PlayPreview>('/api/playtime/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apply }) }, fetcher)
}

/** Hours typed by the player (`120`, `120,5`, `120.5`), or `null` when not valid. */
export function parseHours(text: string): number | null {
  const clean = text.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(clean)) return null
  const hours = Number(clean)
  return hours <= 100_000 ? hours : null
}
