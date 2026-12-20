// Which screen shows for a view.

import type { ViewId } from '../views.svelte'
import type { Screen } from './schema'

/** The screen for `view`: the first that names it, else the first screen, else `null`. */
export function screenFor(screens: readonly Screen[], view: ViewId): Screen | null {
  return screens.find((screen) => screen.view === view) ?? screens[0] ?? null
}
