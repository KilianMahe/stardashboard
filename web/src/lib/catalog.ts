// Field catalog of the web app: lookups and value helpers over the generated catalog.

import { FIELDS, type FieldDef, type FieldId } from './catalog.gen'
import type { FieldValue, RawValue } from './protocol'

export { FIELDS, type FieldDef, type FieldId }

const BY_ID: ReadonlyMap<string, FieldDef> = new Map(FIELDS.map((def) => [def.id, def]))

/** Definition of a field, or `undefined` for an unknown identifier. */
export function fieldDef(id: string): FieldDef | undefined {
  return BY_ID.get(id)
}

/** Whether `id` names a field of the catalog. */
export function isFieldId(id: string): id is FieldId {
  return BY_ID.has(id)
}

/**
 * The value as a number in the unit shown (`multiply` applied): numbers, gauges (current),
 * booleans (0 / 1) and enums (ordinal). `null` when there is none.
 */
export function numeric(def: FieldDef | undefined, value: RawValue | undefined): number | null {
  if (value === undefined || value === null) return null
  const scale = def?.multiply ?? 1
  if (typeof value === 'number') return Number.isFinite(value) ? value * scale : null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'string' || Array.isArray(value)) return null
  if ('current' in value) return value.current === null ? null : value.current * scale
  if ('ordinal' in value) return value.ordinal
  return value.active ? 1 : 0
}

/** Maximum of a gauge in the unit shown, or `null`. */
export function gaugeMax(def: FieldDef | undefined, value: RawValue | undefined): number | null {
  if (value === undefined || value === null || typeof value !== 'object') return null
  if (!('max' in value) || value.max === null) return null
  return value.max * (def?.multiply ?? 1)
}

/** Proto state name of an enum value (`DEPLOYED`, `ON_FOOT`…), or `null`. */
export function stateName(value: RawValue | undefined): string | null {
  if (value === undefined || value === null || typeof value !== 'object') return null
  return 'ordinal' in value ? value.name : null
}

/** Whether a boolean or availability field is on. */
export function isOn(value: RawValue | undefined): boolean {
  if (typeof value === 'boolean') return value
  if (value !== null && typeof value === 'object' && 'active' in value) return value.active
  return false
}

/** Severity of a number against the field's thresholds (or the given ones). */
export type Severity = 'normal' | 'warning' | 'danger' | 'critical'

export function severity(
  value: number | null,
  limits: Pick<FieldDef, 'low' | 'high'> | undefined,
): Severity {
  if (value === null || limits === undefined) return 'normal'
  const { low, high } = limits
  if (low?.critical !== undefined && value <= low.critical) return 'critical'
  if (high?.critical !== undefined && value >= high.critical) return 'critical'
  if (low?.danger !== undefined && value <= low.danger) return 'danger'
  if (high?.danger !== undefined && value >= high.danger) return 'danger'
  if (low?.warning !== undefined && value <= low.warning) return 'warning'
  if (high?.warning !== undefined && value >= high.warning) return 'warning'
  return 'normal'
}

/** Display text of a field, or the empty-value dash. */
export function text(value: FieldValue | undefined): string {
  return value?.text ?? '—'
}
