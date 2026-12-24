import { describe, expect, it } from 'vitest'
import { defaultOverlay, type OverlayItem } from './schema'
import { InGameGate, gamePhase, overlayContext, shows, visibleItems } from './rules'

const types = (items: OverlayItem[]) => items.map((i) => i.widget.type)

describe('overlay rules', () => {
  it('shows each widget in the contexts chosen, or always', () => {
    const pilot = overlayContext('pilot', 'connected')
    const onFoot = overlayContext('on_foot', 'connected')
    // The quantum gauges only during a jump; the missile alert only when a missile comes.
    expect(types(visibleItems(defaultOverlay(), pilot))).toEqual(['curve', 'bar', 'session', 'bar', 'bar', 'readout'])
    expect(types(visibleItems(defaultOverlay(), { ...pilot, quantum: true }))).toEqual(['curve', 'bar', 'session', 'bar', 'bar', 'readout', 'bar'])
    expect(types(visibleItems(defaultOverlay(), onFoot))).toEqual(['curve', 'session', 'bar', 'readout'])
    const always = { ...defaultOverlay().items[0], show: [] }
    expect(shows(always, onFoot)).toBe(true)
    expect(shows(always, overlayContext(undefined, 'connected'))).toBe(true)
    expect(shows(defaultOverlay().items[0], overlayContext('nope', 'connected'))).toBe(false)
  })

  it('hides everything while the game is away, if asked', () => {
    expect(visibleItems(defaultOverlay(), overlayContext('pilot', 'connecting'))).toEqual([])
    const kept = { ...defaultOverlay(), hideWhenDisconnected: false }
    expect(types(visibleItems(kept, overlayContext('pilot', 'disconnected')))).toEqual(['curve', 'bar', 'session', 'bar', 'bar', 'readout'])
  })
})

describe('main menu and loading screens', () => {
  const state = (name: string) => ({ ordinal: 0, name })

  it('reads the game state', () => {
    expect(gamePhase(state('FRONT_END'))).toBe('menu')
    expect(gamePhase(state('LOADING'))).toBe('loading')
    expect(gamePhase(state('IN_GAME'))).toBe('in_game')
    expect(gamePhase(undefined)).toBe('unknown')
  })

  it('hides the overlay at the menu, shows it once in the game, hides it back at the menu', () => {
    const gate = new InGameGate(1000)
    expect(gate.update('menu', 0)).toBe(false) // started at the menu: hidden at once
    expect(gate.update('loading', 5000)).toBe(false)
    expect(gate.update('in_game', 9000)).toBe(false) // not yet: it must last 1 s
    expect(gate.update('in_game', 9600)).toBe(false)
    expect(gate.update('in_game', 10_000)).toBe(true)
    expect(gate.update('menu', 20_000)).toBe(true)
    expect(gate.update('menu', 21_000)).toBe(false)
    expect(gate.update('in_game', 30_000)).toBe(false)
    expect(gate.update('in_game', 31_000)).toBe(true)
  })

  it('does not blink on a brief change or a loss of data', () => {
    const gate = new InGameGate(1000)
    expect(gate.update('in_game', 0)).toBe(true)
    expect(gate.update('loading', 100)).toBe(true)
    expect(gate.update('in_game', 600)).toBe(true) // back before 1 s: nothing changed
    expect(gate.update('loading', 700)).toBe(true)
    expect(gate.update('in_game', 1500)).toBe(true)
    expect(gate.update('unknown', 5000)).toBe(true) // no data: the last answer stays
    expect(new InGameGate().update('unknown', 0)).toBe(true)
  })

  it('draws nothing out of the game', () => {
    expect(visibleItems(defaultOverlay(), overlayContext('pilot', 'connected', { inGame: false }))).toEqual([])
    expect(visibleItems(defaultOverlay(), overlayContext('pilot', 'connected', { inGame: true })).length).toBeGreaterThan(0)
  })
})

describe('quantum condition in the overlay', () => {
  it('hides a quantum-only widget out of a jump', () => {
    const item = { ...defaultOverlay().items[0]!, show: [], widget: { ...defaultOverlay().items[0]!.widget, when: ['quantum' as const] } }
    expect(shows(item, overlayContext('pilot', 'connected', { quantum: false }))).toBe(false)
    expect(shows(item, overlayContext('pilot', 'connected', { quantum: true }))).toBe(true)
  })
})
