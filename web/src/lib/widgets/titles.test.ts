import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage, t } from '../i18n/index.svelte'
import { DEFAULT_TITLES, localized, panelTitle } from './titles'

const SCREENS = new URL('../../../../screens/', import.meta.url)

/** Every panel title of the default screens. */
function defaultTitles(): string[] {
  const titles = new Set<string>()
  for (const file of readdirSync(SCREENS).filter((f) => f.endsWith('.json'))) {
    const text = readFileSync(new URL(file, SCREENS), 'utf8')
    for (const match of text.matchAll(/"title":\s*"([^"]*)"/g)) titles.add(match[1]!)
  }
  return [...titles]
}

describe('panel titles', () => {
  afterEach(() => setLanguage('fr'))

  it('maps every title of the default screens', () => {
    const titles = defaultTitles()
    expect(titles.length).toBeGreaterThan(0)
    for (const title of titles) expect(DEFAULT_TITLES, title).toHaveProperty([title])
  })

  it('keeps the French titles in French', () => {
    for (const title of Object.keys(DEFAULT_TITLES)) expect(panelTitle(title)).toBe(title)
  })

  it('translates a default title and leaves the player’s titles as written', () => {
    setLanguage('en')
    expect(panelTitle('Saut quantique')).toBe('Quantum jump')
    expect(panelTitle('Vitesse et altitude')).toBe('Speed and altitude')
    expect(panelTitle('Mon cargo')).toBe('Mon cargo')
    expect(panelTitle('constructor')).toBe('constructor')
    setLanguage('de')
    expect(panelTitle('Boucliers')).toBe('Schilde')
  })
})

describe('localized', () => {
  it('translates the default labels of a widget, and only those', () => {
    setLanguage('en')
    const widget = {
      type: 'switches',
      title: 'Mode de vol',
      fields: ['gear', 'lights'],
      labels: { gear: 'Train', lights: 'Mes feux' },
      buttons: [{ action: 'v_lock', label: 'Verrouiller' }],
    }
    expect(localized(widget)).toEqual({
      type: 'switches',
      title: t('screen.title.flightMode'),
      fields: ['gear', 'lights'],
      labels: { gear: 'Gear', lights: 'Mes feux' },
      buttons: [{ action: 'v_lock', label: 'Lock' }],
    })
    setLanguage('fr')
    expect(localized(widget)).toEqual(widget)
  })
})
