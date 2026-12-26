// Every style, against every widget: complete declarations, the classic style as before, readable
// colors, and only variables that the widgets read (ticket 639).

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '../i18n/index.svelte'
import { DEFAULT_STYLE, STYLES, findStyle, knownStyle, lookOf, styleCss, styleVars } from './index'

const src = new URL('../../', import.meta.url)
const srcDir = decodeURIComponent(src.pathname.replace(/^\/([A-Za-z]:)/, '$1'))

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path, ext) : ext.test(name) ? [path] : []
  })
}

/** Every `var(--sd-…)` read by the app's components and stylesheet. */
const read = new Set(
  files(srcDir, /\.(svelte|css|ts)$/)
    .filter((file) => !file.endsWith('.test.ts') && !file.includes('styles'))
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/(?:var\(|cssVar\('|cssNumber\('|getPropertyValue\(')(--sd-[a-z-]+)/g)].map((m) => m[1])),
)

/** The variables of `:root` in app.css, with their values. */
const root = Object.fromEntries(
  [...readFileSync(join(srcDir, 'app.css'), 'utf8').matchAll(/^\s+(--sd-[a-z-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]),
)

/** WCAG contrast of two `#rrggbb` colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Distance of two `#rrggbb` colors in OKLab (0: the same, about 0.1: clearly different). */
function distance(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const [x, y] = [lab(a), lab(b)]
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

describe('styles', () => {
  it('each has a unique id, a name and a description in every language', () => {
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length)
    expect(STYLES[0]).toBe(DEFAULT_STYLE)
    for (const style of STYLES) {
      expect(style.id).toMatch(/^[a-z0-9-]{1,32}$/)
      for (const { code } of LANGUAGES) {
        expect(style.name[code]?.trim(), `${style.id} ${code}`).toBeTruthy()
        expect(style.description[code]?.trim(), `${style.id} ${code}`).toBeTruthy()
      }
    }
  })

  it('an unknown or missing id is the default style', () => {
    expect(findStyle('glace').id).toBe('glace')
    expect(findStyle('nope')).toBe(DEFAULT_STYLE)
    expect(findStyle(undefined)).toBe(DEFAULT_STYLE)
    expect(knownStyle('ambre')).toBe('ambre')
    expect(knownStyle('nope')).toBeUndefined()
  })

  it('all set the same variables, each one read by a widget or the page', () => {
    const names = (id: string, overlay = false) => Object.keys(styleVars(findStyle(id), overlay)).filter((n) => !['--sd-head-ink', '--sd-alert-ink'].includes(n))
    const classic = names('classic').sort()
    for (const style of STYLES) {
      expect(names(style.id).sort(), style.id).toEqual(classic)
      expect(names(style.id, true).sort(), `${style.id} overlay`).toEqual(classic)
    }
    for (const name of [...classic, '--sd-head-ink', '--sd-alert-ink']) expect(read.has(name), `${name} is read`).toBe(true)
  })

  it('the classic style is the look of app.css: choosing it changes nothing', () => {
    const vars = styleVars(DEFAULT_STYLE)
    for (const [name, value] of Object.entries(root)) {
      if (name in vars) expect(vars[name], name).toBe(value)
    }
    // The widgets' own fallbacks are the classic values.
    expect(styleVars(DEFAULT_STYLE)).toMatchObject({ '--sd-cut-clip': 'none', '--sd-panel-texture': 'none', '--sd-gauge-mask-x': 'none', '--sd-ring-mask': 'none', '--sd-sign-warn': 'none', '--sd-value-glow': 'none' })
  })

  it('every value is plain CSS: no variable, no markup', () => {
    for (const style of STYLES) {
      for (const overlay of [false, true]) {
        for (const [name, value] of Object.entries(styleVars(style, overlay))) {
          expect(value, `${style.id} ${name}`).not.toMatch(/var\(|[<>{};]/)
        }
      }
      expect(styleCss(style)).toContain('--sd-accent: ')
    }
  })

  it('keeps text readable and alerts distinct from the accent', () => {
    for (const style of STYLES) {
      const c = style.colors
      for (const surface of [c.panel, c.panelBottom, c.background]) {
        for (const ink of [c.text, c.label, c.dim, c.accent, c.ok, c.warning, c.danger, c.critical]) {
          expect(contrast(ink, surface), `${style.id} ${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
      }
      for (const alert of [c.warning, c.danger, c.critical]) {
        expect(distance(alert, c.accent), `${style.id} ${alert} vs accent`).toBeGreaterThan(0.1)
      }
      expect(distance(c.warning, c.danger), `${style.id} warning vs danger`).toBeGreaterThan(0.1)
    }
  })

  it('keeps an inverse video active control readable (background ink on the tone)', () => {
    for (const style of STYLES.filter((s) => lookOf(s).control.activeFill > 0)) {
      const c = style.colors
      for (const tone of [c.accent, c.ok, c.warning, c.danger, c.critical]) {
        expect(contrast(c.background, tone), `${style.id} ${c.background} on ${tone}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    expect(STYLES.some((s) => lookOf(s).control.activeFill > 0)).toBe(true)
  })

  it('tells an alert by a sign too, in every style but the classic one', () => {
    for (const style of STYLES.filter((s) => s !== DEFAULT_STYLE)) {
      expect(style.alertSigns.warning, style.id).not.toBe('')
      expect(style.alertSigns.danger, style.id).not.toBe('')
    }
  })

  it('draws a lighter version for the overlay: no texture', () => {
    for (const style of STYLES) {
      expect(lookOf(style, true).frame.texture, style.id).toBe('none')
      expect(lookOf(style, true).glow, style.id).toBeLessThanOrEqual(style.glow)
    }
  })

  it('imports only fonts under the SIL Open Font License', () => {
    for (const file of files(join(srcDir, 'lib/styles'), /\.ts$/)) {
      for (const [, font] of readFileSync(file, 'utf8').matchAll(/import '(@fontsource\/[a-z-]+)\//g)) {
        const pkg = JSON.parse(readFileSync(new URL(`../../../node_modules/${font}/package.json`, import.meta.url), 'utf8')) as { license: string }
        expect(pkg.license, font).toBe('OFL-1.1')
      }
    }
  })
})
