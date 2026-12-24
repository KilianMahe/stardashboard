// A field's value, ready for a widget: number in the unit shown, range, text and severity.

import { type FieldDef, fieldDef, gaugeMax, numeric, type Severity, severity } from '../catalog'
import type { Limits } from '../catalog.gen'
import { formatNumber as formatLocal } from '../i18n/index.svelte'
import { AUEC, AUEC_UNIT, formatAuecNumber } from '../money'
import type { FieldValue, Fields } from '../protocol'
import { type DataFormat, formatField, type UnitMemory } from './units'

export interface Reading {
  def: FieldDef | undefined
  /** The field arrived from the bridge. */
  present: boolean
  /** Number in the unit shown, `null` when the field has none. */
  value: number | null
  /** Bounds of a gauge: the widget's, else the field's (gauge max, 100 for ratios). */
  min: number
  max: number | null
  /** Position between min and max, clamped to 0…1, `null` without a range. */
  ratio: number | null
  /** Value formatted for display, without the unit. */
  display: string
  unit: string
  severity: Severity
}

/** Widget options that override the field's defaults. */
export interface ReadingOptions {
  min?: number
  max?: number
  precision?: number
  low?: Limits
  high?: Limits
  /** Unit and decimals of the text (the value, range and severity stay in the field's unit). */
  format?: DataFormat
  /** Kept by the widget: the last automatic unit, so that it does not blink around a step. */
  memory?: UnitMemory
}

const DASH = '—'

/** Gauge bounds of fields the game gives no maximum for: the quantum distance and arrival fill from
 * their value at the jump's start (kept by the bridge), the heading goes round 360°. */
const STARTS: Readonly<Record<string, string>> = { qt_dist: 'sd.qt_dist_start', qt_eta: 'sd.qt_eta_start' }
const FIXED_MAX: Readonly<Record<string, number>> = { heading: 360 }

/** Whether a gauge of field `id` fills by itself (else it needs a maximum from the player). */
export function fillsByItself(id: string): boolean {
  const def = fieldDef(id)
  return def?.kind === 'ratio01' || def?.shape === 'gauge' || id in STARTS || id in FIXED_MAX
}

function knownMax(fields: Fields, id: string): number | null {
  const start = STARTS[id]
  if (start !== undefined) {
    const v = fields[start]?.value
    return typeof v === 'number' && v > 0 ? v : null
  }
  return FIXED_MAX[id] ?? null
}

/** Formats a number with a fixed number of decimals, in the format of the current language
 * (French: comma, thin space groups). */
export function formatNumber(value: number, precision = 0): string {
  return formatLocal(value, { minimumFractionDigits: precision, maximumFractionDigits: precision })
}

/** Reads field `id` out of the bridge's fields for a widget. */
export function reading(fields: Fields, id: string, options: ReadingOptions = {}): Reading {
  const def = fieldDef(id)
  const field: FieldValue | undefined = fields[id]
  const value = numeric(def, field?.value)
  const min = options.min ?? 0
  const max = options.max ?? gaugeMax(def, field?.value) ?? knownMax(fields, id) ?? (def?.kind === 'ratio01' ? 100 : null)
  const ratio =
    value === null || max === null || max === min ? null : Math.min(1, Math.max(0, (value - min) / (max - min)))
  const limits = { low: options.low ?? def?.low, high: options.high ?? def?.high }
  let display = DASH
  if (field !== undefined) {
    const numericShape = def?.shape === 'number' || def?.shape === 'gauge'
    display = numericShape && value !== null ? formatNumber(value, options.precision ?? def?.precision ?? 0) : field.text
    if (def?.unit === AUEC && value !== null) display = formatAuecNumber(value)
  }
  const shown = field !== undefined && value !== null && def ? formatField(def.id, value, options.format, options.memory, options.precision ?? def.precision) : undefined
  return {
    def,
    present: field !== undefined,
    value,
    min,
    max,
    ratio,
    display: shown?.display ?? display,
    // The money's unit carries its own non-breaking space: « 1 234 aUEC ».
    unit: shown?.unit ?? (def?.unit === AUEC ? AUEC_UNIT : (def?.unit ?? '')),
    severity: severity(value, limits),
  }
}
