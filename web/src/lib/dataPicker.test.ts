import { afterEach, describe, expect, it } from 'vitest'
import { FIELDS, fieldDef } from './catalog'
import { KNOWN_ACTIONS, THEMES, actionMatches, actionName, actionTheme, fieldMatches, fold, grouped, themeOf } from './dataPicker'
import { DICTS, setLanguage, type Key } from './i18n/index.svelte'

afterEach(() => setLanguage('fr'))

describe('data picker', () => {
  it('puts every field in a theme other than "other", and names it in every language', () => {
    for (const def of FIELDS) {
      expect(themeOf(def), def.id).not.toBe('other')
      if (def.id.startsWith('sd.')) continue
      for (const dict of Object.values(DICTS)) expect(dict[`fieldName.${def.id}` as Key], def.id).toBeTruthy()
    }
  })

  it('names every known action in every language and puts it in a theme', () => {
    for (const action of KNOWN_ACTIONS) {
      expect(actionTheme(action), action).not.toBe('other')
      for (const dict of Object.values(DICTS)) expect(dict[`actionName.${action}` as Key], action).toBeTruthy()
    }
    expect(actionTheme('v_something_new')).toBe('other')
    expect(actionName('v_something_new')).toBe('v_something_new')
  })

  it('finds a field by its French or English name, its identifier or its unit, without accents', () => {
    setLanguage('fr')
    const h2 = fieldDef('h2_fuel')!
    expect(h2.longLabel).toBe('Carburant hydrogène')
    expect(fieldMatches(h2, 'hydrogene')).toBe(true)
    expect(fieldMatches(h2, 'HYDROGEN fuel')).toBe(true)
    expect(fieldMatches(h2, 'h2_fuel')).toBe(true)
    expect(fieldMatches(fieldDef('alt')!, 'm')).toBe(true)
    expect(fieldMatches(h2, 'bouclier')).toBe(false)
    expect(fold('Équipage')).toBe('equipage')
  })

  it('finds an action by its translated or English name and its identifier', () => {
    setLanguage('de')
    expect(actionMatches('v_toggle_landing_system', 'fahrwerk')).toBe(true)
    expect(actionMatches('v_toggle_landing_system', 'landing gear')).toBe(true)
    expect(actionMatches('v_toggle_landing_system', 'v_toggle_landing')).toBe(true)
  })

  it('groups in the order of the themes, sorted by name', () => {
    const groups = grouped(FIELDS, themeOf, (def) => def.longLabel)
    const order = groups.map((g) => THEMES.indexOf(g.theme))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    const flight = groups.find((g) => g.theme === 'flight')!.items.map((def) => def.longLabel)
    expect(flight).toEqual([...flight].sort((a, b) => a.localeCompare(b)))
  })
})
