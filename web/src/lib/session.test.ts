import { describe, expect, it } from 'vitest'
import { debugMissing, sessionGroups, sessionStrip } from './session'

const fields = {
  'sd.shard': { value: 'EU 042', text: 'EU 042' },
  'sd.game_state': { value: { ordinal: 3, name: 'IN_GAME' }, text: 'IN GAME' },
  ping: { value: 300, text: '300 ms' },
  fps: { value: 62, text: '62' },
  'sd.universe_time': { value: 1797763000000, text: '14:32' },
}

describe('session', () => {
  it('strip shows shard, universe time, ping and frame rates, a high ping in red', () => {
    const strip = sessionStrip(fields)
    expect(strip.map((i) => i.id)).toEqual(['sd.shard', 'sd.universe_time', 'ping', 'fps', 'server_fps'])
    expect(strip[0].value).toBe('EU 042')
    expect(strip[1].value).toBe('14:32 UTC')
    expect(strip[2].severity).toBe('danger')
    expect(strip[4].value).toBe('—')
    expect(sessionStrip({}).find((i) => i.id === 'sd.universe_time')?.value).toBe('—')
  })

  it('groups every value, telemetry and bridge version included', () => {
    const groups = sessionGroups({ fields, telemetry: 'JEU CONNECTÉ', telemetrySeverity: 'normal', bridgeVersion: '0.5.0' })
    expect(groups.map((g) => g.title)).toEqual(['Session', 'Serveur', 'Réseau', 'Client', 'Télémétrie'])
    const all = groups.flatMap((g) => g.items)
    expect(all.find((i) => i.id === 'sd.game_state')?.value).toBe('En jeu')
    expect(all.find((i) => i.id === 'bridge')?.value).toBe('sd-bridge 0.5.0')
    expect(new Set(all.map((i) => i.id)).size).toBe(all.length)
  })

  it('tells when the game sends no debug information', () => {
    expect(debugMissing({})).toBe(true)
    expect(debugMissing(fields)).toBe(false)
  })
})
