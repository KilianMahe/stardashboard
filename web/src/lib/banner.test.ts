import { describe, expect, it } from 'vitest'
import { connection, context, overlay } from './banner'
import type { BridgeStatus, Fields } from './protocol'

const status = (over: Partial<BridgeStatus> = {}): BridgeStatus => ({
  game: 'connected',
  last_error: null,
  passphrase: { kind: 'demo' },
  lan: false,
  demo: true,
  ...over,
})

const enumValue = (name: string, ordinal = 1) => ({ value: { ordinal, name }, text: name })

const live = (fields: Fields = {}) => ({ link: 'online' as const, status: status(), fields })

describe('connection', () => {
  it('puts the link with the bridge first', () => {
    expect(connection({ link: 'offline', status: status(), fields: {} }).state).toBe('bridge_offline')
    expect(connection({ link: 'incompatible', status: null, fields: {} }).state).toBe('bridge_incompatible')
  })

  it('then the link with the game', () => {
    const at = (s: Partial<BridgeStatus>) => connection({ link: 'online', status: status(s), fields: {} }).state
    expect(at({ game: 'no_passphrase' })).toBe('no_passphrase')
    expect(at({ game: 'disconnected' })).toBe('game_offline')
    expect(at({ game: 'unauthenticated' })).toBe('unauthenticated')
    expect(at({ game: 'connected', stale: true })).toBe('stale')
    expect(at({ game: 'connected' })).toBe('live')
  })

  it('shows the bridge error as detail', () => {
    const c = connection({ link: 'online', status: status({ game: 'disconnected', last_error: 'refused' }), fields: {} })
    expect(c.detail).toBe('refused')
  })
})

describe('overlay', () => {
  it('is empty while the game is live', () => {
    expect(overlay(live())).toBeNull()
  })

  it('covers offline and stale data', () => {
    expect(overlay({ link: 'offline', status: null, fields: {} })?.state).toBe('offline')
    expect(overlay({ link: 'online', status: status({ stale: true }), fields: {} })?.state).toBe('stale')
  })

  it('shows loading, main menu, death and pause, in that order', () => {
    expect(overlay(live({ 'sd.game_state': enumValue('LOADING', 2) }))?.state).toBe('loading')
    expect(overlay(live({ 'sd.game_state': enumValue('FRONT_END', 1) }))?.state).toBe('front_end')
    const dead = { health: { value: { current: 0, max: 100 }, text: '0' }, 'sd.menu_open': { value: true, text: 'ON' } }
    expect(overlay(live(dead))?.state).toBe('dead')
    expect(overlay(live({ 'sd.menu_open': { value: true, text: 'ON' } }))?.state).toBe('paused')
    expect(overlay(live({ 'sd.game_state': enumValue('IN_GAME', 3) }))).toBeNull()
  })
})

describe('context', () => {
  it('names the place, the role on board and the location', () => {
    expect(context(live({ locomotion: enumValue('ON_FOOT', 1), crew_role: enumValue('PILOT', 1) }))).toEqual({
      place: 'À PIED',
      role: null,
      location: null,
    })
    expect(
      context(
        live({
          locomotion: enumValue('SEATED', 3),
          crew_role: enumValue('GUNNER', 2),
          location: { value: 'Lorville', text: 'Lorville' },
        }),
      ),
    ).toEqual({ place: 'À BORD', role: 'ARTILLEUR', location: 'Lorville' })
  })
})
