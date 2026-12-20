/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, THEME_VARIABLES, isColor, themeStyle } from './theme'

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
