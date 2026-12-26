// The in-game overlay's layout: widgets placed in % of the game's screen, each shown in the
// contexts chosen. Saved as versioned JSON that players export and import; every layout goes
// through `parseOverlay`: unknown keys, widgets with buttons and markup are refused.

import * as z from 'zod'
import { t } from '../i18n/index.svelte'
import { markup, widgetSchema, type Widget } from '../screens/schema'
import { VIEWS, type ViewId } from '../views.svelte'
import { UNITS_REVISION, migrateOverlay } from '../units'

/** Version of the overlay format. Bumped on every incompatible change. */
export const OVERLAY_SCHEMA_VERSION = 1

const MAX_ITEMS = 32

/** Widgets that hold buttons: never in the overlay, which is read only. */
export const WITH_BUTTONS: ReadonlySet<string> = new Set(['actions', 'powercontrols', 'flight', 'switches'])

const percent = z.number().min(0).max(100)

const item = z
  .strictObject({
    widget: widgetSchema.refine((w) => !WITH_BUTTONS.has(w.type), { error: () => t('overlay.withButtons') }),
    /** Box in % of the game's screen. */
    x: percent,
    y: percent,
    w: z.number().min(2).max(100),
    h: z.number().min(2).max(100),
    /** 0.2 (faint) to 1 (opaque). */
    opacity: z.number().min(0.2).max(1),
    /** Size of the text and drawings in the box: 0.5 to 2 (1 when left out). */
    scale: z.number().min(0.5).max(2).optional(),
    /** Its frame's background and border; left out: the layout's setting. */
    background: z.boolean().optional(),
    /** The contexts it shows in; empty: always. */
    show: z.array(z.enum(VIEWS.map((v) => v.id) as [ViewId, ...ViewId[]])).max(VIEWS.length),
  })
  .refine((i) => i.x + i.w <= 100 && i.y + i.h <= 100, { error: () => t('overlay.outOfScreen') })

export const overlaySchema = z.strictObject({
  schemaVersion: z.literal(OVERLAY_SCHEMA_VERSION),
  /** Revision of the shown units (ticket 510): left out in older files, converted when read. */
  units: z.literal(UNITS_REVISION).optional(),
  name: z.string().min(1).max(40),
  /** Hides everything while the game is not connected. */
  hideWhenDisconnected: z.boolean(),
  /** Frames of the widgets: background and border (true when left out). */
  background: z.boolean().optional(),
  /** The overlay's own style (ticket 639); left out: the style of the whole app. */
  style: z
    .string()
    .regex(/^[a-z0-9-]{1,32}$/)
    .optional(),
  items: z.array(item).max(MAX_ITEMS),
})

export type OverlayLayout = z.infer<typeof overlaySchema>
export type OverlayItem = OverlayLayout['items'][number]

export type OverlayParse = { ok: true; overlay: OverlayLayout } | { ok: false; errors: string[] }

/** Validates a layout (parsed JSON or text): no markup in any text, then the strict schema. */
export function parseOverlay(input: unknown): OverlayParse {
  let data = input
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input)
    } catch {
      return { ok: false, errors: [t('screens.invalidJson')] }
    }
  }
  const version = (data as { schemaVersion?: unknown } | null)?.schemaVersion
  if (typeof version === 'number' && version > OVERLAY_SCHEMA_VERSION) {
    return { ok: false, errors: [t('overlay.newer', { version, current: OVERLAY_SCHEMA_VERSION })] }
  }
  const unsafe = markup(data)
  if (unsafe.length > 0) return { ok: false, errors: unsafe.slice(0, 20) }
  data = migrateOverlay(data)
  const result = overlaySchema.safeParse(data)
  if (result.success) return { ok: true, overlay: result.data }
  return {
    ok: false,
    errors: result.error.issues
      .slice(0, 20)
      .map((issue) => t('screens.issue', { path: issue.path.join('.') || t('overlay.root'), message: issue.message })),
  }
}

/** The JSON Schema of the overlay format, for `schemas/overlay.schema.json`. */
export function overlayJsonSchema(): object {
  return z.toJSONSchema(overlaySchema, { unrepresentable: 'any' })
}

const cell = { x: 0, y: 0, w: 1, h: 1 }
const PLAYING: ViewId[] = ['on_foot', 'pilot', 'crew', 'mining']

/**
 * The layout until the player makes one (Kilian's, ticket 632): the money curve in the bottom right
 * corner; shields and hull then hydrogen and quantum fuel at the top while flying or mining; the
 * session line at the top (with the play times); the incoming missile alert next to it; the boost
 * reserve while boosting and the quantum jump gauges during a jump, on the right; the surroundings
 * at the bottom. No frame behind the widgets but the missile alert. The hidden titles are in the
 * player's language. A fresh copy each time.
 */
export function defaultOverlay(): OverlayLayout {
  const item = (widget: object, box: Pick<OverlayItem, 'x' | 'y' | 'w' | 'h'>, opacity: number, show: ViewId[], extra: Partial<OverlayItem> = { background: false }): OverlayItem => ({
    widget: { ...cell, ...widget } as Widget,
    ...box,
    opacity,
    ...extra,
    show,
  })
  return {
    schemaVersion: OVERLAY_SCHEMA_VERSION,
    units: UNITS_REVISION,
    name: 'Overlay',
    hideWhenDisconnected: true,
    items: [
      item({ type: 'curve', field: 'uec' }, { x: 91.5, y: 95.5, w: 8, h: 4.5 }, 0.85, PLAYING),
      item({ type: 'bar', field: 'shields', more: [{ field: 'hull' }] }, { x: 17.5, y: 0, w: 13.5, h: 4.5 }, 0.85, ['pilot', 'mining']),
      item({ type: 'session', entries: ['shard', 'ping', 'fps', 'serverFps', 'vram', 'localTime', 'playSession', 'playTotal'] }, { x: 60.5, y: 0, w: 29, h: 4 }, 0.85, []),
      item({ type: 'bar', title: t('editor.title.gauge'), hideHeader: true, field: 'h2_fuel', more: [{ field: 'qt_fuel' }] }, { x: 17.5, y: 4, w: 13.5, h: 4.5 }, 0.85, ['pilot', 'mining']),
      item({ type: 'missile', title: t('gallery.missile.name'), hideHeader: true }, { x: 40.5, y: 0, w: 13, h: 8 }, 0.9, [], {}),
      item({ type: 'bar', title: t('widgets.fuel.boost'), hideHeader: true, field: 'boost_reserves', when: [{ field: 'boost_engaged', op: 'is', values: ['true'] }] }, { x: 91.5, y: 49, w: 8.5, h: 7.5 }, 0.9, []),
      item({ type: 'readout', title: t('gallery.surroundings.name'), hideHeader: true, field: 'ext_temp', more: [{ field: 'gravity' }] }, { x: 19, y: 93.5, w: 9, h: 6.5 }, 0.8, [], { background: false, scale: 0.75 }),
      item({ type: 'bar', title: t('editor.title.gauge'), hideHeader: true, field: 'qt_dist', more: [{ field: 'qt_eta' }], when: ['quantum'] }, { x: 82, y: 41, w: 18, h: 8 }, 0.9, ['pilot', 'crew', 'mining']),
    ],
  }
}

/** The text of a layout to export (pretty JSON). */
export function exportOverlay(overlay: OverlayLayout): string {
  return `${JSON.stringify(overlay, null, 2)}\n`
}

/** Whether the widget's frame shows its background and border: its own setting, else the layout's. */
export function hasBackground(layout: OverlayLayout, item: OverlayItem): boolean {
  return item.background ?? layout.background ?? true
}
