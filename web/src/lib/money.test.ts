import { afterEach, describe, expect, it } from 'vitest'
import { locale } from './i18n/index.svelte'
import { formatAuec } from './money'
import { reading } from './widgets/reading'

// Group separators of each language: narrow or plain no-break space, dot, comma.
const NBSP = '\u00A0'
const NNBSP = '\u202F'

describe('amounts in aUEC', () => {
  const lang = locale.lang
  afterEach(() => (locale.lang = lang))

  it.each([
    ['fr', `1${NNBSP}234${NNBSP}567${NBSP}aUEC`, `1${NNBSP}234${NBSP}aUEC`],
    ['en', `1,234,567${NBSP}aUEC`, `1,234${NBSP}aUEC`],
    ['es', `1.234.567${NBSP}aUEC`, `1.234${NBSP}aUEC`],
    ['pt', `1${NBSP}234${NBSP}567${NBSP}aUEC`, `1${NBSP}234${NBSP}aUEC`],
    ['de', `1.234.567${NBSP}aUEC`, `1.234${NBSP}aUEC`],
    ['it', `1.234.567${NBSP}aUEC`, `1.234${NBSP}aUEC`],
  ] as const)('groups thousands in %s, also from 4 digits, with a non-breaking space before the unit', (l, big, four) => {
    locale.lang = l
    expect(formatAuec(1_234_567)).toBe(big)
    expect(formatAuec(1234)).toBe(four)
    expect(formatAuec(999)).toBe(`999${NBSP}aUEC`)
  })

  it('never breaks: no plain space in an amount', () => {
    for (const l of ['fr', 'en', 'es', 'pt', 'de', 'it'] as const) {
      locale.lang = l
      expect(formatAuec(123_456_789)).not.toMatch(/ /)
    }
  })

  it('shows the balance of the game so in every widget', () => {
    locale.lang = 'fr'
    const r = reading({ uec: { value: 123_456_789, text: '123456789' } }, 'uec')
    expect(r.display + r.unit).toBe(`123${NNBSP}456${NNBSP}789${NBSP}aUEC`)
  })
})
