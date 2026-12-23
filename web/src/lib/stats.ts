// Statistics of the play time, from the history of the sessions: time per local day, per weekday
// and hour, per month, and the key figures. Everything is computed here, from the periods in game
// of each session (a session across midnight counts on both days, in local time).

/** A session as the statistics see it. */
export interface StatSession {
  startMs: number
  /** Time in game, in seconds. */
  seconds: number
  /** Found (all or partly) in the game's logs: an estimate. */
  estimated: boolean
  /** The periods in game, UTC ms; none known: one period from the start. */
  spans?: [number, number][]
}

const HOUR = 3_600_000
const DAY = 86_400_000

/** The periods in game of a session. */
export function spansOf(session: StatSession): [number, number][] {
  if (session.spans && session.spans.length > 0) return session.spans
  return session.seconds > 0 ? [[session.startMs, session.startMs + session.seconds * 1000]] : []
}

/** `YYYY-MM-DD` of a local day. */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

/** The local day of a key, at midnight. */
export function dayOf(key: string): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

/** Midnight of the next local day (23, 24 or 25 hours later). */
function nextMidnight(at: number): number {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
}

/** The start of the next local hour (local minutes, so right across a change of time). */
function nextHour(at: number): number {
  const d = new Date(at)
  return at - (d.getMinutes() * 60_000 + d.getSeconds() * 1000 + d.getMilliseconds()) + HOUR
}

/** One local day. */
export interface Day {
  key: string
  ms: number
  sessions: number
  /** Part of the time found in the game's logs. */
  estimated: boolean
}

/** The local days with time in game. */
export function byDay(sessions: readonly StatSession[]): Map<string, Day> {
  const days = new Map<string, Day>()
  for (const session of sessions) {
    const touched = new Set<string>()
    for (const [from, to] of spansOf(session)) {
      for (let at = from; at < to; ) {
        const end = Math.min(nextMidnight(at), to)
        const key = dayKey(new Date(at))
        const day = days.get(key) ?? { key, ms: 0, sessions: 0, estimated: false }
        day.ms += end - at
        day.estimated ||= session.estimated
        if (!touched.has(key)) {
          touched.add(key)
          day.sessions += 1
        }
        days.set(key, day)
        at = end
      }
    }
  }
  return days
}

/** Time in game per weekday (0 Monday … 6 Sunday) and local hour: `[weekday * 24 + hour]`, ms. */
export function byHour(sessions: readonly StatSession[]): number[] {
  const cells = Array<number>(7 * 24).fill(0)
  for (const session of sessions)
    for (const [from, to] of spansOf(session))
      for (let at = from; at < to; ) {
        const end = Math.min(nextHour(at), to)
        const d = new Date(at)
        cells[((d.getDay() + 6) % 7) * 24 + d.getHours()]! += end - at
        at = end
      }
  return cells
}

/** Time in game per month `YYYY-MM`, ms. */
export function byMonth(days: Map<string, Day>): Map<string, number> {
  const months = new Map<string, number>()
  for (const day of days.values()) {
    const key = day.key.slice(0, 7)
    months.set(key, (months.get(key) ?? 0) + day.ms)
  }
  return months
}

/** The key figures. */
export interface Figures {
  /** Time in the graphs (without the hours typed), ms. */
  playedMs: number
  last7Ms: number
  last30Ms: number
  sessions: number
  averageMs: number
  longestMs: number
  longestAt: number | null
  daysPlayed: number
  /** Longest run of days played in a row, and its first day. */
  streak: number
  streakFrom: string | null
  /** Days played in a row up to today (or yesterday). */
  currentStreak: number
}

/** Time in game from `from` (UTC ms) on. */
function playedSince(sessions: readonly StatSession[], from: number): number {
  let ms = 0
  for (const session of sessions)
    for (const [a, b] of spansOf(session)) if (b > from) ms += b - Math.max(a, from)
  return ms
}

/** The local day `n` days before `date`, at midnight. */
function daysBefore(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - n)
}

