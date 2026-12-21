import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { VIEWS } from '../views.svelte'
import { screenFor } from './activation'
import { DEFAULT_SCREENS } from './defaults'
import ScreenView from './ScreenView.svelte'

describe('default screens', () => {
  it('gives one screen per view', () => {
    for (const view of VIEWS) expect(screenFor(DEFAULT_SCREENS, view.id)?.view).toBe(view.id)
  })

  it('shows the screen chosen in the settings, and falls back when it is gone', () => {
    const mining = DEFAULT_SCREENS.find((s) => s.view === 'mining')!
    expect(screenFor(DEFAULT_SCREENS, 'pilot', { pilot: mining.id })?.id).toBe(mining.id)
    expect(screenFor(DEFAULT_SCREENS, 'pilot', { pilot: 'disparu' })?.view).toBe('pilot')
  })

  it('offers the ATC requests in the pilot view', () => {
    const pilot = screenFor(DEFAULT_SCREENS, 'pilot')!
    const actions = pilot.widgets.flatMap((w) => (w.type === 'actions' ? w.buttons.map((b) => b.action) : []))
    expect(actions).toEqual(expect.arrayContaining(['v_atc_request', 'v_atc_loading_area_request']))
  })

  it('places widgets without overlap', () => {
    for (const screen of DEFAULT_SCREENS) {
      const taken = new Set<string>()
      for (const w of screen.widgets) {
        for (let x = w.x; x < w.x + w.w; x++) {
          for (let y = w.y; y < w.y + w.h; y++) {
            const cell = `${x},${y}`
            expect(taken.has(cell), `${screen.id} ${w.type} at ${cell}`).toBe(false)
            taken.add(cell)
          }
        }
      }
    }
  })

  it('renders every default screen', () => {
    const port = { canTrigger: () => false, trigger: async () => 'ok' as const }
    for (const screen of DEFAULT_SCREENS) {
      const { body } = render(ScreenView, { props: { screen, fields: {}, port } })
      expect(body).toContain(`data-screen="${screen.id}"`)
    }
  })
})

describe('default screens content', () => {
  it('shows each field once per screen (a curve shows its value too)', () => {
    for (const screen of DEFAULT_SCREENS) {
      const seen = new Set<string>()
      for (const w of screen.widgets) {
        if (!('field' in w) || !w.field) continue
        expect(seen.has(w.field), `${screen.id}: ${w.field} twice`).toBe(false)
        seen.add(w.field)
      }
    }
  })
})
