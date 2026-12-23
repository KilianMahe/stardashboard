import { describe, expect, it } from 'vitest'
import { byDay, byHour, byMonth, calendar, dayLevel, figures, hourLevel, lastYearPeriod, monthsOf, yearPeriod, yearsOf, type StatSession } from './stats'

const H = 3_600_000
/** A local date (Europe/Paris in the tests). */
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const session = (from: number, to: number, estimated = false): StatSession => ({
  startMs: from,
  seconds: (to - from) / 1000,
  estimated,
  spans: [[from, to]],
})

describe('play time statistics', () => {
  it('runs in Paris time', () => {
    expect(new Date(at(2026, 7, 1)).getTimezoneOffset()).toBe(-120)
  })

  it('splits a session across midnight on both local days', () => {
    const days = byDay([session(at(2026, 3, 10, 22), at(2026, 3, 11, 1, 30))])
    expect(days.get('2026-03-10')).toMatchObject({ ms: 2 * H, sessions: 1 })
    expect(days.get('2026-03-11')).toMatchObject({ ms: 1.5 * H, sessions: 1 })
  })

  it('keeps the time right across the changes of time', () => {
    // 29 March 2026: 2:00 → 3:00. From 1:00 to 4:00 local is 2 real hours.
    const spring = byDay([session(at(2026, 3, 28, 23), at(2026, 3, 29, 4))])
    expect(spring.get('2026-03-28')!.ms).toBe(H)
    expect(spring.get('2026-03-29')!.ms).toBe(3 * H)
    const springHours = byHour([session(at(2026, 3, 29, 1), at(2026, 3, 29, 4))])
    // Sunday: 1:00 and 3:00 local; no 2:00.
    expect(springHours[6 * 24 + 1]).toBe(H)
    expect(springHours[6 * 24 + 2]).toBe(0)
    expect(springHours[6 * 24 + 3]).toBe(H)
    // 25 October 2026: 3:00 → 2:00. From 1:00 to 4:00 local is 4 real hours, 2:00 twice.
    const autumn = byHour([session(at(2026, 10, 25, 1), at(2026, 10, 25, 4))])
    expect(autumn[6 * 24 + 2]).toBe(2 * H)
    expect(autumn.reduce((a, b) => a + b, 0)).toBe(4 * H)
    // A day of 25 hours, all played.
    const long = byDay([session(at(2026, 10, 25), at(2026, 10, 26))])
    expect(long.get('2026-10-25')!.ms).toBe(25 * H)
  })

  it('counts the periods in game only, by weekday and hour', () => {
    const cells = byHour([
      { startMs: at(2026, 1, 5, 20), seconds: 3 * 3600, estimated: false, spans: [[at(2026, 1, 5, 20), at(2026, 1, 5, 21)], [at(2026, 1, 5, 22), at(2026, 1, 5, 22, 30)]] },
    ])
    // Monday 5 January.
    expect(cells[20]).toBe(H)
    expect(cells[21]).toBe(0)
    expect(cells[22]).toBe(H / 2)
  })

  it('finds the longest run of days, across a leap day and a change of time', () => {
    const days = byDay([
      session(at(2028, 2, 28, 20), at(2028, 2, 28, 21)),
      session(at(2028, 2, 29, 20), at(2028, 2, 29, 21)),
      session(at(2028, 3, 1, 20), at(2028, 3, 1, 21)),
      session(at(2028, 3, 25, 20), at(2028, 3, 25, 21)),
      session(at(2028, 3, 26, 20), at(2028, 3, 26, 21)),
    ])
    const f = figures([], days, new Date(at(2028, 3, 27, 12)))
    expect(f.streak).toBe(3)
    expect(f.streakFrom).toBe('2028-02-28')
    expect(f.daysPlayed).toBe(5)
    expect(f.currentStreak).toBe(2)
    expect(yearPeriod(2028).to.getDate()).toBe(31)
    const leap = calendar(yearPeriod(2028), days, at(2028, 1, 1), new Date(at(2028, 12, 31)))
    expect(leap.flat().filter(Boolean)).toHaveLength(366)
  })

  it('gives the key figures', () => {
    const now = new Date(at(2026, 6, 30, 23))
    const sessions = [
      session(at(2026, 6, 30, 20), at(2026, 6, 30, 22)),
      session(at(2026, 6, 24, 20), at(2026, 6, 24, 21)),
      session(at(2026, 6, 23, 20), at(2026, 6, 23, 21), true),
      session(at(2026, 5, 1, 20), at(2026, 5, 1, 21)),
    ]
    const f = figures(sessions, byDay(sessions), now)
    expect(f.playedMs).toBe(5 * H)
    expect(f.last7Ms).toBe(3 * H)
    expect(f.last30Ms).toBe(4 * H)
    expect(f.sessions).toBe(4)
    expect(f.averageMs).toBe(1.25 * H)
    expect(f.longestMs).toBe(2 * H)
    expect(f.currentStreak).toBe(1)
  })

  it('tells a day without play from a day without data', () => {
    const sessions = [session(at(2026, 6, 10, 20), at(2026, 6, 10, 23), true)]
    const days = byDay(sessions)
    const cells = calendar(yearPeriod(2026), days, at(2026, 6, 5, 12), new Date(at(2026, 6, 12, 12))).flat()
    const cell = (key: string) => cells.find((c) => c?.key === key)
    expect(cell('2026-06-01')?.state).toBe('none')
    expect(cell('2026-06-06')?.state).toBe('zero')
    expect(cell('2026-06-10')).toMatchObject({ state: 'play', level: 3, sessions: 1, estimated: true })
    // After today: not drawn.
    expect(cell('2026-06-13')).toBeUndefined()
    // Weeks start on Monday: 1 January 2026 is a Thursday.
    expect(calendar(yearPeriod(2026), days, null, new Date(at(2026, 12, 31)))[0]!.slice(0, 3)).toEqual([null, null, null])
  })

  it('shades by fixed steps per day and against the busiest hour', () => {
    expect([0, 0.5 * H, H, 3 * H, 6 * H].map(dayLevel)).toEqual([0, 1, 2, 3, 4])
    expect([0, 1, 25, 26, 100].map((ms) => hourLevel(ms, 100))).toEqual([0, 1, 1, 2, 4])
  })

  it('lists months, years and the last 12 months', () => {
    const days = byDay([session(at(2025, 12, 31, 23), at(2026, 1, 1, 1))])
    expect(byMonth(days)).toEqual(new Map([['2025-12', H], ['2026-01', H]]))
    expect(yearsOf(days)).toEqual([2026, 2025])
    const last = lastYearPeriod(new Date(at(2026, 3, 15)))
    expect(monthsOf(last)).toHaveLength(13)
    expect(monthsOf(last)[0]).toBe('2025-03')
  })

  it('is quick with thousands of sessions', () => {
    const many = Array.from({ length: 5000 }, (_, i) => session(at(2020, 1, 1) + i * 7 * H, at(2020, 1, 1) + i * 7 * H + 2.5 * H))
    const start = performance.now()
    const days = byDay(many)
    byHour(many)
    figures(many, days, new Date(at(2026, 1, 1)))
    calendar(yearPeriod(2023), days, at(2020, 1, 1), new Date(at(2026, 1, 1)))
    expect(performance.now() - start).toBeLessThan(1000)
  })
})
