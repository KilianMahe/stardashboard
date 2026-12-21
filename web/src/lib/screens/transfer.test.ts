import { describe, expect, it } from 'vitest'
import { DEFAULT_SCREENS } from './defaults'
import { MAX_FILE_BYTES, exportName, exportScreen, importScreen, migrate } from './transfer'

const pilot = DEFAULT_SCREENS.find((s) => s.id === 'pilot')!
const ids = DEFAULT_SCREENS.map((s) => s.id)

describe('export and import', () => {
  it('imports what it exports, under a new identifier when the old one is taken', () => {
    const text = exportScreen(pilot)
    expect(exportName(pilot)).toBe('stardashboard-pilot.json')
    const result = importScreen(text, ids)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.renamed).toBe(true)
    expect(result.screen.id).not.toBe('pilot')
    expect(result.screen.widgets).toEqual(pilot.widgets)
    const fresh = importScreen(text, [])
    expect(fresh.ok && fresh.screen.id).toBe('pilot')
  })

  it('refuses files that are not screens, with a readable reason', () => {
    expect(importScreen('{ nope', [])).toEqual({ ok: false, errors: ['Ce fichier n\u2019est pas du JSON valide'] })
    expect(importScreen('[1, 2]', [])).toEqual({ ok: false, errors: ['Un écran StarDashboard est un objet JSON'] })
    const big = JSON.stringify({ ...pilot, name: 'x'.repeat(MAX_FILE_BYTES) })
    expect(importScreen(big, [])).toMatchObject({ ok: false, errors: [expect.stringContaining('trop gros')] })
  })

  it('refuses markup and scripts anywhere', () => {
    const evil = { ...pilot, widgets: [{ ...pilot.widgets[1], title: '<img src=x onerror=alert(1)>' }] }
    const result = importScreen(JSON.stringify(evil), [])
    expect(result).toMatchObject({ ok: false, errors: [expect.stringContaining('texte refusé')] })
    const key = importScreen(JSON.stringify({ ...pilot, '<script>': 1 }), [])
    expect(key.ok).toBe(false)
  })

  it('names the widget at fault', () => {
    const bad = { ...pilot, widgets: [{ type: 'bar', x: 0, y: 0, w: 2, h: 1, field: 'nope' }] }
    const result = importScreen(JSON.stringify(bad), [])
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors[0]).toMatch(/^Widget 1 \(Jauge barre\), field : champ inconnu : nope/)
  })

  it('refuses unknown keys and widgets (strict format)', () => {
    expect(importScreen(JSON.stringify({ ...pilot, extra: true }), []).ok).toBe(false)
    expect(importScreen(JSON.stringify({ ...pilot, widgets: [{ type: 'iframe', x: 0, y: 0, w: 1, h: 1 }] }), []).ok).toBe(false)
  })
})

describe('schemaVersion migration', () => {
  it('keeps the current version as is', () => {
    expect(migrate({ schemaVersion: 1, id: 'a' })).toEqual({ ok: true, screen: { schemaVersion: 1, id: 'a' }, migrated: false })
  })

  it('refuses a missing, invalid or newer version', () => {
    expect(migrate({ id: 'a' })).toMatchObject({ ok: false })
    expect(migrate({ schemaVersion: '1' })).toMatchObject({ ok: false })
    expect(migrate({ schemaVersion: 2 })).toMatchObject({ ok: false, error: expect.stringContaining('plus récente') })
  })

  it('applies each step from an older version, in order', () => {
    const steps = {
      1: (s: Record<string, unknown>) => ({ ...s, title: s.name }),
      2: (s: Record<string, unknown>) => {
        const { title, ...rest } = s
        return { ...rest, name: `${String(title)} v3` }
      },
    }
    expect(migrate({ schemaVersion: 1, name: 'Écran' }, steps, 3)).toEqual({
      ok: true,
      screen: { schemaVersion: 3, name: 'Écran v3' },
      migrated: true,
    })
    expect(migrate({ schemaVersion: 1 }, { 2: steps[2] }, 3)).toMatchObject({ ok: false, error: expect.stringContaining('format 1') })
  })
})
