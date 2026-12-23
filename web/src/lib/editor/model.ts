// The screen editor's model: the widgets it offers, and the pure operations on a screen being
// edited (add, move, resize, remove, duplicate). Every operation returns a new screen and keeps it
// inside its grid; validation stays with `parseScreen`.

import { t, type Key } from '../i18n/index.svelte'
import type { IconName } from '../ui/icons'
import { SCHEMA_VERSION, type Screen, type Widget, type WidgetType } from '../screens/schema'

export type PresetGroup = 'editor.group.data' | 'editor.group.player' | 'editor.group.ship' | 'editor.group.controls'

/**
 * A widget of the palette: its name (a text key), its icon, its default size and its default
 * settings. `title`: the key of the panel title a new widget gets, in the language of the moment.
 */
export interface WidgetPreset {
  type: WidgetType
  label: Key
  icon: IconName
  group: PresetGroup
  w: number
  h: number
  /** Settings of a new widget besides its place and its title (a field, buttons…). */
  settings: Record<string, unknown>
  title?: Key
}

export const PRESETS: readonly WidgetPreset[] = [
  { type: 'readout', label: 'editor.widget.readout', icon: 'gauge', group: 'editor.group.data', w: 2, h: 1, settings: { field: 'health' }, title: 'editor.title.value' },
  { type: 'bar', label: 'editor.widget.bar', icon: 'battery', group: 'editor.group.data', w: 3, h: 1, settings: { field: 'oxygen' }, title: 'editor.title.gauge' },
  { type: 'ring', label: 'editor.widget.ring', icon: 'target', group: 'editor.group.data', w: 2, h: 2, settings: { field: 'health' }, title: 'editor.title.gauge' },
  { type: 'curve', label: 'editor.widget.curve', icon: 'activity', group: 'editor.group.data', w: 4, h: 2, settings: { field: 'speed' }, title: 'editor.title.curve' },
  { type: 'tape', label: 'editor.widget.tape', icon: 'arrow-up-down', group: 'editor.group.data', w: 2, h: 3, settings: { field: 'alt' }, title: 'editor.title.tape' },
  { type: 'session', label: 'editor.widget.session', icon: 'server', group: 'editor.group.data', w: 4, h: 1, settings: {} },
  { type: 'lamps', label: 'editor.widget.lamps', icon: 'lightbulb', group: 'editor.group.data', w: 3, h: 2, settings: { preset: 'annunciators' }, title: 'editor.title.alarms' },
  { type: 'vitals', label: 'editor.widget.vitals', icon: 'heart-pulse', group: 'editor.group.player', w: 4, h: 1, settings: { items: [{ field: 'health' }, { field: 'oxygen' }] } },
  { type: 'biometrics', label: 'editor.widget.biometrics', icon: 'user', group: 'editor.group.player', w: 3, h: 3, settings: {}, title: 'editor.title.biometrics' },
  { type: 'conditions', label: 'editor.widget.conditions', icon: 'sparkles', group: 'editor.group.player', w: 3, h: 2, settings: {}, title: 'editor.title.conditions' },
  { type: 'helmet', label: 'editor.widget.helmet', icon: 'shield-half', group: 'editor.group.player', w: 3, h: 2, settings: {}, title: 'editor.title.helmet' },
  { type: 'pilot', label: 'editor.widget.pilot', icon: 'user', group: 'editor.group.player', w: 3, h: 2, settings: {}, title: 'editor.title.pilot' },
  { type: 'location', label: 'editor.widget.location', icon: 'map-pin', group: 'editor.group.player', w: 3, h: 2, settings: {}, title: 'editor.title.location' },
  { type: 'contract', label: 'editor.widget.contract', icon: 'scroll-text', group: 'editor.group.player', w: 3, h: 2, settings: {}, title: 'editor.title.contract' },
  { type: 'journal', label: 'editor.widget.journal', icon: 'list', group: 'editor.group.player', w: 3, h: 3, settings: {}, title: 'editor.title.journal' },
  { type: 'ship', label: 'editor.widget.ship', icon: 'rocket', group: 'editor.group.ship', w: 12, h: 1, settings: {} },
  { type: 'airdata', label: 'editor.widget.airdata', icon: 'gauge', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.airdata' },
  { type: 'attitude', label: 'editor.widget.attitude', icon: 'compass', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.attitude' },
  { type: 'compass', label: 'editor.widget.compass', icon: 'compass', group: 'editor.group.ship', w: 3, h: 1, settings: {}, title: 'editor.title.heading' },
  { type: 'vario', label: 'editor.widget.vario', icon: 'move-vertical', group: 'editor.group.ship', w: 1, h: 2, settings: {} },
  { type: 'gmeter', label: 'editor.widget.gmeter', icon: 'weight', group: 'editor.group.ship', w: 2, h: 1, settings: {}, title: 'editor.title.gforce' },
  { type: 'defense', label: 'editor.widget.defense', icon: 'shield', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.defense' },
  { type: 'shields', label: 'editor.widget.shields', icon: 'shield-half', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.shields' },
  { type: 'weapons', label: 'editor.widget.weapons', icon: 'swords', group: 'editor.group.ship', w: 3, h: 3, settings: {}, title: 'editor.title.weapons' },
  { type: 'fuel', label: 'editor.widget.fuel', icon: 'fuel', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.fuel' },
  { type: 'missile', label: 'editor.widget.missile', icon: 'siren', group: 'editor.group.ship', w: 3, h: 1, settings: {} },
  { type: 'quantum', label: 'editor.widget.quantum', icon: 'orbit', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.quantum' },
  { type: 'power', label: 'editor.widget.power', icon: 'zap', group: 'editor.group.ship', w: 3, h: 2, settings: {}, title: 'editor.title.power' },
  { type: 'powercontrols', label: 'editor.widget.powercontrols', icon: 'power', group: 'editor.group.controls', w: 6, h: 2, settings: {}, title: 'editor.title.power' },
  { type: 'flight', label: 'editor.widget.flight', icon: 'navigation', group: 'editor.group.controls', w: 3, h: 2, settings: {}, title: 'editor.title.flight' },
  { type: 'switches', label: 'editor.widget.switches', icon: 'power', group: 'editor.group.controls', w: 3, h: 1, settings: { fields: ['gear', 'vtol', 'lights'] } },
  { type: 'actions', label: 'editor.widget.actions', icon: 'crosshair', group: 'editor.group.controls', w: 4, h: 1, settings: { buttons: [{ action: 'v_atc_request', label: 'ATC' }] } },
]

export const PRESET_GROUPS: readonly PresetGroup[] = ['editor.group.data', 'editor.group.player', 'editor.group.ship', 'editor.group.controls']

export function presetOf(type: WidgetType): WidgetPreset | undefined {
  return PRESETS.find((preset) => preset.type === type)
}

/** The name of a widget type in the current language (the type itself when unknown). */
export function presetLabel(type: string): string {
  const preset = presetOf(type as WidgetType)
  return preset ? t(preset.label) : type
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

/** Whether `box` fits in the grid without covering another widget (`skip`: the widget moved). */
export function fits(screen: Screen, box: Box, skip = -1): boolean {
  if (box.x < 0 || box.y < 0 || box.w < 1 || box.h < 1) return false
  if (box.x + box.w > screen.grid.columns || box.y + box.h > screen.grid.rows) return false
  return screen.widgets.every((widget, i) => i === skip || !overlaps(widget, box))
}

/** The first free place for a `w` × `h` widget, top to bottom and left to right, or `null`. */
export function freeSpot(screen: Screen, w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y + h <= screen.grid.rows; y++) {
    for (let x = 0; x + w <= screen.grid.columns; x++) {
      if (fits(screen, { x, y, w, h })) return { x, y }
    }
  }
  return null
}

function withWidgets(screen: Screen, widgets: Widget[]): Screen {
  return { ...screen, widgets }
}

/**
 * Adds a widget from the palette in the first free place, shrunk to the grid if needed. `null`
 * when no place is left.
 */
export function addWidget(screen: Screen, type: WidgetType, model?: { w: number; h: number; settings: Record<string, unknown> }): { screen: Screen; index: number } | null {
  const preset = presetOf(type)
  if (!preset) return null
  const w = Math.min(model?.w ?? preset.w, screen.grid.columns)
  const h = Math.min(model?.h ?? preset.h, screen.grid.rows)
  for (const [cw, ch] of [
    [w, h],
    [Math.min(w, 2), Math.min(h, 1)],
    [1, 1],
  ]) {
    const spot = freeSpot(screen, cw, ch)
    if (spot) {
      const title = preset.title ? { title: t(preset.title) } : {}
      const settings = model ? structuredClone(model.settings) : { ...structuredClone(preset.settings), ...title }
      const widget = { ...settings, type, ...spot, w: cw, h: ch } as Widget
      return { screen: withWidgets(screen, [...screen.widgets, widget]), index: screen.widgets.length }
    }
  }
  return null
}

/** A copy of widget `index` in the first free place, the same size when it fits. */
export function duplicateWidget(screen: Screen, index: number): { screen: Screen; index: number } | null {
  const widget = screen.widgets[index]
  if (!widget) return null
  const { x: _x, y: _y, ...settings } = structuredClone(widget) as Widget & Record<string, unknown>
  return addWidget(screen, widget.type, { w: widget.w, h: widget.h, settings })
}

/** Moves and resizes widget `index` to `box` when it fits; otherwise returns the screen as is. */
export function place(screen: Screen, index: number, box: Box): Screen {
  if (!fits(screen, box, index)) return screen
  return withWidgets(
    screen,
    screen.widgets.map((widget, i) => (i === index ? { ...widget, x: box.x, y: box.y, w: box.w, h: box.h } : widget)),
  )
}

/**
 * Moves a widget to `box`. When that covers exactly one other widget, the two swap places if they
 * both fit (the other one goes where the moved one was). Returns the same screen when neither works.
 */
export function moveTo(screen: Screen, index: number, box: Box): Screen {
  const placed = place(screen, index, box)
  if (placed !== screen) return placed
  const inGrid = box.x >= 0 && box.y >= 0 && box.x + box.w <= screen.grid.columns && box.y + box.h <= screen.grid.rows
  const covered = screen.widgets.flatMap((widget, i) => (i !== index && overlaps(widget, box) ? [i] : []))
  if (!inGrid || covered.length !== 1) return screen
  const other = covered[0]
  const from = screen.widgets[index]
  const target = screen.widgets[other]
  const otherBox = { x: from.x, y: from.y, w: target.w, h: target.h }
  const next = withWidgets(
    screen,
    screen.widgets.map((widget, i) =>
      i === index ? { ...widget, ...box } : i === other ? { ...widget, x: otherBox.x, y: otherBox.y } : widget,
    ),
  )
  const clear = (b: Box, a: number, c: number) =>
    b.x >= 0 && b.y >= 0 && b.x + b.w <= screen.grid.columns && b.y + b.h <= screen.grid.rows &&
    next.widgets.every((widget, i) => i === a || i === c || !overlaps(widget, b))
  return clear(box, index, other) && clear(otherBox, index, other) && !overlaps(box, otherBox) ? next : screen
}

/** `box` kept inside the grid: moved back in, or for a resize, cut to the grid. */
export function clampBox(screen: Screen, box: Box, mode: 'move' | 'resize'): Box {
  const { columns, rows } = screen.grid
  if (mode === 'move') {
    return { ...box, x: Math.min(Math.max(box.x, 0), columns - box.w), y: Math.min(Math.max(box.y, 0), rows - box.h) }
  }
  return { ...box, w: Math.min(Math.max(box.w, 1), columns - box.x), h: Math.min(Math.max(box.h, 1), rows - box.y) }
}

export function removeWidget(screen: Screen, index: number): Screen {
  return withWidgets(
    screen,
    screen.widgets.filter((_, i) => i !== index),
  )
}

/** Changes settings of widget `index` (`undefined` removes a setting). */
export function updateWidget(screen: Screen, index: number, changes: Record<string, unknown>): Screen {
  return withWidgets(
    screen,
    screen.widgets.map((widget, i) => {
      if (i !== index) return widget
      const next: Record<string, unknown> = { ...widget, ...changes }
      for (const [key, value] of Object.entries(changes)) if (value === undefined || value === '') delete next[key]
      return next as Widget
    }),
  )
}

/** Changes the grid size, when every widget still fits. */
export function resizeGrid(screen: Screen, columns: number, rows: number): Screen {
  if (columns < 1 || rows < 1 || columns > 24 || rows > 24) return screen
  if (screen.widgets.some((w) => w.x + w.w > columns || w.y + w.h > rows)) return screen
  return { ...screen, grid: { columns, rows } }
}

/** An identifier from a name, not taken by `taken`: `pilote-perso`, `pilote-perso-2`… */
export function uniqueId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'ecran'
  if (!used.has(base)) return base
  for (let n = 2; ; n++) {
    const id = `${base}-${n}`
    if (!used.has(id)) return id
  }
}

/** A copy of `screen` under a new identifier and name, for the same view. */
export function duplicate(screen: Screen, taken: Iterable<string>): Screen {
  const name = t('editor.copyName', { name: screen.name }).slice(0, 40)
  return { ...(JSON.parse(JSON.stringify(screen)) as Screen), id: uniqueId(name, taken), name }
}

/** An empty screen. */
export function blankScreen(taken: Iterable<string>): Screen {
  const name = t('editor.newScreen')
  return { schemaVersion: SCHEMA_VERSION, id: uniqueId(name, taken), name, grid: { columns: 12, rows: 8 }, widgets: [] }
}

/** The grid cell distance a pointer moved: `dx`, `dy` in pixels over a grid of `cell` pixels. */
export function cellDelta(dx: number, dy: number, cell: { width: number; height: number }): { dx: number; dy: number } {
  return { dx: Math.round(dx / cell.width) || 0, dy: Math.round(dy / cell.height) || 0 }
}
