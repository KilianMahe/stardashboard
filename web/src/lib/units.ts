// Units of the saved screens and overlays (ticket 510). Some data changed the unit they are shown
// in: the boost (0 to 1) is now in % (0 to 100), like the fuel and the shields. The limits saved
// with them (conditions, minimum and maximum, thresholds) are in the shown unit, so they are
// converted once, when a screen or an overlay without the current `units` mark is read: the mark
// is then saved with it, and a file is never converted twice.

/** Revision of the shown units. Saved screens and overlays carry it (`units`). */
export const UNITS_REVISION = 2

/** Fields whose shown value was multiplied, by how much, since the screens without `units`. */
export const RESCALED: Readonly<Record<string, number>> = { boost_reserves: 100, boost_output: 100 }

type Json = Record<string, unknown>

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
/** × factor without the float noise of 0.3 × 100. */
const scaled = (v: unknown, factor: number) => (typeof v === 'number' ? Number((v * factor).toPrecision(12)) : v)

function scaleLimits(limits: unknown, factor: number): unknown {
  if (!isObject(limits)) return limits
  return Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, scaled(v, factor)]))
}

/** One widget in the units of now: its conditions on rescaled fields, and its own range and
 * thresholds when its main field is rescaled. */
export function migrateWidget(widget: unknown): unknown {
  if (!isObject(widget)) return widget
  const out: Json = { ...widget }
  if (Array.isArray(widget.when)) {
    out.when = widget.when.map((rule) => {
      const factor = isObject(rule) && typeof rule.field === 'string' ? RESCALED[rule.field] : undefined
      if (!factor || !isObject(rule)) return rule
      const copy: Json = { ...rule }
      for (const key of ['value', 'to'] as const) if (typeof rule[key] === 'number') copy[key] = scaled(rule[key], factor)
      return copy
    })
  }
  const factor = typeof widget.field === 'string' ? RESCALED[widget.field] : undefined
  if (factor) {
    for (const key of ['min', 'max'] as const) if (key in widget) out[key] = scaled(widget[key], factor)
    for (const key of ['low', 'high'] as const) if (key in widget) out[key] = scaleLimits(widget[key], factor)
  }
  return out
}

/** A screen read from a file, the bridge or an import, in the units of now, with the mark. */
export function migrateScreen(data: unknown): unknown {
  if (!isObject(data) || data.units === UNITS_REVISION || !Array.isArray(data.widgets)) return data
  return { ...data, units: UNITS_REVISION, widgets: data.widgets.map(migrateWidget) }
}

/** An overlay layout, the same way. */
export function migrateOverlay(data: unknown): unknown {
  if (!isObject(data) || data.units === UNITS_REVISION || !Array.isArray(data.items)) return data
  return { ...data, units: UNITS_REVISION, items: data.items.map((item) => (isObject(item) ? { ...item, widget: migrateWidget(item.widget) } : item)) }
}
