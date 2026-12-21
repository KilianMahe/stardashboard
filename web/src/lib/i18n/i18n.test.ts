import { describe, expect, it } from 'vitest'
import { browserLang, DICTS, langOf, LANGUAGES, locale, setLanguage, t, tn } from './index.svelte'

describe('i18n', () => {
  it('has exactly the same keys, all written, in the six languages', () => {
    const reference = Object.keys(DICTS.fr).sort()
    for (const { code } of LANGUAGES) {
      expect(Object.keys(DICTS[code]).sort(), code).toEqual(reference)
      for (const key of reference) expect(DICTS[code][key as keyof (typeof DICTS)['fr']].trim(), `${code} ${key}`).not.toBe('')
    }
  })

  it('keeps the same {parameters} in every language', () => {
    const params = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    for (const key of Object.keys(DICTS.fr) as (keyof (typeof DICTS)['fr'])[]) {
      for (const { code } of LANGUAGES) expect(params(DICTS[code][key]), `${code} ${key}`).toEqual(params(DICTS.fr[key]))
    }
  })

  it('takes the browser language when it is one of the six, else French', () => {
    expect(browserLang(['nl-NL', 'de-AT', 'en'])).toBe('de')
    expect(browserLang(['nl-NL'])).toBe('fr')
    expect(langOf('PT-br')).toBe('pt')
    expect(langOf('xx')).toBeNull()
  })

  it('follows the language of the settings', () => {
    setLanguage('de')
    expect(locale.lang).toBe('de')
    expect(t('nav.settings')).toBe('Einstellungen')
    setLanguage('fr')
    expect(t('nav.settings')).toBe('Réglages')
    expect(t('nav.menu', { unused: 1 })).toBe('Menu')
  })

  it('picks the plural form of the language', () => {
    setLanguage('en')
    expect(tn('editor.errors', 1)).toBe('1 error')
    expect(tn('editor.errors', 2)).toBe('2 errors')
    setLanguage('fr')
  })
})
