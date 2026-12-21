// The screen editor's model: the widgets it offers, and the pure operations on a screen being
// edited (add, move, resize, remove, duplicate). Every operation returns a new screen and keeps it
// inside its grid; validation stays with `parseScreen`.

import type { IconName } from '../ui/icons'
import { SCHEMA_VERSION, type Screen, type Widget, type WidgetType } from '../screens/schema'

/** A widget of the palette: its name, its icon, its default size and its default settings. */
export interface WidgetPreset {
  type: WidgetType
  label: string
  icon: IconName
  group: 'Données' | 'Joueur' | 'Vaisseau' | 'Commandes'
  w: number
  h: number
  /** Settings of a new widget besides its place (a field, buttons…). */
  settings: Record<string, unknown>
}

export const PRESETS: readonly WidgetPreset[] = [
  { type: 'readout', label: 'Valeur', icon: 'gauge', group: 'Données', w: 2, h: 1, settings: { field: 'health', title: 'Valeur' } },
  { type: 'bar', label: 'Jauge barre', icon: 'battery', group: 'Données', w: 3, h: 1, settings: { field: 'oxygen', title: 'Jauge' } },
  { type: 'ring', label: 'Jauge circulaire', icon: 'target', group: 'Données', w: 2, h: 2, settings: { field: 'health', title: 'Jauge' } },
  { type: 'curve', label: 'Courbe', icon: 'activity', group: 'Données', w: 4, h: 2, settings: { field: 'speed', title: 'Courbe' } },
  { type: 'tape', label: 'Ruban', icon: 'arrow-up-down', group: 'Données', w: 2, h: 3, settings: { field: 'alt', title: 'Ruban' } },
  { type: 'lamps', label: 'Voyants', icon: 'lightbulb', group: 'Données', w: 3, h: 2, settings: { preset: 'annunciators', title: 'Alarmes' } },
  { type: 'vitals', label: 'Vitaux', icon: 'heart-pulse', group: 'Joueur', w: 4, h: 1, settings: { items: [{ field: 'health' }, { field: 'oxygen' }] } },
  { type: 'biometrics', label: 'Biométrie', icon: 'user', group: 'Joueur', w: 3, h: 3, settings: { title: 'Biométrie' } },
  { type: 'conditions', label: 'Conditions et effets', icon: 'sparkles', group: 'Joueur', w: 3, h: 2, settings: { title: 'Conditions et effets' } },
  { type: 'helmet', label: 'Casque', icon: 'shield-half', group: 'Joueur', w: 3, h: 2, settings: { title: 'Casque' } },
  { type: 'pilot', label: 'Bloc pilote', icon: 'user', group: 'Joueur', w: 3, h: 2, settings: { title: 'Pilote' } },
  { type: 'location', label: 'Lieu', icon: 'map-pin', group: 'Joueur', w: 3, h: 2, settings: { title: 'Lieu' } },
  { type: 'contract', label: 'Contrat', icon: 'scroll-text', group: 'Joueur', w: 3, h: 2, settings: { title: 'Contrat' } },
  { type: 'journal', label: 'Journal', icon: 'list', group: 'Joueur', w: 3, h: 3, settings: { title: 'Journal' } },
  { type: 'ship', label: 'En-tête vaisseau', icon: 'rocket', group: 'Vaisseau', w: 12, h: 1, settings: {} },
  { type: 'airdata', label: 'Vitesse et altitude', icon: 'gauge', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Vitesse et altitude' } },
  { type: 'attitude', label: 'Cap et facteur G', icon: 'compass', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Cap et facteur G' } },
  { type: 'compass', label: 'Compas', icon: 'compass', group: 'Vaisseau', w: 3, h: 1, settings: { title: 'Cap' } },
  { type: 'vario', label: 'Vario', icon: 'move-vertical', group: 'Vaisseau', w: 1, h: 2, settings: {} },
  { type: 'gmeter', label: 'G-mètre', icon: 'weight', group: 'Vaisseau', w: 2, h: 1, settings: { title: 'Facteur G' } },
  { type: 'defense', label: 'Défense', icon: 'shield', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Défense' } },
  { type: 'shields', label: 'Boucliers', icon: 'shield-half', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Boucliers' } },
  { type: 'weapons', label: 'Armement', icon: 'swords', group: 'Vaisseau', w: 3, h: 3, settings: { title: 'Armement' } },
  { type: 'fuel', label: 'Carburant', icon: 'fuel', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Carburant' } },
  { type: 'quantum', label: 'Saut quantique', icon: 'orbit', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Saut quantique' } },
  { type: 'power', label: 'Puissance par groupe', icon: 'zap', group: 'Vaisseau', w: 3, h: 2, settings: { title: 'Puissance' } },
  { type: 'powercontrols', label: 'Commande puissance', icon: 'power', group: 'Commandes', w: 6, h: 2, settings: { title: 'Puissance' } },
  { type: 'flight', label: 'Mode de vol', icon: 'navigation', group: 'Commandes', w: 3, h: 2, settings: { title: 'Mode de vol' } },
  { type: 'switches', label: 'Interrupteurs', icon: 'power', group: 'Commandes', w: 3, h: 1, settings: { fields: ['gear', 'vtol', 'lights'] } },
  { type: 'actions', label: 'Boutons d\u2019action', icon: 'crosshair', group: 'Commandes', w: 4, h: 1, settings: { buttons: [{ action: 'v_atc_request', label: 'ATC' }] } },
]

export const PRESET_GROUPS = ['Données', 'Joueur', 'Vaisseau', 'Commandes'] as const

export function presetOf(type: WidgetType): WidgetPreset | undefined {
  return PRESETS.find((preset) => preset.type === type)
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
export function addWidget(screen: Screen, type: WidgetType): { screen: Screen; index: number } | null {
  const preset = presetOf(type)
  if (!preset) return null
  const w = Math.min(preset.w, screen.grid.columns)
  const h = Math.min(preset.h, screen.grid.rows)
  for (const [cw, ch] of [
    [w, h],
    [Math.min(w, 2), Math.min(h, 1)],
    [1, 1],
  ]) {
    const spot = freeSpot(screen, cw, ch)
    if (spot) {
      const widget = { type, ...spot, w: cw, h: ch, ...structuredClone(preset.settings) } as Widget
      return { screen: withWidgets(screen, [...screen.widgets, widget]), index: screen.widgets.length }
    }
  }
  return null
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
  const name = `${screen.name} (perso)`.slice(0, 40)
  return { ...(JSON.parse(JSON.stringify(screen)) as Screen), id: uniqueId(name, taken), name }
}

/** An empty screen. */
export function blankScreen(taken: Iterable<string>): Screen {
  return { schemaVersion: SCHEMA_VERSION, id: uniqueId('Nouvel écran', taken), name: 'Nouvel écran', grid: { columns: 12, rows: 8 }, widgets: [] }
}

/** The grid cell distance a pointer moved: `dx`, `dy` in pixels over a grid of `cell` pixels. */
export function cellDelta(dx: number, dy: number, cell: { width: number; height: number }): { dx: number; dy: number } {
  return { dx: Math.round(dx / cell.width) || 0, dy: Math.round(dy / cell.height) || 0 }
}
