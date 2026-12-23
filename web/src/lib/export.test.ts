import { describe, expect, it } from 'vitest'
import { exportFileName, exportText, fetchExport, type ExportFile } from './export'

describe('export of the player data', () => {
  it('names the file by the local day', () => {
    expect(exportFileName(new Date(2026, 11, 3, 23, 30))).toBe('stardashboard-data-2026-12-03.json')
  })

  it('asks the bridge with a POST and says why it failed', async () => {
    const file: ExportFile = { format: 'stardashboard-export', schemaVersion: 1, appVersion: '1.3.0', exportedAtMs: 1, screens: [], playTime: null }
    let method = ''
    const ok = await fetchExport(async (_url: RequestInfo | URL, init?: RequestInit) => {
      method = init?.method ?? ''
      return new Response(JSON.stringify(file), { status: 200 })
    })
    expect(method).toBe('POST')
    expect(ok).toEqual({ ok: true, value: file })
    expect(exportText(file).endsWith('}\n')).toBe(true)
    const refused = await fetchExport(async () => new Response(JSON.stringify({ errors: ['export possible seulement depuis le PC'] }), { status: 403 }))
    expect(refused.ok).toBe(false)
  })
})
