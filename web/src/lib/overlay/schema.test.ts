import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { defaultOverlay, exportOverlay, hasBackground, overlayJsonSchema, parseOverlay } from './schema'
import { loadOverlay, saveOverlay } from './api'

const item = (patch: object = {}) => ({ ...defaultOverlay().items[0], ...patch })
const layout = (patch: object = {}) => ({ ...defaultOverlay(), ...patch })

describe('overlay format', () => {
  it('accepts the default layout and gives it back through export and import', () => {
    expect(parseOverlay(defaultOverlay())).toEqual({ ok: true, overlay: defaultOverlay() })
    expect(parseOverlay(exportOverlay(defaultOverlay()))).toEqual({ ok: true, overlay: defaultOverlay() })
  })

  it('refuses what an overlay must not hold', () => {
    const refused = (value: unknown) => {
      const parsed = parseOverlay(value)
      expect(parsed.ok).toBe(false)
      return parsed.ok ? '' : parsed.errors.join(' | ')
    }
    expect(refused(layout({ extra: 1 }))).toMatch(/extra/)
    expect(refused(layout({ items: [item({ widget: { type: 'actions', x: 0, y: 0, w: 1, h: 1, buttons: [{ action: 'v_atc_request', label: 'ATC' }] } })] }))).toMatch(/lecture seule/)
    expect(refused(layout({ items: [item({ x: 90, w: 18 })] }))).toMatch(/dépasse/)
    expect(refused(layout({ items: [item({ opacity: 0 })] }))).toMatch(/opacity/)
    expect(refused(layout({ items: [item({ show: ['space'] })] }))).toMatch(/show/)
    expect(refused(layout({ name: '<b>x</b>' }))).toMatch(/balises/)
    expect(refused(layout({ schemaVersion: 2 }))).toMatch(/plus récente/)
    expect(refused('{')).toMatch(/JSON invalide/)
  })

  it('keeps schemas/overlay.schema.json up to date (UPDATE_SCHEMAS=1 to rewrite)', () => {
    const path = new URL('../../../../schemas/overlay.schema.json', import.meta.url)
    const json = `${JSON.stringify(overlayJsonSchema(), null, 2)}\n`
    if (process.env.UPDATE_SCHEMAS === '1' || !existsSync(path)) writeFileSync(path, json)
    expect(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')).toBe(json)
  })
})

describe('default layout', () => {
  // Kilian's export, the title of the quantum card corrected.
  const KILIAN = {"schemaVersion":1,"name":"Overlay","hideWhenDisconnected":true,"items":[
    {"widget":{"type":"curve","x":0,"y":0,"w":1,"h":1,"field":"uec"},"x":91.5,"y":95.5,"w":8,"h":4.5,"opacity":0.55,"background":false,"show":["on_foot","pilot","crew","mining"]},
    {"widget":{"type":"bar","x":0,"y":0,"w":1,"h":1,"field":"shields","more":[{"field":"hull"}]},"x":17.5,"y":0,"w":13.5,"h":4.5,"opacity":0.65,"background":false,"show":["pilot","mining"]},
    {"widget":{"type":"session","x":0,"y":0,"w":1,"h":1,"entries":["shard","ping","fps","serverFps","vram","localTime"]},"x":60.5,"y":0,"w":22.5,"h":4,"opacity":0.55,"background":false,"show":[]},
    {"widget":{"type":"quantum","x":0,"y":0,"w":1,"h":1,"title":"Saut quantique","hideHeader":true,"when":["quantum"]},"x":82,"y":36,"w":18,"h":13,"opacity":0.9,"background":false,"show":["pilot"]},
    {"widget":{"type":"bar","x":0,"y":0,"w":1,"h":1,"title":"Jauge","hideHeader":true,"field":"h2_fuel","more":[{"field":"qt_fuel"}]},"x":17.5,"y":5,"w":13.5,"h":4.5,"opacity":0.65,"background":false,"show":["pilot","mining"]}
  ]}

  it("is Kilian's layout, as he exported it", async () => {
    const { locale } = await import('../i18n/index.svelte')
    const lang = locale.lang
    try {
      locale.lang = 'fr'
      // With the mark of the units of now (ticket 510).
      expect(JSON.parse(exportOverlay(defaultOverlay()))).toEqual({ ...KILIAN, units: 2 })
      // The hidden titles follow the language.
      locale.lang = 'en'
      expect(defaultOverlay().items[3]!.widget.title).toBe('Quantum jump')
    } finally {
      locale.lang = lang
    }
  })

  it('keeps schemas/overlay.default.json, checked by the bridge too, up to date (UPDATE_SCHEMAS=1 to rewrite)', () => {
    const path = new URL('../../../../schemas/overlay.default.json', import.meta.url)
    const json = `${JSON.stringify(KILIAN, null, 2)}\n`
    if (process.env.UPDATE_SCHEMAS === '1' || !existsSync(path)) writeFileSync(path, json)
    expect(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')).toBe(json)
    expect(parseOverlay(json).ok).toBe(true)
  })
})

describe('overlay on the bridge', () => {
  const reply = (status: number, body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status }))

  it('falls back to the default layout when none is saved, or the saved one is no longer valid', async () => {
    expect(await loadOverlay(reply(200, { layout: null, revision: 3 }))).toEqual({ layout: defaultOverlay(), revision: 3, saved: false, errors: [] })
    const broken = await loadOverlay(reply(200, { layout: { schemaVersion: 1 }, revision: 1 }))
    expect(broken.layout).toEqual(defaultOverlay())
    expect(broken.saved).toBe(true)
    expect(broken.errors.length).toBeGreaterThan(0)
  })

  it('reports the reasons of a refused layout', async () => {
    await expect(saveOverlay(defaultOverlay(), reply(403, { errors: ['seulement depuis ce PC'] }))).rejects.toThrow('seulement depuis ce PC')
  })
})

