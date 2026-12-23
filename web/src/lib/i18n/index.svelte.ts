// The dashboard's texts in six languages. One flat JSON file per language, with exactly the same
// keys (checked by i18n.test.ts); French is the reference. `t('nav.editor')` gives the text in the
// current language; `{name}` in a text takes the parameter `name`.
//
// The language: the one chosen in the settings (kept by the bridge, the same on the PC and the
// tablet), else that of the browser when it is one of the six, else French. Names of game fields
// and actions stay as the game gives them.

import de from './de.json'
import en from './en.json'
import es from './es.json'
import fr from './fr.json'
import it from './it.json'
import pt from './pt.json'

export type Lang = 'fr' | 'en' | 'es' | 'pt' | 'de' | 'it'
export type Key = keyof typeof fr
type Dict = Record<Key, string>

/** The six languages, each named in itself. */
export const LANGUAGES: readonly { code: Lang; name: string }[] = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
]

export const DICTS: Record<Lang, Dict> = { fr, en, es, pt, de, it }

/** The language of a code such as `de-AT`, if it is one of the six. */
export function langOf(code: string | null | undefined): Lang | null {
  const base = code?.toLowerCase().split(/[-_]/)[0]
  return LANGUAGES.some((l) => l.code === base) ? (base as Lang) : null
}

/** The first of the browser's languages that is one of the six, else French. */
export function browserLang(languages: readonly string[] = globalThis.navigator?.languages ?? []): Lang {
  for (const code of languages) {
    const lang = langOf(code)
    if (lang) return lang
  }
  return 'fr'
}

class Locale {
  /** The language shown. */
  lang = $state<Lang>(browserLang())
  /** The language chosen in the settings; `null`: that of the browser. */
  chosen = $state<Lang | null>(null)
}

export const locale = new Locale()

/** Takes the language of the settings (`null`: that of the browser). */
export function setLanguage(code: string | null | undefined): void {
  locale.chosen = langOf(code)
  locale.lang = locale.chosen ?? browserLang()
  if (typeof document !== 'undefined') document.documentElement.lang = locale.lang
}

/** The text of `key` in the current language, with its `{parameters}`. */
export function t(key: Key, params?: Record<string, string | number>): string {
  const text = DICTS[locale.lang][key] ?? fr[key] ?? key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? String(params[name]) : all))
}

/** The text of `key` in `lang` (French when missing there, the key when missing everywhere). */
export function textIn(lang: Lang, key: Key): string {
  return DICTS[lang][key] ?? fr[key] ?? key
}

/**
 * A text that depends on a count: the key `<key>.one` or `<key>.other` (rules of the language),
 * with `{n}` the count.
 */
export function tn(key: string, n: number, params?: Record<string, string | number>): string {
  const form = new Intl.PluralRules(locale.lang).select(n) === 'one' ? 'one' : 'other'
  return t(`${key}.${form}` as Key, { n: formatNumber(n), ...params })
}

/** The BCP 47 tag for `Intl` (dates, numbers). */
export function intlTag(lang: Lang = locale.lang): string {
  return { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-PT', de: 'de-DE', it: 'it-IT' }[lang]
}

const numberFormats = new Map<string, Intl.NumberFormat>()

/** A number in the format of the language. */
export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}): string {
  const id = `${locale.lang}|${JSON.stringify(options)}`
  let format = numberFormats.get(id)
  if (!format) {
    format = new Intl.NumberFormat(intlTag(), options)
    numberFormats.set(id, format)
  }
  return format.format(value)
}
