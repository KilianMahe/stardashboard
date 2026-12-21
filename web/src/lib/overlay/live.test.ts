import { describe, expect, it } from 'vitest'
import { LiveOverlay, overlayZoom } from './live.svelte'
import { defaultOverlay } from './schema'

describe('live overlay', () => {
  it('loads a new layout only when the revision changes, and keeps it while the bridge is away', async () => {
    const other = { ...defaultOverlay(), name: 'Autre' }
    const answers = [
      { layout: defaultOverlay(), revision: 0, saved: false, errors: [] },
      { layout: other, revision: 1, saved: true, errors: [] },
    ]
    let calls = 0
    let fail = false
    const live = new LiveOverlay(() => {
      calls++
      return fail ? Promise.reject(new Error('away')) : Promise.resolve(answers[Math.min(calls - 1, 1)])
    })
    await live.refresh()
    expect(live.layout.name).toBe('Overlay')
    await live.refresh()
    expect(live.layout).toBe(other)
    fail = true
    await live.refresh()
    expect(live.layout).toBe(other)
  })

  it('scales the page from 1920 px to the screen', () => {
    expect(overlayZoom(1920)).toBe(1)
    expect(overlayZoom(3072)).toBe(1.6)
    // The same proportions at any Windows scale: the page width is the screen's in CSS pixels.
    expect(overlayZoom(2560 / 1.25)).toBeCloseTo(1.0667, 3)
    expect(overlayZoom(3840 / 1.5)).toBeCloseTo(1.3333, 3)
    expect(overlayZoom(1920 / 1.5)).toBeCloseTo(0.6667, 3)
    expect(overlayZoom(0)).toBe(1)
    // 16:9: by the width, as before; ultrawide: by the height.
    expect(overlayZoom(1920, 1080)).toBe(1)
    expect(overlayZoom(2560, 1440)).toBeCloseTo(1.3333, 3)
    expect(overlayZoom(3440, 1440)).toBeCloseTo(1.3333, 3)
    expect(overlayZoom(1920, 1200)).toBe(1)
  })
})
