// How a number of the game is shown: its unit (automatic or fixed) and its decimals. The one
// formatting function of the widgets, the Quantum card and the contract card. Only the text
// changes: gauges, thresholds, conditions and saved settings keep the field's own unit.

import { formatNumber as formatLocal } from '../i18n/index.svelte'

const DASH = '—'

function fixed(value: number, decimals: number): string {
  return formatLocal(value, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** The units a format may choose. */
export const UNIT_IDS = ['m', 'km', 'Mm', 'Gm', 's', 'min', 'h', 'm/s', 'km/h'] as const
export type UnitId = (typeof UNIT_IDS)[number]

interface Unit {
  id: UnitId
  /** Size of the unit in the family's base unit. */
  size: number
  /** Decimals by default when the unit is shown. */
  decimals: number
}

interface Family {
  units: readonly Unit[]
  /** The unit follows the value, up from the smallest one. */
  auto: boolean
}

const DISTANCE: Family = {
  units: [
    { id: 'm', size: 1, decimals: 0 },
    { id: 'km', size: 1e3, decimals: 1 },
    { id: 'Mm', size: 1e6, decimals: 1 },
    { id: 'Gm', size: 1e9, decimals: 2 },
  ],
  auto: true,
}

const DURATION: Family = {
  units: [
    { id: 's', size: 1, decimals: 0 },
    { id: 'min', size: 60, decimals: 1 },
    { id: 'h', size: 3600, decimals: 1 },
  ],
  auto: true,
}

const SPEED: Family = {
  units: [
    { id: 'm/s', size: 1, decimals: 1 },
    { id: 'km/h', size: 1 / 3.6, decimals: 1 },
  ],
  auto: false,
}

/** Fields shown in another unit on request, with the unit the game (or the catalog) gives them in,
 * and whether they follow the value by default. */
const FIELDS: Readonly<Record<string, { family: Family; unit: UnitId; auto: boolean }>> = {
  qt_dist: { family: DISTANCE, unit: 'm', auto: true },
  qt_eta: { family: DURATION, unit: 's', auto: true },
  alt: { family: DISTANCE, unit: 'm', auto: false },
  radar_alt: { family: DISTANCE, unit: 'm', auto: false },
  speed: { family: SPEED, unit: 'km/h', auto: false },
  vsi: { family: SPEED, unit: 'm/s', auto: false },
}

/** How one data is shown. Without it: the field's default (automatic for the quantum distance and
 * arrival, the field's own unit otherwise). */
export interface DataFormat {
  /** `auto`: the unit follows the value; else a fixed unit of the field's family. */
  unit?: 'auto' | UnitId
  /** Decimals; each unit's own without it. Durations in `auto` have none. */
  decimals?: number
  /** In `auto`: from how many of each larger unit it is used (1 by default: 1 km, 1 Mm, 1 min…). */
  from?: Partial<Record<UnitId, number>>
}

/** What a field offers: its units, whether it may follow the value, and its default. */
export interface FieldFormats {
  units: readonly UnitId[]
  auto: boolean
  /** The field's own unit (thresholds and conditions are in it). */
  unit: UnitId
  defaultUnit: 'auto' | UnitId
  /** The units `from` may set, larger than the smallest. */
  steps: readonly UnitId[]
}

export function fieldFormats(id: string | undefined): FieldFormats | undefined {
  const spec = id === undefined ? undefined : FIELDS[id]
  if (!spec) return undefined
  const units = spec.family.units.map((u) => u.id)
  return { units, auto: spec.family.auto, unit: spec.unit, defaultUnit: spec.auto ? 'auto' : spec.unit, steps: spec.family.auto ? units.slice(1) : [] }
}

/** Whether `format` fits field `id`: its units, `from` only on larger units. */
export function formatFits(id: string, format: DataFormat): boolean {
  const formats = fieldFormats(id)
  if (!formats) return false
  if (format.unit === 'auto' && !formats.auto) return false
  if (format.unit !== undefined && format.unit !== 'auto' && !formats.units.includes(format.unit)) return false
  return Object.keys(format.from ?? {}).every((u) => formats.steps.includes(u as UnitId))
}

/** The unit an automatic format last chose, kept by each widget: the unit only goes back down once
 * the value is 2 % under the step, so that it does not blink around it. */
export interface UnitMemory {
  unit?: UnitId
}

const HYSTERESIS = 0.98

function autoUnit(family: Family, base: number, format: DataFormat, memory?: UnitMemory): Unit {
  const abs = Math.abs(base)
  const step = (u: Unit) => (format.from?.[u.id] ?? 1) * u.size
  let chosen = family.units[0]!
  for (const u of family.units.slice(1)) if (abs >= step(u)) chosen = u
  const kept = memory?.unit === undefined ? undefined : family.units.find((u) => u.id === memory.unit)
  if (kept && kept.size > chosen.size && kept !== family.units[0] && abs >= step(kept) * HYSTERESIS) chosen = kept
  if (memory) memory.unit = chosen.id
  return chosen
}

/** `2 min 05`, `1 h 12`, `12` with the unit `s`. */
function clock(seconds: number, unit: Unit): { display: string; unit: string } {
  const s = Math.round(Math.abs(seconds))
  const sign = seconds < 0 && s > 0 ? '−' : ''
  if (unit.id === 'h') return { display: `${sign}${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`, unit: '' }
  if (unit.id === 'min') return { display: `${sign}${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`, unit: '' }
  return { display: `${sign}${fixed(s, 0)}`, unit: 's' }
}

/**
 * Text and unit of `value` (in the field's own unit) for field `id` with `format`; `undefined` when
 * the field has no other unit (the caller shows it as before). `precision`: the widget's decimals,
 * used for the field's own unit when the format sets none.
 */
export function formatField(
  id: string,
  value: number,
  format: DataFormat = {},
  memory?: UnitMemory,
  precision?: number,
): { display: string; unit: string } | undefined {
  const spec = FIELDS[id]
  if (!spec) return undefined
  const family = spec.family
  const own = family.units.find((u) => u.id === spec.unit)!
  const base = value * own.size
  const wanted = format.unit ?? (spec.auto ? 'auto' : spec.unit)
  if (wanted === 'auto' && family.auto) {
    const unit = autoUnit(family, base, format, memory)
    if (family === DURATION && format.decimals === undefined) return clock(base, unit)
    return { display: fixed(base / unit.size, format.decimals ?? unit.decimals), unit: unit.id }
  }
  const unit = family.units.find((u) => u.id === wanted) ?? own
  const decimals = format.decimals ?? (unit === own && precision !== undefined ? precision : unit.decimals)
  return { display: fixed(base / unit.size, decimals), unit: unit.id }
}

/** A duration in seconds as the widgets show it: `12 s`, `2 min 05`, `1 h 12`; `—` for nothing. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return DASH
  const { display, unit } = formatField('qt_eta', seconds)!
  return unit ? `${display} ${unit}` : display
}

/** A distance in metres with a fitting unit: m, km, Mm, Gm. */
export function formatDistance(metres: number | null, memory?: UnitMemory): string {
  if (metres === null || !Number.isFinite(metres)) return DASH
  const { display, unit } = formatField('qt_dist', metres, {}, memory)!
  return `${display} ${unit}`
}
