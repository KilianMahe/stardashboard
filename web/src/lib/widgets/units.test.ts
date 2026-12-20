import { expect, it } from 'vitest'
import { formatDistance, formatDuration } from './units'

const plain = (s: string) => s.replace(/\s/g, ' ')

it('formats durations', () => {
  expect(formatDuration(12)).toBe('12 s')
  expect(formatDuration(247)).toBe('4 min 07 s')
  expect(formatDuration(3900)).toBe('1 h 05 min')
  expect(formatDuration(null)).toBe('—')
  expect(formatDuration(-1)).toBe('—')
})

it('formats distances', () => {
  expect(plain(formatDistance(850))).toBe('850 m')
  expect(plain(formatDistance(12_400))).toBe('12,4 km')
  expect(plain(formatDistance(3_200_000))).toBe('3,2 Mm')
  expect(plain(formatDistance(18_250_000_000))).toBe('18,25 Gm')
})
