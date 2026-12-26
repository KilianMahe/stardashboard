import { describe, expect, it } from 'vitest'
import { parseScreen } from './schema'
import { RuleHold, alertLabel, conditionLabel, conditionMet, missileWarning, ruleMet, rulesMet, situation, widgetShown, type Rule } from './when'
import { shows } from '../overlay/rules'

const qt = (name: string) => ({ value: { ordinal: 0, name }, text: name })

describe('display conditions', () => {
  it('reads the context and the quantum drive', () => {
    expect(situation({ 'sd.view': { value: 'pilot', text: '' }, qt_state: qt('TRAVELING') })).toEqual({ view: 'pilot', quantum: true, atmosphere: false, missile: false })
    expect(situation({ qt_state: qt('ALIGNING') }).quantum).toBe(true)
    expect(situation({ qt_state: qt('COOLDOWN') }).quantum).toBe(false)
    expect(situation({})).toEqual({ view: null, quantum: false, atmosphere: false, missile: false })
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

  it('knows the atmosphere only in a ship, from the bridge', () => {
    const env = (view: string, environment?: string) => ({ 'sd.view': { value: view, text: '' }, ...(environment ? { 'sd.environment': { value: environment, text: '' } } : {}) })
    expect(situation(env('pilot', 'atmosphere')).atmosphere).toBe(true)
    expect(situation(env('mining', 'atmosphere')).atmosphere).toBe(true)
    expect(situation(env('pilot', 'space')).atmosphere).toBe(false)
    expect(situation(env('pilot')).atmosphere).toBe(false)
    // A value left from the ship does not count on foot.
    expect(situation(env('on_foot', 'atmosphere')).atmosphere).toBe(false)
    const low = { view: 'pilot' as const, quantum: false, atmosphere: true }
    expect(conditionMet(['atmosphere'], low)).toBe(true)
    expect(conditionMet(['atmosphere'], { ...low, atmosphere: false })).toBe(false)
    expect(conditionMet(['atmosphere'], { view: 'pilot', quantum: false })).toBe(false)
    expect(conditionLabel(['atmosphere'])).toBe('En atmosphère')
  })

  it('names the conditions for the badge', () => {
    expect(conditionLabel(undefined)).toBeNull()
    expect(conditionLabel(['quantum', 'pilot'])).toBe('En quantum · Pilote')
  })

  it('reads the incoming missile warning, never as a count', () => {
    expect(missileWarning({ ann_misl: qt('NOMINAL') })).toBeNull()
    expect(missileWarning({ ann_misl: qt('OFF') })).toBeNull()
    expect(missileWarning({})).toBeNull()
    expect(missileWarning({ ann_misl: qt('MAJOR_FLASHING') })).toEqual({ level: 'major', flashing: true })
    expect(missileWarning({ ann_misl: qt('MINOR_ON') })).toEqual({ level: 'minor', flashing: false })
    expect(situation({ ann_misl: qt('MAJOR_ON') }).missile).toBe(true)
  })

  it('shows the missile widget only during the warning, and keeps its conditions', () => {
    const calm = { view: 'pilot' as const, quantum: false, missile: false }
    const alert = { ...calm, missile: true }
    expect(widgetShown({ type: 'missile' }, calm)).toBe(false)
    expect(widgetShown({ type: 'missile' }, alert)).toBe(true)
    expect(widgetShown({ type: 'missile', when: ['on_foot'] }, alert)).toBe(false)
    expect(widgetShown({ type: 'readout' }, calm)).toBe(true)
    expect(alertLabel('missile')).toBe('Pendant une alerte missile')
    expect(alertLabel('readout')).toBeNull()
  })

  const num = (value: number) => ({ value, text: String(value) })
  const gauge = (current: number) => ({ value: { current, max: 100 }, text: String(current) })
  const live = {
    shields: num(0.25),
    hunger: gauge(12),
    gear: qt('DEPLOYED'),
    is_landed: { value: true, text: 'true' },
    hull: num(0.8),
    seat_name: { value: { ordinal: 0, name: 'Pilot Seat' }, text: 'Pilot Seat' },
  }

  it('checks numbers in the unit shown, and states, yes / no and texts', () => {
    const met = (rule: Rule) => ruleMet(rule, live)
    expect(met({ field: 'shields', op: 'below', value: 30 })).toBe(true)
    expect(met({ field: 'shields', op: 'above', value: 30 })).toBe(false)
    expect(met({ field: 'shields', op: 'between', value: 20, to: 30 })).toBe(true)
    expect(met({ field: 'shields', op: 'between', value: 30, to: 20 })).toBe(true)
    expect(met({ field: 'shields', op: 'equal', value: 25 })).toBe(true)
    expect(met({ field: 'shields', op: 'notEqual', value: 25 })).toBe(false)
    expect(met({ field: 'hunger', op: 'below', value: 15 })).toBe(true)
    // Hull is 0 to 1 from the game, shown in %: the condition reads the %.
    expect(met({ field: 'hull', op: 'above', value: 79 })).toBe(true)
    expect(met({ field: 'gear', op: 'is', values: ['DEPLOYED', 'DEPLOYING'] })).toBe(true)
    expect(met({ field: 'gear', op: 'isNot', values: ['DEPLOYED'] })).toBe(false)
    expect(met({ field: 'is_landed', op: 'is', values: ['true'] })).toBe(true)
    expect(met({ field: 'is_landed', op: 'is', values: ['false'] })).toBe(false)
  })

  it('never meets a condition on absent data, « is not » included', () => {
    expect(ruleMet({ field: 'qt_fuel', op: 'below', value: 50 }, live)).toBe(false)
    expect(ruleMet({ field: 'qt_fuel', op: 'notEqual', value: 50 }, live)).toBe(false)
    expect(ruleMet({ field: 'vtol', op: 'isNot', values: ['DEPLOYED'] }, live)).toBe(false)
  })

  it('adds the conditions up: all of them, or at least one', () => {
    const rules: Rule[] = [
      { field: 'shields', op: 'below', value: 30 },
      { field: 'gear', op: 'is', values: ['RETRACTED'] },
    ]
    expect(rulesMet(rules, undefined, live)).toBe(false)
    expect(rulesMet(rules, 'all', live)).toBe(false)
    expect(rulesMet(rules, 'any', live)).toBe(true)
    expect(rulesMet([], 'all', live)).toBe(true)
  })

  it('checks the contexts as before, then the data; the editors leave the data out', () => {
    const cruise = { view: 'pilot' as const, quantum: false }
    const low = { type: 'readout', when: ['pilot', { field: 'shields', op: 'below', value: 30 }] as const }
    const high = { type: 'readout', when: ['pilot', { field: 'shields', op: 'above', value: 30 }] as const }
    expect(widgetShown(low, cruise, { fields: live })).toBe(true)
    expect(widgetShown(high, cruise, { fields: live })).toBe(false)
    expect(widgetShown(low, { view: 'on_foot', quantum: false }, { fields: live })).toBe(false)
    // No data given (the editors): always shown in its contexts.
    expect(widgetShown(high, cruise)).toBe(true)
    // The same rule for the overlay.
    const item = { widget: { ...high, x: 0, y: 0, w: 1, h: 1 }, x: 0, y: 0, w: 10, h: 10, opacity: 1, show: [] }
    const context = { view: 'pilot' as const, connected: true, inGame: true, quantum: false }
    expect(shows(item as never, context, { fields: live })).toBe(false)
    expect(shows({ ...item, widget: { ...low, x: 0, y: 0, w: 1, h: 1 } } as never, context, { fields: live })).toBe(true)
    expect(shows(item as never, context)).toBe(true)
  })

  it('holds the answer around a limit so the widget does not blink', () => {
    const hold = new RuleHold(500, 1500)
    expect(hold.update('w', true, 0)).toBe(true)
    // A dip shorter than 1.5 s does not hide it.
    expect(hold.update('w', false, 100)).toBe(true)
    expect(hold.update('w', true, 900)).toBe(true)
    expect(hold.update('w', false, 1000)).toBe(true)
    expect(hold.waiting()).toBe(true)
    expect(hold.update('w', false, 2600)).toBe(false)
    // Showing again waits 0.5 s.
    expect(hold.update('w', true, 3000)).toBe(false)
    expect(hold.update('w', true, 3500)).toBe(true)
    expect(hold.waiting()).toBe(false)
  })

  it('names the conditions on the data for the badge', () => {
    expect(conditionLabel(['pilot', { field: 'shields', op: 'below', value: 30 }, { field: 'is_landed', op: 'is', values: ['true'] }], 'any')).toBe(
      'Pilote · Niveau des boucliers < 30 ou Posé = oui',
    )
  })

  it('validates the conditions like the bridge: operator for the data, values, limits', () => {
    const screen = (when: unknown, whenMode?: string) => ({
      schemaVersion: 1,
      id: 'essai',
      name: 'Essai',
      grid: { columns: 4, rows: 2 },
      widgets: [{ type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'shields', when, ...(whenMode ? { whenMode } : {}) }],
    })
    expect(parseScreen(screen(['quantum', 'pilot'])).ok).toBe(true)
    expect(parseScreen(screen([{ field: 'shields', op: 'below', value: 30 }, { field: 'gear', op: 'is', values: ['DEPLOYED'] }], 'any')).ok).toBe(true)
    for (const bad of [
      [{ field: 'shields', op: 'is', values: ['x'] }],
      [{ field: 'gear', op: 'below', value: 1 }],
      [{ field: 'shields', op: 'between', value: 1 }],
      [{ field: 'gear', op: 'is', values: [] }],
      [{ field: 'nope', op: 'below', value: 1 }],
      [{ field: 'gear', op: 'is', values: ['DEPLOYED'], action: 'v_lights' }],
      ['pilot', 'pilot'],
      Array.from({ length: 9 }, (_, i) => ({ field: 'shields', op: 'above', value: i })),
    ]) {
      expect(parseScreen(screen(bad)).ok, JSON.stringify(bad)).toBe(false)
    }
    expect(parseScreen(screen(['pilot'], 'some')).ok).toBe(false)
  })
})
