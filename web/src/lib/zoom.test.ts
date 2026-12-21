import { describe, expect, it } from 'vitest'
import { dashboardHeight, fitZoom, MIN_ZOOM } from './zoom'

describe('fitZoom', () => {
  it('keeps large windows at 100 %', () => {
    expect(fitZoom(1920, 1080, 8)).toBe(1)
    expect(fitZoom(2560, 1440, 8)).toBe(1)
  })

  it('scales a tablet down so that the dashboard fits its height', () => {
    const zoom = fitZoom(1280, 800, 8)
    expect(zoom).toBeLessThan(1)
    expect(800 / zoom).toBeGreaterThanOrEqual(dashboardHeight(8) - 1)
  })

  it('scales narrow windows to a 1280 px layout, whatever the page', () => {
    expect(fitZoom(960, 2000, null)).toBe(0.75)
    expect(fitZoom(960, 600, null)).toBe(0.75)
  })

  it('never goes below the least zoom', () => {
    expect(fitZoom(300, 200, 8)).toBe(MIN_ZOOM)
  })
})
