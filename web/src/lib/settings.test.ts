import { describe, expect, it } from 'vitest'
import { loadSettings, restartBridge, saveLanguage, saveSettings, validPort, validLink } from './settings'

const answer = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch

describe('settings', () => {
  it('loads and saves the settings, without the passphrase flag', async () => {
    const sent: RequestInit[] = []
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(init ?? {})
      return Response.json({ port: 2950, lan: false, screens: {}, passphraseSaved: true, restartNeeded: true })
    }) as typeof fetch
    const saved = await saveSettings({ port: 2950, lan: false, screens: { pilot: 'mon-pilote' }, language: 'de' }, fetcher)
    expect(saved).toMatchObject({ ok: true, value: { restartNeeded: true } })
    expect(sent[0].method).toBe('PUT')
    expect(JSON.parse(String(sent[0].body))).toEqual({ port: 2950, lan: false, screens: { pilot: 'mon-pilote' }, language: 'de' })
    expect(await loadSettings(fetcher)).toMatchObject({ ok: true, value: { port: 2950 } })
  })

  it('reports the reasons of a refusal and a silent bridge', async () => {
    expect(await saveSettings({ port: 80, lan: false, screens: {}, language: null }, answer({ errors: ['port : entre 1024 et 65535'] }, 400))).toEqual({
      ok: false,
      error: 'port : entre 1024 et 65535',
    })
    const down = (() => Promise.reject(new Error('down'))) as typeof fetch
    expect(await restartBridge(down)).toEqual({ ok: false, error: 'Le pont local ne répond pas.' })
  })

  it('saves the language alone, automatic included', async () => {
    const sent: { url: string; init: RequestInit }[] = []
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push({ url: String(input), init: init ?? {} })
      return Response.json({ port: 2943, lan: false, screens: {}, language: 'it', links: [] })
    }) as typeof fetch
    expect(await saveLanguage('it', fetcher)).toMatchObject({ ok: true, value: { language: 'it' } })
    expect(sent[0].url).toBe('/api/settings/language')
    expect(sent[0].init.method).toBe('PUT')
    expect(JSON.parse(String(sent[0].init.body))).toEqual({ language: 'it' })
    await saveLanguage(null, fetcher)
    expect(JSON.parse(String(sent[1].init.body))).toEqual({ language: null })
    expect(await saveLanguage('de', answer({ errors: ['langue inconnue'] }, 400))).toEqual({ ok: false, error: 'langue inconnue' })
    expect(await saveLanguage('de', answer('oops', 500))).toEqual({ ok: false, error: 'le pont a répondu 500' })
  })

  it('checks a port', () => {
    expect(['2943', '65535', ' 1024 '].map(validPort)).toEqual([true, true, true])
    expect(['80', '70000', '29a3', ''].map(validPort)).toEqual([false, false, false, false])
  })
})

describe('validLink', () => {
  it('takes a named https address only', () => {
    expect(validLink({ name: 'Erkul', url: 'https://www.erkul.games/' })).toBe(true)
    expect(validLink({ name: '', url: 'https://a.example/' })).toBe(false)
    expect(validLink({ name: 'Site', url: 'http://a.example/' })).toBe(false)
    expect(validLink({ name: 'Site', url: 'javascript:alert(1)' })).toBe(false)
    expect(validLink({ name: 'Site', url: 'https://' })).toBe(false)
    expect(validLink({ name: 'Site', url: 'https://user@a.example/' })).toBe(false)
    expect(validLink({ name: 'x'.repeat(41), url: 'https://a.example/' })).toBe(false)
  })
})
