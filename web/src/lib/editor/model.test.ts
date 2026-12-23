import { describe, expect, it } from 'vitest'
import { DEFAULT_SCREENS } from '../screens/defaults'
import { parseScreen, widgetKeys, type Screen } from '../screens/schema'
import {
  PRESETS,
  addWidget,
  blankScreen,
  cellDelta,
  clampBox,
  duplicate,
  fits,
  freeSpot,
  moveTo,
  place,
  removeWidget,
  resizeGrid,
  uniqueId,
  updateWidget,
} from './model'

const blank = (): Screen => blankScreen([])

describe('editor model', () => {
  it('offers every widget type of the format, each valid as added', () => {
    const types = new Set(PRESETS.map((p) => p.type))
    expect(types.size).toBe(PRESETS.length)
    for (const preset of PRESETS) {
      const result = addWidget(blank(), preset.type)
      expect(result, preset.type).not.toBeNull()
      const parsed = parseScreen(result!.screen)
      expect(parsed.ok ? [] : parsed.errors, preset.type).toEqual([])
    }
  })

  it('adds widgets in free places, then refuses when the grid is full', () => {
    let screen: Screen = { ...blank(), grid: { columns: 4, rows: 2 } }
    const first = addWidget(screen, 'readout')!
    expect(first.screen.widgets[0]).toMatchObject({ x: 0, y: 0, w: 2, h: 1 })
    screen = first.screen
    for (let i = 0; i < 3; i++) screen = addWidget(screen, 'readout')!.screen
    expect(screen.widgets.map((w) => [w.x, w.y])).toEqual([
      [0, 0],
      [2, 0],
      [0, 1],
      [2, 1],
    ])
    expect(addWidget(screen, 'readout')).toBeNull()
  })

  it('shrinks a widget too big for the grid', () => {
    const screen: Screen = { ...blank(), grid: { columns: 6, rows: 4 } }
    expect(addWidget(screen, 'ship')!.screen.widgets[0]).toMatchObject({ w: 6, h: 1 })
  })

  it('moves and resizes only into free cells inside the grid', () => {
    let screen = addWidget(blank(), 'readout')!.screen
    screen = addWidget(screen, 'readout')!.screen // at x 2
    expect(place(screen, 0, { x: 1, y: 0, w: 2, h: 1 })).toBe(screen) // over the second one
    expect(place(screen, 0, { x: 11, y: 0, w: 2, h: 1 })).toBe(screen) // out of the grid
    expect(place(screen, 0, { x: 0, y: 3, w: 4, h: 2 }).widgets[0]).toMatchObject({ x: 0, y: 3, w: 4, h: 2 })
    expect(fits(screen, { x: 0, y: 0, w: 2, h: 1 }, 0)).toBe(true)
    expect(fits(screen, { x: 0, y: 0, w: 0, h: 1 })).toBe(false)
  })

  it('finds the first free spot', () => {
    const screen = addWidget(blank(), 'ship')!.screen
    expect(freeSpot(screen, 3, 2)).toEqual({ x: 0, y: 1 })
  })

  it('updates and clears settings, and removes widgets', () => {
    let screen = addWidget(blank(), 'readout')!.screen
    screen = updateWidget(screen, 0, { field: 'speed', label: 'Vitesse', title: '' })
    expect(screen.widgets[0]).toMatchObject({ type: 'readout', field: 'speed', label: 'Vitesse' })
    expect('title' in screen.widgets[0]).toBe(false)
    expect(removeWidget(screen, 0).widgets).toEqual([])
  })

  it('resizes the grid only when every widget still fits', () => {
    const screen = place(addWidget(blank(), 'readout')!.screen, 0, { x: 8, y: 6, w: 2, h: 1 })
    expect(resizeGrid(screen, 9, 8)).toBe(screen)
    expect(resizeGrid(screen, 10, 7).grid).toEqual({ columns: 10, rows: 7 })
    expect(resizeGrid(screen, 25, 8)).toBe(screen)
  })

  it('makes identifiers from names, never twice', () => {
    expect(uniqueId('Écran Pilote !', [])).toBe('ecran-pilote')
    expect(uniqueId('Pilote', ['pilote', 'pilote-2'])).toBe('pilote-3')
    expect(uniqueId('***', [])).toBe('ecran')
  })

  it('duplicates a default screen under a new identifier, for the same view', () => {
    const pilot = DEFAULT_SCREENS.find((s) => s.id === 'pilot')!
    const copy = duplicate(pilot, DEFAULT_SCREENS.map((s) => s.id))
    expect(copy.id).not.toBe('pilot')
    expect(copy.view).toBe('pilot')
    expect(copy.widgets).toEqual(pilot.widgets)
    expect(copy.widgets).not.toBe(pilot.widgets)
    expect(parseScreen(copy).ok).toBe(true)
  })

  it('turns a pointer move into whole cells', () => {
    expect(cellDelta(130, -50, { width: 100, height: 80 })).toEqual({ dx: 1, dy: -1 })
    expect(cellDelta(20, 30, { width: 100, height: 80 })).toEqual({ dx: 0, dy: 0 })
  })

  it('lists the settings of a widget type', () => {
    expect(widgetKeys('readout')).toEqual(expect.arrayContaining(['x', 'field', 'low', 'high', 'title']))
    expect(widgetKeys('actions')).toContain('buttons')
    expect(widgetKeys('ship')).not.toContain('field')
  })
})

