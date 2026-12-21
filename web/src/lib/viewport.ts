// The browser window as the dashboard sees it: size in CSS pixels, pixel ratio and a short browser
// name. Shown on the fields page and sent to the bridge's logs, to know what a tablet really shows.

import { t } from './i18n/index.svelte'

export interface Viewport {
  width: number
  height: number
  /** Device pixel ratio, in percent (150 for 1.5). */
  scale: number
  /** Short browser and system name, such as "Chrome · Android". */
  agent: string
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/Firefox\//, 'Firefox'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\//, 'Opera'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPad|iPhone/, 'iOS'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
]

/** "Chrome · Android" from a user agent string; Brave says it is Chrome. */
export function shortAgent(userAgent: string): string {
  const browser = BROWSERS.find(([re]) => re.test(userAgent))?.[1] ?? t('ui.agent.browser')
  const system = SYSTEMS.find(([re]) => re.test(userAgent))?.[1]
  return system ? `${browser} · ${system}` : browser
}

/** The window of this page. */
export function currentViewport(): Viewport {
  return {
    width: Math.round(innerWidth),
    height: Math.round(innerHeight),
    scale: Math.round((devicePixelRatio || 1) * 100),
    agent: shortAgent(navigator.userAgent),
  }
}
