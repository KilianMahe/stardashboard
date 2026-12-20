import { describe, expect, it } from 'vitest'
import { FIELDS } from '../catalog'
import { ANNUNCIATORS, POWER_SYSTEMS, lamp } from './lamps'

const ann = (name: string) => ({ value: { ordinal: 0, name }, text: name })

describe('lamp', () => {
  it('reads annunciator states', () => {
    expect(lamp({ ann_pwr: ann('NOMINAL') }, 'ann_pwr')).toMatchObject({ state: 'nominal', label: 'PWR' })
    expect(lamp({ ann_pwr: ann('MINOR_FLASHING') }, 'ann_pwr')).toMatchObject({ state: 'minor', flashing: true })
    expect(lamp({ ann_pwr: ann('MAJOR_ON') }, 'ann_pwr')).toMatchObject({ state: 'major', flashing: false })
    expect(lamp({ ann_pwr: ann('OFF') }, 'ann_pwr').state).toBe('off')
    expect(lamp({}, 'ann_pwr').state).toBe('unknown')
  })

  it('reads on / off systems', () => {
    expect(lamp({ pwr_plants: { value: true, text: 'ON' } }, 'pwr_plants').state).toBe('on')
    expect(lamp({ pwr_plants: { value: false, text: 'OFF' } }, 'pwr_plants', 'Centrale').label).toBe('Centrale')
  })

  it('lists fields that exist in the catalog', () => {
    const ids = new Set(FIELDS.map((def) => def.id))
    for (const id of [...ANNUNCIATORS, ...POWER_SYSTEMS]) expect(ids.has(id), id).toBe(true)
  })
})
