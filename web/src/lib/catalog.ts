// Field catalog of the web app: lookups and value helpers over the generated catalog.

import { FIELDS as GAME_FIELDS, type FieldDef, type FieldId as GameFieldId, type Limits } from './catalog.gen'
import { intlTag, t, type Key } from './i18n/index.svelte'
import type { FieldValue, RawValue } from './protocol'

export { type FieldDef }

/** Session fields outside the SDK catalog: made by the bridge from the debug telemetry, or by the browser. */
export const SESSION_FIELD_IDS = ['sd.shard', 'sd.universe_time', 'sd.local_time', 'sd.vram', 'sd.vram_percent', 'sd.play_session', 'sd.play_total'] as const
export type SessionFieldId = (typeof SESSION_FIELD_IDS)[number]
export type FieldId = GameFieldId | SessionFieldId

/** The PC's clock, filled by the browser (`localTimeField`). */
export const LOCAL_TIME = 'sd.local_time'

type SessionKey = 'fields.shard' | 'fields.universeTime' | 'fields.localTime' | 'fields.vram' | 'fields.vramPercent' | 'fields.playSession' | 'fields.playTotal'

function sessionField(id: SessionFieldId, label: string, key: SessionKey, source: string, more: Partial<FieldDef> = {}): FieldDef {
  return {
    id,
    extract: source,
    label,
    get longLabel() {
      return t(key)
    },
    kind: 'enum',
    shape: 'string',
    access: { kind: 'readOnly' },
    ...more,
  }
}

/** Near a full budget, the game moves textures to the PC's memory and stutters. */
export const VRAM_LIMITS = { warning: 85, danger: 95 }

const SESSION_FIELDS: readonly FieldDef[] = [
  sessionField('sd.shard', 'SHARD', 'fields.shard', 'sd-bridge'),
  sessionField('sd.universe_time', 'UNIV', 'fields.universeTime', 'sd-bridge'),
  sessionField('sd.local_time', 'TIME', 'fields.localTime', 'browser'),
  // The game's own video memory (game.debug.vram): used, out of the budget the driver gives it.
  {
    ...sessionField('sd.vram', 'VRAM', 'fields.vram', 'sd-bridge', { kind: 'gauge', shape: 'gauge', precision: 1 }),
    get unit() {
      return t('units.gb')
    },
  },
  sessionField('sd.vram_percent', 'VRAM%', 'fields.vramPercent', 'sd-bridge', { kind: 'scalar', shape: 'number', precision: 0, unit: '%', high: VRAM_LIMITS }),
  // Time in game measured by the bridge, in seconds, shown `2 h 05`.
  sessionField('sd.play_session', 'SESS', 'fields.playSession', 'sd-bridge'),
  sessionField('sd.play_total', 'TOTAL', 'fields.playTotal', 'sd-bridge'),
]

/** English name of the game's fields, as the SDK gives it (searched too, and shown in the docs). */
const ENGLISH: ReadonlyMap<string, string> = new Map(GAME_FIELDS.map((def) => [def.id, def.longLabel]))

/** English name of a field of the game, as the SDK gives it (`undefined` for the bridge's own). */
export function englishName(id: string): string | undefined {
  return ENGLISH.get(id)
}

/** Hunger and thirst go from 0 to 100, 100 being full (confirmed in game): low is the alert. The
 * SDK gives them no thresholds. */
export const NEEDS_LOW: Readonly<Record<string, Limits>> = {
  hunger: { warning: 30, danger: 15, critical: 5 },
  thirst: { warning: 30, danger: 15, critical: 5 },
}

/** A field of the game, its name in the language of the interface (the English one when untranslated). */
function translated(def: FieldDef): FieldDef {
  const english = def.longLabel
  const key = `fieldName.${def.id}` as Key
  return {
    ...def,
    ...(NEEDS_LOW[def.id] && !def.low ? { low: NEEDS_LOW[def.id] } : {}),
    get longLabel() {
      const name = t(key)
      return name === key ? english : name
    },
  }
}

/** Every field a widget can show: the game's, then the session ones. */
export const FIELDS: readonly FieldDef[] = [...(GAME_FIELDS as readonly FieldDef[]).map(translated), ...SESSION_FIELDS]

const BY_ID: ReadonlyMap<string, FieldDef> = new Map(FIELDS.map((def) => [def.id, def]))

/** The PC's time as a field: minutes since midnight, shown `HH:MM` in the language's format. */
export function localTimeField(now: Date, tag: string = intlTag()): FieldValue {
  const text = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
  return { value: now.getHours() * 60 + now.getMinutes(), text }
}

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
