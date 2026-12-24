// Example values for the preview of a widget's settings (ticket 509): every field of the catalog
// gets a fixed value that shows its settings at work (a gauge part full, a state, a text), so that
// the preview is the same each time and a setting that depends on the game's value is seen without
// the game.

import { FIELDS, type FieldDef } from '../catalog'
import type { FieldValue, Fields, RawValue } from '../protocol'

/**
 * The shown example value: 42 (of 100 for a gauge), moved into the normal band between the field's
 * own low and high limits (health warns under 50: 75), so that each limit the player sets, low or
 * high, visibly changes the colour once the value crosses it.
 */
export function sampleShown(def: FieldDef): number {
  const lows = Object.values(def.low ?? {}).filter((v): v is number => typeof v === 'number')
  const highs = Object.values(def.high ?? {}).filter((v): v is number => typeof v === 'number')
  const lo = lows.length > 0 ? Math.max(...lows) : undefined
  const hi = highs.length > 0 ? Math.min(...highs) : undefined
  const top = def.shape === 'gauge' || def.kind === 'ratio01' ? 100 : undefined
  // A load factor of 42 g leaves every G scale: 1.5 g instead.
  let shown = def.unit === 'G' ? 1.5 : 42
  if (lo !== undefined && shown <= lo) shown = hi !== undefined ? (lo + hi) / 2 : top !== undefined ? (lo + top) / 2 : lo * 1.5 + 1
  if (hi !== undefined && shown >= hi) shown = lo !== undefined ? (lo + hi) / 2 : hi / 2
  return shown
}

function sampleOf(def: FieldDef): FieldValue | null {
  const scale = def.multiply ?? 1
  const shown = sampleShown(def)
  const raw = (value: RawValue, text: string): FieldValue => ({ value, text })
  switch (def.shape) {
    case 'gauge':
      return raw({ current: shown / scale, max: 100 / scale }, '')
    case 'number':
      if (def.kind === 'ratio01') return raw(shown / 100, '')
      if (def.kind === 'count') return raw(3, '3')
      return raw(shown / scale, '')
    case 'bool':
      return raw(true, '')
    case 'availability':
      return raw({ enabled: true, active: true }, '')
    case 'enum': {
      const states = (def.states ?? []).filter((s) => s.name !== 'UNSPECIFIED')
      const state = states[1] ?? states[0]
      return state ? raw({ ordinal: state.ordinal, name: state.name }, state.name) : null
    }
    case 'string':
      return raw(def.longLabel, def.longLabel)
    default:
      return null
  }
}

/** Example values for every field of the catalog. */
export function sampleFields(): Fields {
  const fields: Fields = {}
  for (const def of FIELDS) {
    const value = sampleOf(def)
    if (value) fields[def.id] = value
  }
  // The bridge's play time counters are numbers of seconds.
  fields['sd.play_total'] = { value: 123 * 3600 + 25 * 60, text: '123 h 25' }
  fields['sd.play_session'] = { value: 2 * 3600 + 5 * 60, text: '2 h 05' }
  fields['sd.vram'] = { value: { current: 6.3, max: 12 }, text: '6.3 / 12.0 GB' }
  fields['sd.vram_percent'] = { value: 52, text: '52 %' }
  fields['sd.local_time'] = { value: '21:42', text: '21:42' }
  fields['sd.universe_time'] = { value: '2956-04-12 21:42', text: '2956-04-12 21:42' }
  fields['sd.shard'] = { value: 'EU-042', text: 'EU-042' }
  // A quantum jump under way: a third of the distance and of the time left, in their units.
  fields['qt_dist'] = { value: 3.2e9, text: '' }
  fields['qt_eta'] = { value: 95, text: '' }
  fields['sd.qt_dist_start'] = { value: 9.6e9, text: '' }
  fields['sd.qt_eta_start'] = { value: 285, text: '' }
  return fields
}
