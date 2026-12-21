import { describe, expect, it } from 'vitest'
import { sendPassphrase } from './passphrase'

describe('sendPassphrase', () => {
  it('posts the passphrase to the local bridge only', async () => {
    const calls: [string, RequestInit | undefined][] = []
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(input), init])
      return new Response(null, { status: 202 })
    }) as typeof fetch
    expect(await sendPassphrase('pilot-vanguard-missile', true, fetcher)).toEqual({ ok: true })
    expect(calls).toHaveLength(1)
    expect(calls[0][0]).toBe('/api/passphrase')
    expect(calls[0][1]?.method).toBe('POST')
    expect(JSON.parse(String(calls[0][1]?.body))).toEqual({ passphrase: 'pilot-vanguard-missile', remember: true })
  })

  it('reports what the bridge refused, an empty passphrase and a bridge that does not answer', async () => {
    const refuse = (async () => Response.json({ errors: ['passphrase trop longue'] }, { status: 400 })) as typeof fetch
    expect(await sendPassphrase('x', false, refuse)).toEqual({ ok: false, error: 'Passphrase refusée : passphrase trop longue' })
    expect(await sendPassphrase('  ', false, refuse)).toEqual({ ok: false, error: 'Passphrase vide' })
    const down = (() => Promise.reject(new Error('down'))) as typeof fetch
    expect(await sendPassphrase('x', false, down)).toEqual({ ok: false, error: 'Le pont local ne répond pas.' })
  })
})
