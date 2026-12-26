// Themes: named colors that a screen can override, applied as CSS variables.

import { findStyle, knownStyle, styleCss } from './styles'

/** Colors a screen's theme can set, and the CSS variable each one drives. */
export const THEME_VARIABLES = {
  accent: '--sd-accent',
  ok: '--sd-ok',
  warning: '--sd-warn',
  danger: '--sd-danger',
  critical: '--sd-critical',
  background: '--sd-bg',
  glow: '--sd-bg-glow',
  panel: '--sd-panel-top',
  panelBottom: '--sd-panel-bottom',
  line: '--sd-line',
  text: '--sd-fg',
  label: '--sd-label',
  dim: '--sd-dim',
} as const

export type ThemeColor = keyof typeof THEME_VARIABLES
export type Theme = Partial<Record<ThemeColor, string>>

/** The default MFD theme, as in `app.css`. */
export const DEFAULT_THEME: Required<Theme> = {
  accent: '#39b6ff',
  ok: '#3ddc97',
  warning: '#f5a524',
  danger: '#ff5a6a',
  critical: '#ff2d55',
  background: '#050b16',
  glow: '#0c2340',
  panel: '#0c1b31',
  panelBottom: '#08142a',
  line: '#1a3354',
  text: '#e6f1ff',
  label: '#b9d3ef',
  dim: '#8fb0d4',
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

/** Whether a theme color is a `#rgb`, `#rrggbb` or `#rrggbbaa` color. */
export function isColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value)
}

/**
 * CSS declarations for a theme: only known colors with a valid value, so an imported screen
 * cannot inject other CSS.
 */
export function themeStyle(theme: Theme | undefined): string {
  if (theme === undefined) return ''
  const declarations: string[] = []
  for (const [name, variable] of Object.entries(THEME_VARIABLES) as [ThemeColor, string][]) {
    const value = theme[name]
    if (isColor(value)) declarations.push(`${variable}: ${value}`)
  }
  return declarations.join('; ')
}

/**
 * CSS declarations of a screen: its own style if it has a known one (ticket 644; otherwise the
 * app's style, inherited), then its theme colors, which win over the style's.
 */
export function screenStyle(screen: { style?: string; theme?: Theme }): string {
  const own = knownStyle(screen.style)
  const look = own === undefined ? '' : `${styleCss(findStyle(own))}; font-family: var(--sd-font); color: var(--sd-fg)`
  return [look, themeStyle(screen.theme)].filter((part) => part !== '').join('; ')
}
