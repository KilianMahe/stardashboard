// State lamps: annunciators and on / off systems.

import { fieldDef, isOn, stateName } from '../catalog'
import type { Fields } from '../protocol'

export type LampState = 'unknown' | 'off' | 'nominal' | 'minor' | 'major' | 'on'

export interface Lamp {
  id: string
  label: string
  longLabel: string
  state: LampState
  flashing: boolean
}

/** Annunciators of the ship, in the order of the mockups. */
export const ANNUNCIATORS = [
  'ann_pwr',
  'ann_wpn',
  'ann_thr',
  'ann_shld',
  'ann_cool',
  'ann_qdrv',
  'ann_radr',
  'ann_prox',
  'ann_hit',
  'ann_misl',
] as const

/** Power systems of the ship. */
export const POWER_SYSTEMS = [
  'pwr_plants',
  'pwr_engines',
  'pwr_weapons',
  'pwr_shields',
  'pwr_shield_emitters',
  'pwr_coolers',
  'pwr_life_support',
  'pwr_sensors',
  'pwr_gravity_gen',
] as const

/** A lamp for an annunciator (enum NOMINAL / OFF / MINOR_* / MAJOR_*) or a boolean field. */
export function lamp(fields: Fields, id: string, label?: string): Lamp {
  const def = fieldDef(id)
  const base = { id, label: label ?? def?.label ?? id, longLabel: def?.longLabel ?? id, flashing: false }
  const value = fields[id]?.value
  if (value === undefined) return { ...base, state: 'unknown' }
  if (def?.shape === 'enum') {
    const name = stateName(value) ?? ''
    if (name.startsWith('MAJOR')) return { ...base, state: 'major', flashing: name.endsWith('FLASHING') }
    if (name.startsWith('MINOR')) return { ...base, state: 'minor', flashing: name.endsWith('FLASHING') }
    if (name === 'NOMINAL') return { ...base, state: 'nominal' }
    if (name === 'OFF') return { ...base, state: 'off' }
    return { ...base, state: 'unknown' }
  }
  return { ...base, state: isOn(value) ? 'on' : 'off' }
}
