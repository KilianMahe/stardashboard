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

  it('takes a style of its own, by id only', () => {
    expect(parseScreen({ ...base, style: 'glace' }).ok).toBe(true)
    expect(parseScreen({ ...base, style: 'from-a-later-version' }).ok).toBe(true)
    expect(parseScreen({ ...base, style: 'url(x)' }).ok).toBe(false)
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

describe('session widget', () => {
  const screen = (widget: object) => ({ ...base, widgets: [{ type: 'session', x: 0, y: 0, w: 4, h: 1, ...widget }] })
  it('accepts a choice of entries, or none for the default set', () => {
    expect(parseScreen(screen({})).ok).toBe(true)
    expect(parseScreen(screen({ entries: ['localTime', 'shard'] })).ok).toBe(true)
  })

  it('refuses an unknown, repeated or empty list of entries', () => {
    expect(parseScreen(screen({ entries: ['weather'] })).ok).toBe(false)
    expect(parseScreen(screen({ entries: ['ping', 'ping'] })).ok).toBe(false)
    expect(parseScreen(screen({ entries: [] })).ok).toBe(false)
  })

  it('draws the entries in their order, with a hint when the debug telemetry is off', () => {
    const parsed = parseScreen(screen({ entries: ['localTime', 'ping'] }))
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const fields = { 'sd.local_time': { value: 545, text: '09:05' } }
    const { body } = render(ScreenView, { props: { screen: parsed.screen, fields, port: { trigger: async () => 'ok', canTrigger: () => false } as never } })
    expect(body.indexOf('data-item="localTime"')).toBeLessThan(body.indexOf('data-item="ping"'))
    expect(body).toContain('09:05')
    expect(body).toContain('Game Telemetry Debug Info')
  })
})

describe('panel header', () => {
  const port = { trigger: async () => 'ok', canTrigger: () => false } as never
  const draw = (widget: object) => {
    const parsed = parseScreen({ ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'speed', ...widget }] })
    if (!parsed.ok) throw new Error(parsed.errors.join())
    return render(ScreenView, { props: { screen: parsed.screen, fields: {}, port } }).body
  }

  it('shows the title line, or hides it on request and keeps the frame', () => {
    expect(draw({ title: 'Vitesse' })).toContain('<header')
    const hidden = draw({ title: 'Vitesse', hideHeader: true })
    expect(hidden).toContain('class="panel')
    expect(hidden).not.toContain('<header')
  })

  it('takes no room for an empty title line', async () => {
    const { default: Panel } = await import('../ui/Panel.svelte')
    const { createRawSnippet } = await import('svelte')
    const children = createRawSnippet(() => ({ render: () => '<p>x</p>' }))
    expect(render(Panel, { props: { title: '', children } }).body).not.toContain('<header')
    expect(render(Panel, { props: { title: 'Bouclier', children } }).body).toContain('<header')
  })
})

describe('display condition', () => {
  const port = { trigger: async () => 'ok', canTrigger: () => false } as never
  it('keeps the place of a hidden widget empty', () => {
    const parsed = parseScreen({ ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, title: 'Saut', field: 'qt_eta', when: ['quantum'] }] })
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const out = render(ScreenView, { props: { screen: parsed.screen, fields: {}, port } }).body
    expect(out).toContain('data-hidden="true"')
    expect(out).not.toContain('Saut')
    const jump = { qt_state: { value: { ordinal: 4, name: 'TRAVELING' }, text: 'TRAVELING' } }
    expect(render(ScreenView, { props: { screen: parsed.screen, fields: jump, port } }).body).toContain('Saut')
  })

  it('refuses an unknown or repeated condition', () => {
    const w = (when: unknown) => parseScreen({ ...base, widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'speed', when }] }).ok
    expect(w(['quantum', 'pilot'])).toBe(true)
    expect(w(['weather'])).toBe(false)
    expect(w(['quantum', 'quantum'])).toBe(false)
  })
})

describe('several data in one widget', () => {
  const port = { trigger: async () => 'ok', canTrigger: () => false } as never
  const screen = (widget: object) => ({ ...base, widgets: [{ x: 0, y: 0, w: 2, h: 2, ...widget }] })

  it('keeps the screens made before: one field, no `more`', () => {
    expect(parseScreen(screen({ type: 'readout', field: 'speed' })).ok).toBe(true)
  })

  it('accepts up to 6 data (4 curves), side by side or one above the other', () => {
    const more = (n: number) => Array.from({ length: n }, () => ({ field: 'alt' }))
    expect(parseScreen(screen({ type: 'readout', field: 'speed', more: more(5), direction: 'vertical' })).ok).toBe(true)
    expect(parseScreen(screen({ type: 'readout', field: 'speed', more: more(6) })).ok).toBe(false)
    expect(parseScreen(screen({ type: 'curve', field: 'speed', more: more(3) })).ok).toBe(true)
    expect(parseScreen(screen({ type: 'curve', field: 'speed', more: more(4) })).ok).toBe(false)
    expect(parseScreen(screen({ type: 'vitals', items: [{ field: 'health' }], direction: 'vertical' })).ok).toBe(true)
    expect(parseScreen(screen({ type: 'bar', field: 'hull', more: [{ field: 'nope' }] })).ok).toBe(false)
  })

  it('draws every datum in its order', () => {
    const parsed = parseScreen(screen({ type: 'bar', field: 'shields', more: [{ field: 'hull', label: 'Coque' }], direction: 'vertical' }))
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const out = render(ScreenView, { props: { screen: parsed.screen, fields: {}, port } }).body
    expect(out).toContain('data-direction="vertical"')
    expect(out.indexOf('Coque')).toBeGreaterThan(0)
  })
})
