import { describe, expect, it } from 'vitest'
import { SlidingSeries } from './series'

describe('SlidingSeries', () => {
  it('keeps the samples of the window', () => {
    const s = new SlidingSeries(10)
    for (let t = 0; t <= 20; t += 2) s.push(t, t * 10)
    expect(s.times).toEqual([10, 12, 14, 16, 18, 20])
    expect(s.values[0]).toBe(100)
  })

  it('keeps gaps and reports the extent', () => {
    const s = new SlidingSeries(60)
    s.push(1, 5)
    s.push(2, null)
    s.push(3, -2)
    expect(s.extent()).toEqual([-2, 5])
    expect(new SlidingSeries(5).extent()).toBeNull()
  })

  it('starts over when time goes back', () => {
    const s = new SlidingSeries(60)
    s.push(10, 1)
    s.push(5, 2)
    expect(s.times).toEqual([5])
  })
})
