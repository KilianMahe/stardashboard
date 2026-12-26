// The style the player chose for the whole app (settings), followed by every page; and the style of
// the ship's manufacturer, when the player asked for one (ticket 645).

import { DEFAULT_STYLE, findStyle, knownStyle, styleVars, type StyleDef } from './index'

/** A manufacturer, as the game names it, and its style. */
export interface MakerStyle {
  maker: string
  style: string
}

/** How the app looks, as in the settings (`appearance`). */
export interface Appearance {
  /** The style's id; left out or unknown: the default style. */
  style?: string
  /** Whether the style follows the ship's manufacturer; off by default. */
  byMaker?: boolean
  /** The player's own list; empty by default (no manufacturer name is shipped). */
  makers?: MakerStyle[]
}

/** At most this many manufacturers in the list (as the bridge). */
export const MAX_MAKERS = 32

/** The settings' appearance, kept in step by the app (settings loaded or saved). */
export const appearance: { current: Appearance } = $state({ current: {} })

/** The ship's manufacturer, steadied (see `MakerHold`), kept in step by the app. */
export const ship: { maker: string | undefined; view: unknown } = $state({ maker: undefined, view: undefined })

/** A manufacturer's name, compared without case nor extra spaces. */
function plain(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

/** Whether two names are the same manufacturer. */
export function sameMaker(a: string, b: string): boolean {
  return plain(a) === plain(b)
}

/**
 * The style of the ship's manufacturer, if the player turned it on and listed it: never on foot,
 * where the app's style comes back. An unknown style id counts as none.
 */
export function makerStyle(look: Appearance, view: unknown, maker: string | undefined): string | undefined {
  if (look.byMaker !== true || view === 'on_foot' || maker === undefined || plain(maker) === '') return undefined
  return knownStyle(look.makers?.find((entry) => sameMaker(entry.maker, maker))?.style)
}

/**
 * Steadies the manufacturer so that the style does not blink: a blank for a moment (between two
 * updates of the game) keeps the last name; after `holdMs` without one, there is none.
 */
export class MakerHold {
  private last: string | undefined
  private seen = 0

  constructor(private readonly holdMs = 3000) {}

  update(value: unknown, now: number): string | undefined {
    if (typeof value === 'string' && value.trim() !== '') {
      this.last = value
      this.seen = now
      return value
    }
    if (this.last !== undefined && now - this.seen < this.holdMs) return this.last
    this.last = undefined
    return undefined
  }
}

/** The style of the whole app: the manufacturer's when it applies, else the one chosen. */
export function appStyle(): StyleDef {
  return findStyle(makerStyle(appearance.current, ship.view, ship.maker) ?? appearance.current.style)
}

/** The style the player chose for the app, without the manufacturer's. */
export function chosenStyle(): StyleDef {
  return findStyle(appearance.current.style)
}

/** Puts a style's variables on an element (the page's root), in place of those it had. */
export function applyStyle(root: HTMLElement, style: StyleDef = DEFAULT_STYLE, overlay = false): void {
  for (const name of [...root.style]) if (name.startsWith('--sd-')) root.style.removeProperty(name)
  for (const [name, value] of Object.entries(styleVars(style, overlay))) root.style.setProperty(name, value)
  root.dataset.sdStyle = style.id
}

/** An appearance read from the bridge: only the known keys, with the right types. */
export function readAppearance(value: unknown): Appearance {
  if (typeof value !== 'object' || value === null) return {}
  const raw = value as Record<string, unknown>
  const look: Appearance = {}
  if (typeof raw.style === 'string') look.style = raw.style
  if (raw.byMaker === true) look.byMaker = true
  if (Array.isArray(raw.makers)) {
    const makers = raw.makers.filter(
      (entry): entry is MakerStyle => typeof entry?.maker === 'string' && typeof entry?.style === 'string',
    )
    if (makers.length > 0) look.makers = makers.slice(0, MAX_MAKERS).map(({ maker, style }) => ({ maker, style }))
  }
  return look
}
