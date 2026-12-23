import { describe, expect, it } from 'vitest'
import { locale } from './i18n/index.svelte'
import { parseHours, playDuration, resetPlayTime, saveStartHours } from './playtime'
import { DEFAULT_SESSION_ENTRIES, SESSION_ENTRIES, sessionEntry } from './session'

function inLang<T>(lang: typeof locale.lang, run: () => T): T {
  const before = locale.lang
  locale.lang = lang
  try {
    return run()
  } finally {
    locale.lang = before
  }
}

describe('play time', () => {
  it('shows hours and minutes in the format of the language', () => {
    inLang('fr', () => {
      expect(playDuration(7500)).toBe('2 h 05')
      expect(playDuration(0)).toBe('0 h 00')
      expect(playDuration(1234 * 3600 + 59)).toBe('1\u202f234 h 00')
    })
    inLang('en', () => expect(playDuration(7500)).toBe('2h 05'))
    inLang('de', () => expect(playDuration(7500)).toBe('2:05 h'))
    expect(playDuration(Number.NaN)).toMatch(/^0/)
  })

  it('reads the hours already played, with a comma or a point', () => {
    expect(parseHours('120')).toBe(120)
    expect(parseHours(' 120,5 ')).toBe(120.5)
    expect(parseHours('1 200.25')).toBe(1200.25)
    expect(parseHours('-3')).toBeNull()
    expect(parseHours('abc')).toBeNull()
    expect(parseHours('')).toBeNull()
    expect(parseHours('100001')).toBeNull()
  })

  it('is offered in the Session widget, not ticked in the widgets made before', () => {
    expect(SESSION_ENTRIES).toEqual(expect.arrayContaining(['playSession', 'playTotal']))
    expect(DEFAULT_SESSION_ENTRIES).not.toContain('playSession')
    expect(DEFAULT_SESSION_ENTRIES).not.toContain('playTotal')
    const fields = { 'sd.play_session': { value: 3600, text: '1 h 00' }, 'sd.play_total': { value: 7200, text: '2 h 00' } }
    expect(sessionEntry(fields, 'playSession').value).toBe('1 h 00')
    expect(sessionEntry(fields, 'playTotal').value).toBe('2 h 00')
    expect(sessionEntry({}, 'playTotal').value).toBe('—')
  })

  it('sends the hours and the resets to the bridge', async () => {
    const calls: [string, RequestInit | undefined][] = []
    const fetcher = (async (url: string, init?: RequestInit) => {
      calls.push([url, init])
      return new Response(JSON.stringify({ startHours: 1, sessionSeconds: 0, totalSeconds: 3600, sessions: [], saved: true, setAside: null }))
    }) as typeof fetch
    expect((await saveStartHours(1, fetcher)).ok).toBe(true)
    expect((await resetPlayTime({ total: false, history: true }, fetcher)).ok).toBe(true)
    expect(calls.map(([url, init]) => [url, init?.method, init?.body])).toEqual([
      ['/api/playtime', 'PUT', '{"startHours":1}'],
      ['/api/playtime/reset', 'POST', '{"total":false,"history":true}'],
    ])
  })
})
