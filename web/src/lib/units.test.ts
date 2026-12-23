import { describe, expect, it } from 'vitest'
import { DEFAULT_SCREENS } from './screens/defaults'
import { parseScreen } from './screens/schema'
import { parseOverlay } from './overlay/schema'
import { fieldDef } from './catalog'
import { reading } from './widgets/reading'
import { rulesMet, type Rule } from './screens/when'
import { RESCALED, UNITS_REVISION, migrateScreen } from './units'

/** A screen saved before ticket 510: the boost in 0..1. */
const OLD = {
  schemaVersion: 1,
  id: 'ancien',
  name: 'Ancien',
  grid: { columns: 4, rows: 2 },
  widgets: [
    {
      type: 'bar',
      x: 0,
      y: 0,
      w: 2,
      h: 1,
      field: 'boost_reserves',
      min: 0,
      max: 1,
      low: { warning: 0.3, danger: 0.1 },
      when: [{ field: 'boost_output', op: 'between', value: 0.3, to: 0.7 }, 'pilot', { field: 'shields', op: 'below', value: 30 }],
    },
  ],
}

describe('units of the saved screens (ticket 510)', () => {
  it('shows the boost and the pressure in the unit of the game\u2019s text', () => {
    expect(fieldDef('boost_output')).toMatchObject({ unit: '%', multiply: 100 })
    expect(fieldDef('boost_reserves')).toMatchObject({ unit: '%', multiply: 100 })
    // Pressure: the game sends 1 (atmospheres) and writes 1013 hPa; shown 1013 hPa.
    expect(reading({ pressure: { value: 1, text: '1013' } }, 'pressure')).toMatchObject({ value: 1013.25, unit: 'hPa' })
    expect(reading({ boost_output: { value: 0.42, text: '0.42' } }, 'boost_output')).toMatchObject({ value: 42, unit: '%' })
  })

  it('converts the limits of an older screen once, and keeps their effect', () => {
    const parsed = parseScreen(OLD)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const widget = parsed.screen.widgets[0] as Record<string, unknown>
    expect(parsed.screen.units).toBe(UNITS_REVISION)
    expect(widget).toMatchObject({ min: 0, max: 100, low: { warning: 30, danger: 10 } })
    expect(widget.when).toEqual([{ field: 'boost_output', op: 'between', value: 30, to: 70 }, 'pilot', { field: 'shields', op: 'below', value: 30 }])
    // The same game value meets the condition before and after.
    const fields = { boost_output: { value: 0.5, text: '0.5' } }
    const before = (OLD.widgets[0]!.when[0] as Rule) satisfies Rule
    expect(rulesMet([before], 'all', { boost_output: { value: 0.5, text: '0.5' } })).toBe(false) // unconverted, the old limits miss 50 %
    expect(rulesMet([(widget.when as Rule[])[0]!], 'all', fields)).toBe(true) // between 30 and 70 %, as meant
    // Read again (saved with its mark): never converted twice.
    const again = parseScreen(JSON.parse(JSON.stringify(parsed.screen)))
    expect(again.ok && again.screen).toEqual(parsed.screen)
    expect(migrateScreen(parsed.screen)).toBe(parsed.screen)
  })

  it('converts an older overlay the same way', () => {
    const overlay = {
      schemaVersion: 1,
      name: 'Ancien',
      hideWhenDisconnected: false,
      items: [{ widget: { type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'boost_output', high: { warning: 0.8 } }, x: 0, y: 0, w: 20, h: 10, opacity: 1, show: [] }],
    }
    const parsed = parseOverlay(overlay)
    expect(parsed.ok && parsed.overlay.units).toBe(UNITS_REVISION)
    expect(parsed.ok && parsed.overlay.items[0]!.widget).toMatchObject({ high: { warning: 80 } })
  })

  it('leaves the default screens as they are, but for the mark', () => {
    for (const screen of DEFAULT_SCREENS) {
      expect((migrateScreen(screen) as typeof screen).widgets).toEqual(screen.widgets)
    }
    expect(Object.keys(RESCALED)).toEqual(['boost_reserves', 'boost_output'])
  })
})