describe('overlay frame rate measure', () => {
  it('gives the change with the overlay in %', async () => {
    const { benchChange } = await import('./api')
    expect(benchChange({ without: 100, with: 99 })).toBeCloseTo(-1)
    expect(benchChange({ without: null, with: 99 })).toBeNull()
    expect(benchChange({ without: 0, with: 0 })).toBeNull()
  })
})

describe('widgets without background', () => {
  const item = defaultOverlay().items[0]!

  it('shows the frame unless asked, so the overlays made before stay the same', () => {
    const { background: _, ...framed } = item
    expect(hasBackground({ ...defaultOverlay(), background: undefined }, framed)).toBe(true)
    // The default layout (Kilian's) has no frames.
    expect(defaultOverlay().items.every((i) => !hasBackground(defaultOverlay(), i))).toBe(true)
  })

  it('follows the general setting, and a widget may change it', () => {
    const bare = { ...defaultOverlay(), background: false }
    expect(hasBackground(bare, item)).toBe(false)
    expect(hasBackground(bare, { ...item, background: true })).toBe(true)
    expect(hasBackground(defaultOverlay(), { ...item, background: false })).toBe(false)
  })

  it('keeps both settings through export and import, apart from opacity', () => {
    const layout = { ...defaultOverlay(), background: false, items: [{ ...item, background: true, opacity: 0.5 }] }
    const back = parseOverlay(exportOverlay(layout))
    expect(back.ok && back.overlay.background).toBe(false)
    expect(back.ok && back.overlay.items[0]!.background).toBe(true)
    expect(back.ok && back.overlay.items[0]!.opacity).toBe(0.5)
    expect(parseOverlay({ ...layout, background: 'no' }).ok).toBe(false)
  })

  it('draws a panel without frame, its content still there', async () => {
    const { render } = await import('svelte/server')
    const { default: Panel } = await import('../ui/Panel.svelte')
    const { createRawSnippet } = await import('svelte')
    const children = createRawSnippet(() => ({ render: () => '<p>42</p>' }))
    const body = render(Panel, { props: { title: '', bare: true, children } }).body
    expect(body).toContain('data-bare="true"')
    expect(body).toContain('<p>42</p>')
  })
})
