import { describe, expect, it } from 'vitest'
import { loadSettings, restartBridge, saveSettings, validPort } from './settings'

const answer = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch

describe('settings', () => {
  it('loads and saves the settings, without the passphrase flag', async () => {
    const sent: RequestInit[] = []
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(init ?? {})
      return Response.json({ port: 2950, lan: false, screens: {}, passphraseSaved: true, restartNeeded: true })
    }) as typeof fetch
    const saved = await saveSettings({ port: 2950, lan: false, screens: { pilot: 'mon-pilote' } }, fetcher)
    expect(saved).toMatchObject({ ok: true, value: { restartNeeded: true } })
    expect(sent[0].method).toBe('PUT')
    expect(JSON.parse(String(sent[0].body))).toEqual({ port: 2950, lan: false, screens: { pilot: 'mon-pilote' } })
    expect(await loadSettings(fetcher)).toMatchObject({ ok: true, value: { port: 2950 } })
  })

  it('reports the reasons of a refusal and a silent bridge', async () => {
    expect(await saveSettings({ port: 80, lan: false, screens: {} }, answer({ errors: ['port : entre 1024 et 65535'] }, 400))).toEqual({
      ok: false,
      error: 'port : entre 1024 et 65535',
    })
    const down = (() => Promise.reject(new Error('down'))) as typeof fetch
    expect(await restartBridge(down)).toEqual({ ok: false, error: 'Le pont local ne répond pas.' })
  })

  it('checks a port', () => {
    expect(['2943', '65535', ' 1024 '].map(validPort)).toEqual([true, true, true])
    expect(['80', '70000', '29a3', ''].map(validPort)).toEqual([false, false, false, false])
  })
})
