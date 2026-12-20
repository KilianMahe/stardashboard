import { describe, expect, it } from 'vitest'
import { FIELDS } from './catalog'
import { debugRows, rawText } from './debug'

describe('debugRows', () => {
  it('lists every catalog field, received or not', () => {
    const rows = debugRows({ heart_rate: { value: 72, text: '72 bpm' } })
    expect(rows).toHaveLength(FIELDS.length)
    const heart = rows.find((row) => row.id === 'heart_rate')
    expect(heart).toMatchObject({ received: true, raw: '72', text: '72 bpm' })
    expect(rows.find((row) => row.id === 'alt')).toMatchObject({ received: false, raw: '—', unit: 'm' })
  })

  it('adds the bridge fields the catalog lacks', () => {
    const rows = debugRows({ 'sd.menu_open': { value: false, text: 'OFF' } })
    expect(rows.at(-1)).toMatchObject({ id: 'sd.menu_open', source: 'sd-bridge', raw: 'false' })
  })

  it('marks fields that drive a game action', () => {
    expect(debugRows({}).find((row) => row.id === 'gear')?.action).not.toBe('')
    expect(debugRows({}).find((row) => row.id === 'alt')?.action).toBe('')
  })

  it('filters by id, label or source', () => {
    const rows = debugRows({}, 'shield_')
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => `${row.id}${row.source}`.includes('shield'))).toBe(true)
  })

  it('writes raw values as JSON', () => {
    expect(rawText({ ordinal: 1, name: 'ON_FOOT' })).toBe('{"ordinal":1,"name":"ON_FOOT"}')
    expect(rawText(undefined)).toBe('—')
  })
})
