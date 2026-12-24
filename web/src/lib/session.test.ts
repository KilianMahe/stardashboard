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

describe('session widget', () => {
  it('shows the chosen entries with the colors of the top bar', async () => {
    const { DEFAULT_SESSION_ENTRIES, sessionEntry } = await import('./session')
    expect(DEFAULT_SESSION_ENTRIES).toEqual(['shard', 'localTime', 'ping', 'fps', 'serverFps'])
    expect(sessionEntry(fields, 'ping').severity).toBe('danger')
    expect(sessionEntry({ fps: { value: 20, text: '20' } }, 'fps').severity).toBe('warning')
    expect(sessionEntry({ 'sd.local_time': { value: 545, text: '09:05' } }, 'localTime').value).toBe('09:05')
    expect(sessionEntry({}, 'serverFps').value).toBe('—')
  })
})

describe('video memory', () => {
  const vram = (current: number, max: number) => ({
    'sd.vram': { value: { current, max }, text: '' },
    'sd.vram_percent': { value: (current / max) * 100, text: '' },
  })

  it('shows the game memory out of its budget, in the format of the language', async () => {
    const { locale } = await import('./i18n/index.svelte')
    const { sessionEntry } = await import('./session')
    const lang = locale.lang
    try {
      locale.lang = 'fr'
      expect(sessionEntry(vram(8.2, 12), 'vram').value).toBe('8,2 / 12 Go')
      locale.lang = 'en'
      expect(sessionEntry(vram(8.2, 11.5), 'vram').value).toBe('8.2 / 11.5 GB')
    } finally {
      locale.lang = lang
    }
  })

  it('turns orange then red near a full budget, and shows a dash without data', async () => {
    const { sessionEntry } = await import('./session')
    expect(sessionEntry(vram(8, 12), 'vram').severity).toBe('normal')
    expect(sessionEntry(vram(10.5, 12), 'vram').severity).toBe('warning')
    expect(sessionEntry(vram(11.6, 12), 'vram').severity).toBe('danger')
    expect(sessionEntry({}, 'vram').value).toBe('—')
  })

  it('is offered, not ticked in the widgets made before, and says whose memory it is', async () => {
    const { DEFAULT_SESSION_ENTRIES, SESSION_ENTRIES, sessionEntry } = await import('./session')
    expect(SESSION_ENTRIES).toContain('vram')
    expect(DEFAULT_SESSION_ENTRIES).not.toContain('vram')
    expect(sessionEntry({}, 'vram').label).toMatch(/jeu seul|game alone/)
  })

  it('can be shown in a value or a gauge', async () => {
    const { reading } = await import('./widgets/reading')
    const r = reading(vram(6, 12), 'sd.vram')
    expect(r.ratio).toBe(0.5)
    expect(reading(vram(11.6, 12), 'sd.vram_percent').severity).toBe('danger')
  })
})

describe('what the player chose', () => {
  const base = { fields: {}, telemetry: 'JEU CONNECTÉ', telemetrySeverity: 'normal' as const, bridgeVersion: '1.3.0' }

  it('shows the strip values in the chosen order, or none', () => {
    expect(sessionStrip({}, ['fps', 'shard']).map((i) => i.id)).toEqual(['fps', 'sd.shard'])
    expect(sessionStrip({}, [])).toEqual([])
    expect(sessionStrip({}).map((i) => i.id)).toEqual(['sd.shard', 'sd.universe_time', 'ping', 'fps', 'server_fps'])
  })

  it('puts the chosen values first in the panel and hides blocks, never the connection', () => {
    const all = sessionGroups(base).map((g) => g.id)
    expect(all).toEqual(['session', 'server', 'network', 'client', 'telemetry'])
    const chosen = sessionGroups({ ...base, display: { panel: ['vram', 'ping'], hide: ['session', 'server', 'network', 'client'] } })
    expect(chosen.map((g) => g.id)).toEqual(['mine', 'telemetry'])
    expect(chosen[0]!.items.map((i) => i.id)).toEqual(['sd.vram', 'ping'])
  })
})
