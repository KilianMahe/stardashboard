import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '../i18n/index.svelte'
import { fieldFormats, formatDistance, formatDuration, formatField, formatFits, type UnitMemory } from './units'

const plain = (s: string) => s.replace(/\s/g, ' ')
const shown = (r: { display: string; unit: string } | undefined) => (r ? plain(`${r.display} ${r.unit}`.trim()) : undefined)

afterEach(() => setLanguage('fr'))

it('formats durations', () => {
  expect(formatDuration(12)).toBe('12 s')
  expect(formatDuration(59.4)).toBe('59 s')
  expect(formatDuration(60)).toBe('1 min 00')
  expect(formatDuration(125)).toBe('2 min 05')
  expect(formatDuration(3599)).toBe('59 min 59')
  expect(formatDuration(3600)).toBe('1 h 00')
  expect(formatDuration(4320)).toBe('1 h 12')
  expect(formatDuration(null)).toBe('—')
  expect(formatDuration(-1)).toBe('—')
})

it('formats distances', () => {
  expect(plain(formatDistance(850))).toBe('850 m')
  expect(plain(formatDistance(999))).toBe('999 m')
  expect(plain(formatDistance(1_000))).toBe('1,0 km')
  expect(plain(formatDistance(12_400))).toBe('12,4 km')
  expect(plain(formatDistance(999_999))).toBe('1 000,0 km')
  expect(plain(formatDistance(1_000_000))).toBe('1,0 Mm')
  expect(plain(formatDistance(3_200_000))).toBe('3,2 Mm')
  expect(plain(formatDistance(1_000_000_000))).toBe('1,00 Gm')
  expect(plain(formatDistance(18_250_000_000))).toBe('18,25 Gm')
  expect(formatDistance(null)).toBe('—')
})

describe('formatField', () => {
  it('leaves the fields without other units to the caller', () => {
    expect(formatField('hull', 50)).toBeUndefined()
    expect(fieldFormats('hull')).toBeUndefined()
  })

  it('follows the value by default for the quantum distance and arrival only', () => {
    expect(shown(formatField('qt_dist', 3_456_789_012))).toBe('3,46 Gm')
    expect(shown(formatField('qt_eta', 95))).toBe('1 min 35')
    expect(shown(formatField('alt', 12_345))).toBe('12 345 m')
    expect(shown(formatField('radar_alt', 12.34, {}, undefined, 1))).toBe('12,3 m')
    expect(shown(formatField('speed', 720_000_000, {}, undefined, 1))).toBe('720 000 000,0 km/h')
  })

  it('moves the steps with `from`', () => {
    // Mm only from 5 Mm: 3 Mm stays in km.
    expect(shown(formatField('qt_dist', 3_000_000, { unit: 'auto', from: { Mm: 5 } }))).toBe('3 000,0 km')
    expect(shown(formatField('qt_dist', 5_000_000, { unit: 'auto', from: { Mm: 5 } }))).toBe('5,0 Mm')
    // Minutes from 2 min.
    expect(shown(formatField('qt_eta', 119, { unit: 'auto', from: { min: 2 } }))).toBe('119 s')
    expect(shown(formatField('qt_eta', 120, { unit: 'auto', from: { min: 2 } }))).toBe('2 min 00')
    // Altitude made automatic.
    expect(shown(formatField('alt', 12_345, { unit: 'auto' }))).toBe('12,3 km')
  })

  it('shows a fixed unit with its decimals', () => {
    expect(shown(formatField('qt_dist', 3_456_789_012, { unit: 'Mm' }))).toBe('3 456,8 Mm')
    expect(shown(formatField('qt_dist', 3_456_789_012, { unit: 'Gm', decimals: 0 }))).toBe('3 Gm')
    expect(shown(formatField('qt_eta', 95, { unit: 'min' }))).toBe('1,6 min')
    expect(shown(formatField('qt_eta', 95, { unit: 's', decimals: 1 }))).toBe('95,0 s')
    expect(shown(formatField('qt_eta', 7200, { unit: 'h' }))).toBe('2,0 h')
    expect(shown(formatField('speed', 36, { unit: 'm/s' }))).toBe('10,0 m/s')
    expect(shown(formatField('vsi', 10, { unit: 'km/h', decimals: 0 }))).toBe('36 km/h')
    // Decimals in automatic: the duration becomes a number in its unit.
    expect(shown(formatField('qt_eta', 95, { unit: 'auto', decimals: 2 }))).toBe('1,58 min')
  })

  it('does not blink around a step', () => {
    const memory: UnitMemory = {}
    expect(shown(formatField('qt_dist', 1_000_100, {}, memory))).toBe('1,0 Mm')
    // Just under the step: still in Mm, then km once clearly under.
    expect(shown(formatField('qt_dist', 999_900, {}, memory))).toBe('1,0 Mm')
    expect(shown(formatField('qt_dist', 985_000, {}, memory))).toBe('1,0 Mm')
    expect(shown(formatField('qt_dist', 979_000, {}, memory))).toBe('979,0 km')
    expect(shown(formatField('qt_dist', 999_900, {}, memory))).toBe('999,9 km')
    expect(shown(formatField('qt_dist', 1_000_000, {}, memory))).toBe('1,0 Mm')
  })

  it('uses the separators of the language', () => {
    setLanguage('en')
    expect(shown(formatField('qt_dist', 3_456_789_012, { unit: 'Mm' }))).toBe('3,456.8 Mm')
    setLanguage('de')
    expect(shown(formatField('qt_dist', 3_456_789_012, { unit: 'Mm' }))).toBe('3.456,8 Mm')
  })

  it('accepts only the units of the data', () => {
    expect(formatFits('qt_dist', { unit: 'Gm' })).toBe(true)
    expect(formatFits('qt_dist', { unit: 'min' })).toBe(false)
    expect(formatFits('speed', { unit: 'auto' })).toBe(false)
    expect(formatFits('qt_dist', { from: { m: 2 } })).toBe(false)
    expect(formatFits('qt_eta', { from: { min: 2 } })).toBe(true)
    expect(formatFits('hull', {})).toBe(false)
  })
})
