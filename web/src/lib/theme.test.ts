/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, THEME_VARIABLES, isColor, screenStyle, themeStyle } from './theme'

describe('themeStyle', () => {
  it('turns theme colors into CSS variables', () => {
    expect(themeStyle({ accent: '#ff8800', danger: '#f00' })).toBe('--sd-accent: #ff8800; --sd-danger: #f00')
    expect(themeStyle(undefined)).toBe('')
  })

  it('drops anything that is not a hex color', () => {
    expect(themeStyle({ accent: 'red; background: url(x)', ok: '#3ddc97' })).toBe('--sd-ok: #3ddc97')
    expect(isColor('#12345')).toBe(false)
    expect(isColor('#3ddc97cc')).toBe(true)
  })

  it('matches the defaults of app.css', () => {
    const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8')
    for (const [name, variable] of Object.entries(THEME_VARIABLES)) {
      const value = DEFAULT_THEME[name as keyof typeof DEFAULT_THEME]
      expect(css, `${variable}`).toContain(`${variable}: ${value};`)
    }
  })
})

describe('screenStyle', () => {
  it('keeps the app style when the screen has none, or an unknown one', () => {
    expect(screenStyle({})).toBe('')
    expect(screenStyle({ style: 'from-a-later-version', theme: { accent: '#ff8800' } })).toBe('--sd-accent: #ff8800')
  })

  it("sets the screen's style, then its theme colors, which win", () => {
    const css = screenStyle({ style: 'ambre', theme: { accent: '#ff8800' } })
    expect(css).toContain('--sd-accent: #ffa940')
    expect(css).toContain('Share Tech Mono')
    expect(css).toContain('font-family: var(--sd-font)')
    expect(css.lastIndexOf('--sd-accent')).toBe(css.indexOf('--sd-accent: #ff8800'))
  })
})
