import { describe, expect, it } from 'vitest'
import { formatNumber, reading } from './reading'

describe('reading', () => {
  it('scales ratios to percent and finds their range', () => {
    const r = reading({ h2_fuel: { value: 0.42, text: '42%' } }, 'h2_fuel')
    expect(r.value).toBeCloseTo(42)
    expect(r.max).toBe(100)
    expect(r.ratio).toBeCloseTo(0.42)
    expect(r.display).toBe('42')
    expect(r.unit).toBe('%')
    expect(r.severity).toBe('warning')
  })

  it('fills the quantum gauges from the start of the jump, empty out of it', () => {
    const jump = (dist: number, eta: number) => ({
      qt_dist: { value: dist, text: '' },
      qt_eta: { value: eta, text: '' },
      'sd.qt_dist_start': { value: 1e10, text: '' },
      'sd.qt_eta_start': { value: 40, text: '' },
    })
    expect(reading(jump(1e10, 40), 'qt_dist').ratio).toBe(1)
    expect(reading(jump(2.5e9, 10), 'qt_dist').ratio).toBeCloseTo(0.25)
    expect(reading(jump(2.5e9, 10), 'qt_eta').ratio).toBeCloseTo(0.25)
    expect(reading(jump(0, 0), 'qt_eta').ratio).toBe(0)
    // Arrived: empty, the text a dash, and no alert.
    const out = reading({}, 'qt_dist')
    expect([out.ratio, out.display, out.severity]).toEqual([null, '—', 'normal'])
    // The player's own maximum wins.
    expect(reading(jump(2.5e9, 10), 'qt_dist', { max: 5e9 }).ratio).toBeCloseTo(0.5)
    // The text keeps the distance left in its unit.
    expect(reading(jump(2.5e9, 10), 'qt_dist').unit).toBe('Gm')
  })

  it('goes round 360° for the heading', () => {
    expect(reading({ heading: { value: 90, text: '' } }, 'heading').ratio).toBeCloseTo(0.25)
  })

  it('takes a gauge maximum from the value', () => {
    const r = reading({ health: { value: { current: 20, max: 80 }, text: '20' } }, 'health')
    expect(r.ratio).toBeCloseTo(0.25)
    expect(r.severity).toBe('danger')
  })

  it('reads hunger and thirst from 0 to 100, 100 being full: low is the alert', () => {
    for (const id of ['hunger', 'thirst']) {
      const full = reading({ [id]: { value: { current: 100, max: 100 }, text: '100' } }, id)
      expect(full.ratio).toBe(1)
      expect(full.severity).toBe('normal')
      expect(reading({ [id]: { value: { current: 25, max: 100 }, text: '25' } }, id).severity).toBe('warning')
      expect(reading({ [id]: { value: { current: 10, max: 100 }, text: '10' } }, id).severity).toBe('danger')
      expect(reading({ [id]: { value: { current: 3, max: 100 }, text: '3' } }, id).severity).toBe('critical')
    }
  })

  it('lets the widget override range, precision and thresholds', () => {
    const r = reading({ alt: { value: 150, text: '150' } }, 'alt', {
      max: 300,
      precision: 1,
      high: { warning: 100 },
    })
    expect(r.ratio).toBeCloseTo(0.5)
    expect(r.display).toBe('150,0')
    expect(r.severity).toBe('warning')
  })

  it('shows a dash for a missing field and the text for others', () => {
    expect(reading({}, 'speed')).toMatchObject({ present: false, display: '—', value: null, ratio: null })
    expect(reading({ veh_name: { value: 'Cutlass', text: 'Cutlass' } }, 'veh_name').display).toBe('Cutlass')
  })

  it('clamps the ratio', () => {
    expect(reading({ alt: { value: 900, text: '' } }, 'alt', { max: 300 }).ratio).toBe(1)
  })
})

it('formats numbers the French way', () => {
  expect(formatNumber(1234.5, 1).replace(/\s/g, ' ')).toBe('1 234,5')
})
