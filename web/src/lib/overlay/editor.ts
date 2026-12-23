// The overlay editor's model: the widgets it offers and the pure operations on a layout being
// edited (add, move, resize, remove, change). Boxes are in % of the game's screen, kept inside it,
// on a 0.5 % step; validation stays with `parseOverlay`.

import { t } from '../i18n/index.svelte'
import { PRESETS, type WidgetPreset } from '../editor/model'
import type { Widget, WidgetType } from '../screens/schema'
import type { ViewId } from '../views.svelte'
import { WITH_BUTTONS, type OverlayItem, type OverlayLayout } from './schema'

/** The widgets the overlay can hold: every widget without buttons. */
export const OVERLAY_PRESETS: readonly WidgetPreset[] = PRESETS.filter((preset) => !WITH_BUTTONS.has(preset.type))

export const MAX_ITEMS = 32
const MIN_SIZE = 2

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** A value on the 0.5 % step. */
export function snap(value: number): number {
  return Math.round(value * 2) / 2
}

/** `box` on the step and inside the screen: moved back in, or for a resize, cut to the screen. */
export function clampBox(box: Box, mode: 'move' | 'resize'): Box {
  const w = Math.min(Math.max(snap(box.w), MIN_SIZE), 100)
  const h = Math.min(Math.max(snap(box.h), MIN_SIZE), 100)
  if (mode === 'move') {
    return { w, h, x: Math.min(Math.max(snap(box.x), 0), 100 - w), y: Math.min(Math.max(snap(box.y), 0), 100 - h) }
  }
  const x = Math.min(Math.max(snap(box.x), 0), 100 - MIN_SIZE)
  const y = Math.min(Math.max(snap(box.y), 0), 100 - MIN_SIZE)
  return { x, y, w: Math.min(w, 100 - x), h: Math.min(h, 100 - y) }
}

function withItems(layout: OverlayLayout, items: OverlayItem[]): OverlayLayout {
  return { ...layout, items }
}

/**
 * Adds a widget of the palette, sized from its dashboard size (a 12 × 8 grid cell is about 6 % ×
 * 6 % of the screen), cascaded from the top left so that new widgets do not sit on each other.
 * `null` when the overlay is full or the widget has buttons.
 */
export function addItem(
  layout: OverlayLayout,
  type: WidgetType,
  show: ViewId[] = [],
  model?: { w: number; h: number; settings: Record<string, unknown> },
): { layout: OverlayLayout; index: number } | null {
  const preset = OVERLAY_PRESETS.find((p) => p.type === type)
  if (!preset || layout.items.length >= MAX_ITEMS) return null
  const w = Math.min(Math.max((model?.w ?? preset.w) * 6, 8), 40)
  const h = Math.min(Math.max((model?.h ?? preset.h) * 8, 6), 40)
  const step = (layout.items.length % 8) * 3
  const box = clampBox({ x: 4 + step, y: 8 + step, w, h }, 'move')
  const title = preset.title ? { title: t(preset.title) } : {}
  const settings = model ? structuredClone(model.settings) : { ...structuredClone(preset.settings), ...title }
  const widget = { ...settings, type, x: 0, y: 0, w: 1, h: 1 } as Widget
  const item: OverlayItem = { widget, ...box, opacity: 0.9, show }
  return { layout: withItems(layout, [...layout.items, item]), index: layout.items.length }
}

/** Moves or resizes item `index` to `box`, kept inside the screen. */
export function placeItem(layout: OverlayLayout, index: number, box: Box, mode: 'move' | 'resize'): OverlayLayout {
  const next = clampBox(box, mode)
  return withItems(
    layout,
    layout.items.map((item, i) => (i === index ? { ...item, ...next } : item)),
  )
}

export function removeItem(layout: OverlayLayout, index: number): OverlayLayout {
  return withItems(
    layout,
    layout.items.filter((_, i) => i !== index),
  )
}

/** Changes the overlay settings of item `index` (opacity, scale, contexts). */
export function updateItem(layout: OverlayLayout, index: number, changes: Partial<Omit<OverlayItem, 'widget'>>): OverlayLayout {
  return withItems(
    layout,
    layout.items.map((item, i) => {
      if (i !== index) return item
      const next = { ...item, ...changes }
      if (next.scale === undefined || next.scale === 1) delete next.scale
      if (next.background === undefined) delete next.background
      return next
    }),
  )
}

/** Changes the widget settings of item `index` (`undefined` or '' removes a setting). */
export function updateItemWidget(layout: OverlayLayout, index: number, changes: Record<string, unknown>): OverlayLayout {
  return withItems(
    layout,
    layout.items.map((item, i) => {
      if (i !== index) return item
      const widget: Record<string, unknown> = { ...item.widget, ...changes }
      for (const [key, value] of Object.entries(changes)) if (value === undefined || value === '') delete widget[key]
      return { ...item, widget: widget as Widget }
    }),
  )
}

/** Brings item `index` to the front (drawn last). */
/** A copy of item `index`, shifted a little beside it, in front. `null` when the overlay is full. */
export function duplicateItem(layout: OverlayLayout, index: number): { layout: OverlayLayout; index: number } | null {
  const item = layout.items[index]
  if (!item || layout.items.length >= MAX_ITEMS) return null
  // Beside the original: down and right, or up and left near the edge of the screen.
  const shift = (at: number, size: number) => (at + 3 + size <= 100 ? at + 3 : at - 3)
  const box = clampBox({ x: shift(item.x, item.w), y: shift(item.y, item.h), w: item.w, h: item.h }, 'move')
  const copy: OverlayItem = { ...structuredClone(item), ...box }
  return { layout: withItems(layout, [...layout.items, copy]), index: layout.items.length }
}

export function toFront(layout: OverlayLayout, index: number): { layout: OverlayLayout; index: number } {
  const item = layout.items[index]
  if (!item) return { layout, index }
  return { layout: withItems(layout, [...layout.items.filter((_, i) => i !== index), item]), index: layout.items.length - 1 }
}

/** The % a pointer moved, `dx` and `dy` in pixels over a stage of `width` × `height` pixels. */
export function percentDelta(dx: number, dy: number, width: number, height: number): { dx: number; dy: number } {
  return { dx: width > 0 ? (dx / width) * 100 : 0, dy: height > 0 ? (dy / height) * 100 : 0 }
}
