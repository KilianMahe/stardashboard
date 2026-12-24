import { describe, expect, it } from 'vitest'
import { addItem, clampBox, duplicateItem, MAX_ITEMS, OVERLAY_PRESETS, percentDelta, placeItem, removeItem, toFront, updateItem, updateItemWidget } from './editor'
import { defaultOverlay, parseOverlay, type OverlayLayout } from './schema'

const empty: OverlayLayout = { ...defaultOverlay(), items: [] }

describe('overlay editor', () => {
  it('offers no widget with buttons', () => {
    const types = OVERLAY_PRESETS.map((p) => p.type)
    expect(types).toContain('fuel')
    expect(types).not.toContain('actions')
    expect(types).not.toContain('switches')
  })

  it('adds valid widgets, cascaded, up to the limit', () => {
    let layout = empty
    for (const preset of OVERLAY_PRESETS) {
      const added = addItem(layout, preset.type, ['pilot'])
      expect(added).not.toBeNull()
      layout = added!.layout
    }
    expect(parseOverlay(layout).ok).toBe(true)
    expect(layout.items[1].x).toBeGreaterThan(layout.items[0].x)
    expect(addItem(empty, 'actions')).toBeNull()
    while (layout.items.length < MAX_ITEMS) layout = addItem(layout, 'readout')!.layout
    expect(addItem(layout, 'readout')).toBeNull()
  })

  it('keeps boxes on the screen, on a 0.5 % step', () => {
    expect(clampBox({ x: 95, y: -3, w: 10.26, h: 10 }, 'move')).toEqual({ x: 89.5, y: 0, w: 10.5, h: 10 })
    expect(clampBox({ x: 80, y: 90, w: 40, h: 1 }, 'resize')).toEqual({ x: 80, y: 90, w: 20, h: 2 })
    const moved = placeItem(defaultOverlay(), 0, { x: 120, y: 50, w: 18, h: 18 }, 'move')
    expect(moved.items[0]).toMatchObject({ x: 82, y: 50 })
    expect(percentDelta(192, 54, 1920, 1080)).toEqual({ dx: 10, dy: 5 })
  })

  it('changes, removes and brings forward items', () => {
    let layout = updateItem(defaultOverlay(), 0, { opacity: 0.5, scale: 1.5, show: [] })
    expect(layout.items[0]).toMatchObject({ opacity: 0.5, scale: 1.5, show: [] })
    layout = updateItem(layout, 0, { scale: 1 })
    expect('scale' in layout.items[0]).toBe(false)
    layout = updateItemWidget(layout, 0, { title: '' })
    expect(layout.items[0].widget.title).toBeUndefined()
    const front = toFront(layout, 0)
    expect(front.index).toBe(7)
    expect(front.layout.items[7].widget.type).toBe('curve')
    expect(removeItem(layout, 0).items.map((i) => i.widget.type)).toEqual(['bar', 'session', 'bar', 'missile', 'bar', 'readout', 'bar'])
    const copy = duplicateItem(layout, 0)!
    expect(copy.index).toBe(8)
    expect(copy.layout.items[8]).toMatchObject({ widget: layout.items[0].widget, opacity: 0.5 })
    expect(copy.layout.items[5].y).not.toBe(layout.items[0].y)
  })
})
