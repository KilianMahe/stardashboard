import { describe, expect, it } from 'vitest'
import { conditionLabel, conditionMet, situation } from './when'

const qt = (name: string) => ({ value: { ordinal: 0, name }, text: name })

describe('display conditions', () => {
  it('reads the context and the quantum drive', () => {
    expect(situation({ 'sd.view': { value: 'pilot', text: '' }, qt_state: qt('TRAVELING') })).toEqual({ view: 'pilot', quantum: true })
    expect(situation({ qt_state: qt('ALIGNING') }).quantum).toBe(true)
    expect(situation({ qt_state: qt('COOLDOWN') }).quantum).toBe(false)
    expect(situation({})).toEqual({ view: null, quantum: false })
  })

  it('shows always without a condition, else when one is met', () => {
    const cruise = { view: 'pilot' as const, quantum: false }
    const jump = { view: 'pilot' as const, quantum: true }
    expect(conditionMet(undefined, cruise)).toBe(true)
    expect(conditionMet(['quantum'], cruise)).toBe(false)
    expect(conditionMet(['quantum'], jump)).toBe(true)
    expect(conditionMet(['on_foot', 'pilot'], cruise)).toBe(true)
    expect(conditionMet(['on_foot'], { view: null, quantum: false })).toBe(false)
  })

  it('names the conditions for the badge', () => {
    expect(conditionLabel(undefined)).toBeNull()
    expect(conditionLabel(['quantum', 'pilot'])).toBe('En quantum · Pilote')
  })
})
