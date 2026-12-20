/// <reference types="node" />
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { screenFor } from './activation'
import { type Screen, parseScreen, screenJsonSchema } from './schema'
import ScreenView from './ScreenView.svelte'

const base = {
  schemaVersion: 1,
  id: 'test',
  name: 'Test',
  view: 'pilot',
  grid: { columns: 4, rows: 3 },
  widgets: [
    { type: 'readout', x: 0, y: 0, w: 1, h: 1, title: 'Vitesse', field: 'speed' },
    { type: 'actions', x: 1, y: 0, w: 3, h: 1, buttons: [{ action: 'v_lights', label: 'Feux' }] },
  ],
}

describe('parseScreen', () => {
  it('accepts a valid screen, as object or text', () => {
    expect(parseScreen(base).ok).toBe(true)
    expect(parseScreen(JSON.stringify(base)).ok).toBe(true)
  })

  it('refuses unknown keys, widgets and fields', () => {
    const errors = (screen: unknown) => {
      const result = parseScreen(screen)
      return result.ok ? [] : result.errors
    }
    expect(errors({ ...base, script: 'alert(1)' }).length).toBeGreaterThan(0)
    expect(errors({ ...base, widgets: [{ type: 'iframe', x: 0, y: 0, w: 1, h: 1 }] }).length).toBeGreaterThan(0)
    expect(errors({ ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'nope' }] }).join()).toContain('champ inconnu')
    expect(errors({ ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'speed', onclick: 'x' }] }).length).toBeGreaterThan(0)
  })

  it('refuses a theme that is not plain colors', () => {
    expect(parseScreen({ ...base, theme: { accent: '#ff8800' } }).ok).toBe(true)
    expect(parseScreen({ ...base, theme: { accent: 'red; background: url(x)' } }).ok).toBe(false)
    expect(parseScreen({ ...base, theme: { font: 'Comic' } }).ok).toBe(false)
  })

  it('refuses widgets outside the grid, other versions and broken JSON', () => {
    const outside = { ...base, widgets: [{ type: 'shields', x: 3, y: 0, w: 2, h: 1 }] }
    const result = parseScreen(outside)
    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors.join()).toContain('dépasse')
    expect(parseScreen({ ...base, schemaVersion: 2 }).ok).toBe(false)
    expect(parseScreen('{nope')).toEqual({ ok: false, errors: ['JSON invalide'] })
  })

  it('only switches fields the player can switch', () => {
    const switches = (fields: string[]) => ({ ...base, widgets: [{ type: 'switches', x: 0, y: 0, w: 2, h: 1, fields }] })
    expect(parseScreen(switches(['gear', 'transformation'])).ok).toBe(true)
    const result = parseScreen(switches(['speed']))
    expect(result.ok ? '' : result.errors.join()).toContain('non commutable')
  })

  it('accepts the bridge fields', () => {
    const screen = { ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'sd.contract_title' }] }
    expect(parseScreen(screen).ok).toBe(true)
  })
})

describe('screens', () => {
  const screen = (id: string, view?: string) => ({ ...(parseScreen({ ...base, id, view }) as { screen: Screen }).screen })

  it('picks the screen of the view, else the first', () => {
    const screens = [screen('a', 'on_foot'), screen('b', 'pilot')]
    expect(screenFor(screens, 'pilot')?.id).toBe('b')
    expect(screenFor(screens, 'mining')?.id).toBe('a')
    expect(screenFor([], 'pilot')).toBeNull()
  })

  it('renders widgets on the grid, in panels when titled, with the theme', () => {
    const parsed = parseScreen({ ...base, theme: { accent: '#ff8800' } })
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const port = { canTrigger: () => true, trigger: async () => 'ok' as const }
    const { body } = render(ScreenView, { props: { screen: parsed.screen, fields: { speed: { value: 10, text: '' } }, port } })
    expect(body).toContain('--sd-accent: #ff8800')
    expect(body).toContain('grid-area: 1 / 1 / span 1 / span 1')
    expect(body).toContain('>Vitesse<')
    expect(body).toContain('Feux')
  })

  it('keeps schemas/screen.schema.json up to date (UPDATE_SCHEMAS=1 to rewrite)', () => {
    const path = new URL('../../../../schemas/screen.schema.json', import.meta.url)
    const json = `${JSON.stringify(screenJsonSchema(), null, 2)}\n`
    if (process.env.UPDATE_SCHEMAS === '1' || !existsSync(path)) writeFileSync(path, json)
    expect(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')).toBe(json)
  })
})