describe('moving onto other widgets', () => {
  const grid: Screen = {
    schemaVersion: 1,
    id: 'g',
    name: 'G',
    grid: { columns: 4, rows: 2 },
    widgets: [
      { type: 'ship', x: 0, y: 0, w: 2, h: 1 },
      { type: 'fuel', x: 2, y: 0, w: 2, h: 1 },
      { type: 'actions', x: 0, y: 1, w: 4, h: 1, buttons: [] },
    ] as Screen['widgets'],
  }

  it('swaps two widgets of the same size', () => {
    const next = moveTo(grid, 0, { x: 2, y: 0, w: 2, h: 1 })
    expect(next.widgets.map((w) => [w.type, w.x, w.y])).toEqual([
      ['ship', 2, 0],
      ['fuel', 0, 0],
      ['actions', 0, 1],
    ])
  })

  it('refuses a drop over two widgets or out of the grid', () => {
    expect(moveTo(grid, 2, { x: 0, y: 0, w: 4, h: 1 })).toBe(grid)
    expect(moveTo(grid, 0, { x: 3, y: 0, w: 2, h: 1 })).toBe(grid)
  })

  it('refuses a swap that does not fit', () => {
    // The 4-wide bar cannot go where the 2-wide widget was.
    expect(moveTo(grid, 0, { x: 0, y: 1, w: 2, h: 1 })).toBe(grid)
  })

  it('keeps a dragged box inside the grid', () => {
    expect(clampBox(grid, { x: -2, y: 5, w: 2, h: 1 }, 'move')).toEqual({ x: 0, y: 1, w: 2, h: 1 })
    expect(clampBox(grid, { x: 3, y: 0, w: 5, h: 0 }, 'resize')).toEqual({ x: 3, y: 0, w: 1, h: 1 })
  })
})

describe('duplicateWidget', () => {
  it('copies a widget with its settings in a free place', async () => {
    const { duplicateWidget } = await import('./model')
    const screen = { schemaVersion: 1, id: 's', name: 'S', grid: { columns: 4, rows: 2 }, widgets: [{ type: 'readout', x: 0, y: 0, w: 2, h: 1, field: 'speed', title: 'V', when: ['pilot'] }] } as never
    const result = duplicateWidget(screen, 0)!
    expect(result.index).toBe(1)
    expect(result.screen.widgets[1]).toMatchObject({ type: 'readout', x: 2, y: 0, w: 2, h: 1, field: 'speed', title: 'V', when: ['pilot'] })
  })
})
