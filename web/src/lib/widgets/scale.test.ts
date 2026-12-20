import { describe, expect, it } from 'vitest'
import { compassTicks, headingLabel, tapeTicks, wrapHeading } from './scale'

describe('tapeTicks', () => {
  it('centers ticks on the value', () => {
    const ticks = tapeTicks(105, 20, 10, 5, 2)
    expect(ticks.map((t) => t.value)).toEqual([90, 100, 110, 120])
    expect(ticks.map((t) => t.offset)).toEqual([-30, -10, 10, 30])
    expect(ticks.filter((t) => t.major).map((t) => t.value)).toEqual([100])
    expect(tapeTicks(0, 10, 10, 5, 1).filter((t) => t.major).map((t) => t.value)).toEqual([0])
  })

  it('handles negative values and bad input', () => {
    expect(tapeTicks(-15, 10, 10, 2, 1).map((t) => t.value)).toEqual([-20, -10])
    expect(tapeTicks(Number.NaN, 10, 10, 2, 1)).toEqual([])
    expect(tapeTicks(0, 10, 0, 2, 1)).toEqual([])
  })
})

describe('compass', () => {
  it('wraps headings', () => {
    expect(wrapHeading(-10)).toBe(350)
    expect(wrapHeading(370)).toBe(10)
    expect(compassTicks(355, 15, 10, 9, 1).map((t) => t.value)).toEqual([340, 350, 0, 10])
  })

  it('labels cardinal points in French', () => {
    expect(headingLabel(0)).toBe('N')
    expect(headingLabel(270)).toBe('O')
    expect(headingLabel(360)).toBe('N')
    expect(headingLabel(30)).toBe('030')
  })
})
