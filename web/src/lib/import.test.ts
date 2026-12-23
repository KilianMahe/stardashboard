import { describe, expect, it } from 'vitest'
import { ALL_PARTS, MAX_IMPORT_BYTES, applyImport, previewImport, readImportFile } from './import'

const screen = { schemaVersion: 1, id: 'mine', name: 'Mine', view: 'pilot', grid: { columns: 12, rows: 8 }, widgets: [] }
const file = { format: 'stardashboard-export', schemaVersion: 1, screens: [screen], overlay: null, playTime: { sessions: [] } }

describe('readImportFile', () => {
  it('takes an export', () => {
    const read = readImportFile(JSON.stringify(file))
    expect(read.ok).toBe(true)
  })

  it('refuses what is not an export, a newer one, a too big one', () => {
    for (const text of ['nope', '[1]', '{"format":"other","schemaVersion":1}', '{"format":"stardashboard-export"}']) {
      expect(readImportFile(text).ok).toBe(false)
    }
    const newer = readImportFile(JSON.stringify({ ...file, schemaVersion: 7 }))
    expect(newer.ok).toBe(false)
    if (!newer.ok) expect(newer.errors.join(' ')).toContain('7')
    expect(readImportFile('{}', MAX_IMPORT_BYTES + 1).ok).toBe(false)
  })

  it('refuses a screen with markup or out of the schema, and a broken overlay', () => {
    expect(readImportFile(JSON.stringify({ ...file, screens: [{ ...screen, name: '<img src=x onerror=alert(1)>' }] })).ok).toBe(false)
    expect(readImportFile(JSON.stringify({ ...file, screens: [{ ...screen, grid: { columns: 'x' } }] })).ok).toBe(false)
    expect(readImportFile(JSON.stringify({ ...file, overlay: { schemaVersion: 1 } })).ok).toBe(false)
  })
})

describe('bridge calls', () => {
  it('sends the file and the choices', async () => {
    const seen: { url: string; body: unknown }[] = []
    const fetcher = (async (url: string, init?: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init?.body)) })
      return new Response('{}', { status: 200 })
    }) as typeof fetch
    await previewImport(file, ALL_PARTS, fetcher)
    await applyImport(file, { ...ALL_PARTS, overlay: false }, fetcher)
    expect(seen.map((s) => s.url)).toEqual(['/api/import/preview', '/api/import'])
    expect((seen[1].body as { choices: { overlay: boolean } }).choices.overlay).toBe(false)
  })
})
