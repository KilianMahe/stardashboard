import { describe, expect, it } from 'vitest'
import { FIELDS } from './catalog'
import { EXAMPLE_OVERLAY, EXAMPLE_SCREEN, mcpActions, mcpData, mcpFiles, mcpGuide } from './mcpContext'
import { parseOverlay } from './overlay/schema'
import { parseScreen } from './screens/schema'

const DIR = '../../../bridge/crates/sd-bridge/src/mcp'

describe('what the assistant learns', () => {
  it('is up to date in the bridge (pnpm docs:data writes it again)', async () => {
    const files = mcpFiles()
    await expect(files.data).toMatchFileSnapshot(`${DIR}/data.json`)
    await expect(files.actions).toMatchFileSnapshot(`${DIR}/actions.json`)
    await expect(files.guide).toMatchFileSnapshot(`${DIR}/guide.json`)
    await expect(files.models).toMatchFileSnapshot(`${DIR}/models.json`)
  })

  it('names and describes every data item and its theme, the bridge fields included', () => {
    const data = mcpData()
    expect(data.map((d) => d.id)).toEqual(FIELDS.map((def) => def.id))
    for (const item of data) {
      expect(item.name, String(item.id)).toMatchObject({ fr: expect.any(String), en: expect.any(String) })
      expect(item.description, String(item.id)).toBeTruthy()
      expect(item.theme).toBeTruthy()
    }
    expect(data.find((d) => d.id === 'sd.play_total')).toMatchObject({ source: 'bridge', theme: 'session' })
    expect(data.find((d) => d.id === 'h2_fuel')).toMatchObject({ unit: '%', range: { min: 0, max: 100 }, condition: 'number', low: { warning: 50, danger: 20 } })
    expect(data.find((d) => d.id === 'gear')?.states).toContain('DEPLOYED')
    expect(data.find((d) => d.id === 'pwr_all')?.unsure).toBe(true)
    expect(mcpActions().find((a) => a.action === 'v_set_quantum_mode')?.description).toBeTruthy()
  })

  it('holds static descriptions only: no value, no current view', () => {
    const { examples, ...rules } = mcpGuide()
    expect(examples).toBeTruthy()
    const text = JSON.stringify([mcpData(), mcpActions(), rules])
    for (const word of ['"value":', '"current', '"now":', '"view":', '"met"', '"shown"']) expect(text, word).not.toContain(word)
  })

  it('gives examples valid like save_screen and save_overlay want them', () => {
    expect(parseScreen(EXAMPLE_SCREEN)).toMatchObject({ ok: true })
    expect(parseOverlay(EXAMPLE_OVERLAY)).toMatchObject({ ok: true })
    expect(mcpGuide().examples).toEqual({ screen: EXAMPLE_SCREEN, overlay: EXAMPLE_OVERLAY })
  })
})
