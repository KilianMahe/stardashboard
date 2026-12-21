import { describe, expect, it } from 'vitest'
import { FIELDS, fieldDef, gaugeMax, isFieldId, isOn, numeric, severity, stateName, text } from './catalog'

describe('generated catalog', () => {
  it('has the SDK fields with unique identifiers and short labels', () => {
    expect(FIELDS.length).toBeGreaterThanOrEqual(138)
    const ids = new Set(FIELDS.map((def) => def.id))
    expect(ids.size).toBe(FIELDS.length)
    for (const def of FIELDS) expect(def.label.length).toBeLessThanOrEqual(8)
  })

  it('describes the fields the views rely on', () => {
    for (const id of ['locomotion', 'crew_role', 'operator_mode', 'atmo_density', 'speed', 'health']) {
      expect(isFieldId(id), id).toBe(true)
    }
    expect(fieldDef('gear')?.access).toEqual({
      kind: 'toggle',
      action: 'v_toggle_landing_system',
      invert: false,
    })
    expect(fieldDef('locomotion')?.states?.map((state) => state.name)).toContain('ON_FOOT')
  })
})

describe('value helpers', () => {
  const fuel = fieldDef('h2_fuel')

  it('scales ratios to the unit shown', () => {
    expect(numeric(fuel, 0.72)).toBeCloseTo(72)
    expect(numeric(fuel, null)).toBeNull()
    expect(numeric(undefined, { current: 80, max: 100 })).toBe(80)
    expect(gaugeMax(undefined, { current: 80, max: 100 })).toBe(100)
    expect(numeric(undefined, true)).toBe(1)
    expect(numeric(undefined, { ordinal: 3, name: 'SEATED' })).toBe(3)
  })

  it('reads enum names and on / off states', () => {
    expect(stateName({ ordinal: 1, name: 'ON_FOOT' })).toBe('ON_FOOT')
    expect(stateName(42)).toBeNull()
    expect(isOn({ enabled: true, active: true })).toBe(true)
    expect(isOn({ enabled: true, active: false })).toBe(false)
    expect(isOn(true)).toBe(true)
  })

  it('grades a value against its thresholds', () => {
    expect(severity(72, fuel)).toBe('normal')
    expect(severity(45, fuel)).toBe('warning')
    expect(severity(10, fuel)).toBe('danger')
    expect(severity(null, fuel)).toBe('normal')
    expect(severity(95, { high: { critical: 90 } })).toBe('critical')
  })

  it('shows a dash without a value', () => {
    expect(text(undefined)).toBe('—')
    expect(text({ value: 1, text: '1 G' })).toBe('1 G')
  })
})

describe('session fields', () => {
  it('offers the shard, the universe time and the PC time like the game fields', async () => {
    const { FIELDS, fieldDef, isFieldId } = await import('./catalog')
    for (const id of ['sd.shard', 'sd.universe_time', 'sd.local_time']) {
      expect(isFieldId(id)).toBe(true)
      expect(fieldDef(id)?.shape).toBe('string')
      expect(FIELDS.some((def) => def.id === id)).toBe(true)
    }
    expect(fieldDef('sd.local_time')?.longLabel).toBeTruthy()
  })

  it('gives the PC time in the format of the language', async () => {
    const { localTimeField } = await import('./catalog')
    const now = new Date(2026, 11, 21, 9, 5, 30)
    expect(localTimeField(now, 'fr-FR')).toEqual({ value: 9 * 60 + 5, text: '09:05' })
    expect(localTimeField(new Date(2026, 11, 21, 21, 40), 'en-GB').text).toBe('21:40')
  })
})