export function figures(sessions: readonly StatSession[], days: Map<string, Day>, now: Date): Figures {
  const played = sessions.filter((s) => s.seconds > 0)
  let longest: StatSession | null = null
  for (const s of played) if (!longest || s.seconds > longest.seconds) longest = s
  const playedMs = played.reduce((sum, s) => sum + s.seconds * 1000, 0)
  // Runs of days in a row, on local days (not 24 h steps: a change of time keeps a run).
  const keys = [...days.values()].filter((d) => d.ms > 0).map((d) => d.key).sort()
  let streak = 0
  let streakFrom: string | null = null
  let run = 0
  let runFrom = ''
  let previous: string | null = null
  for (const key of keys) {
    const follows = previous !== null && dayKey(daysBefore(dayOf(key), 1)) === previous
    run = follows ? run + 1 : 1
    if (!follows) runFrom = key
    if (run > streak) {
      streak = run
      streakFrom = runFrom
    }
    previous = key
  }
  const played_ = new Set(keys)
  let currentStreak = 0
  let day = played_.has(dayKey(now)) ? new Date(now) : daysBefore(now, 1)
  while (played_.has(dayKey(day))) {
    currentStreak += 1
    day = daysBefore(day, 1)
  }
  return {
    playedMs,
    last7Ms: playedSince(played, daysBefore(now, 6).getTime()),
    last30Ms: playedSince(played, daysBefore(now, 29).getTime()),
    sessions: played.length,
    averageMs: played.length ? Math.round(playedMs / played.length) : 0,
    longestMs: longest ? longest.seconds * 1000 : 0,
    longestAt: longest?.startMs ?? null,
    daysPlayed: keys.length,
    streak,
    streakFrom,
    currentStreak,
  }
}

/** Shade of a day in the calendar, by its time in game: 0 none, 1 < 1 h, 2 < 2 h, 3 < 4 h, 4 more. */
export const DAY_LEVELS = [HOUR, 2 * HOUR, 4 * HOUR] as const

export function dayLevel(ms: number): number {
  if (ms <= 0) return 0
  return 1 + DAY_LEVELS.filter((limit) => ms >= limit).length
}

/** Shade of a weekday × hour cell, against the busiest cell: 0 none, then quarters. */
export function hourLevel(ms: number, max: number): number {
  if (ms <= 0 || max <= 0) return 0
  return Math.min(4, Math.ceil((ms / max) * 4))
}

/** A day of the calendar. */
export interface Cell {
  key: string
  /** `none`: before the first data; `zero`: no time in game; `play`. */
  state: 'none' | 'zero' | 'play'
  ms: number
  sessions: number
  estimated: boolean
  level: number
}

/** The period a calendar shows: a year, or the 12 months up to today. */
export interface Period {
  from: Date
  to: Date
}

export function yearPeriod(year: number): Period {
  return { from: new Date(year, 0, 1), to: new Date(year, 11, 31) }
}

export function lastYearPeriod(now: Date): Period {
  return { from: new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1), to: new Date(now.getFullYear(), now.getMonth(), now.getDate()) }
}

/**
 * The calendar of a period, in columns of weeks (Monday first): `null` for the days of the first
 * and last weeks outside the period, and for days after today.
 */
export function calendar(period: Period, days: Map<string, Day>, dataFrom: number | null, now: Date): (Cell | null)[][] {
  const today = dayKey(now)
  const first = daysBefore(period.from, (period.from.getDay() + 6) % 7)
  const firstData = dataFrom === null ? null : dayKey(new Date(dataFrom))
  const weeks: (Cell | null)[][] = []
  for (let monday = first; monday <= period.to; monday = daysBefore(monday, -7)) {
    const week: (Cell | null)[] = []
    for (let i = 0; i < 7; i++) {
      const date = daysBefore(monday, -i)
      const key = dayKey(date)
      if (date < period.from || date > period.to || key > today) {
        week.push(null)
        continue
      }
      const day = days.get(key)
      const ms = day?.ms ?? 0
      const state = ms > 0 ? 'play' : firstData === null || key < firstData ? 'none' : 'zero'
      week.push({ key, state, ms, sessions: day?.sessions ?? 0, estimated: day?.estimated ?? false, level: dayLevel(ms) })
    }
    weeks.push(week)
  }
  return weeks
}

/** The months of a period, `YYYY-MM`, oldest first. */
export function monthsOf(period: Period): string[] {
  const out: string[] = []
  for (let d = new Date(period.from.getFullYear(), period.from.getMonth(), 1); d <= period.to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1))
    out.push(dayKey(d).slice(0, 7))
  return out
}

/** The years with time in game, newest first. */
export function yearsOf(days: Map<string, Day>): number[] {
  return [...new Set([...days.keys()].map((key) => Number(key.slice(0, 4))))].sort((a, b) => b - a)
}

export { DAY, HOUR }
