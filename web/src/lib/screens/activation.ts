// Which screen shows for a view.

import type { ViewId } from '../views.svelte'
import type { Screen } from './schema'

/**
 * The screen for `view`: the one chosen for it in the settings, else the first that names it, else
 * the first screen, else `null`.
 */
export function screenFor(screens: readonly Screen[], view: ViewId, chosen: Partial<Record<ViewId, string>> = {}): Screen | null {
  const id = chosen[view]
  return (id && screens.find((screen) => screen.id === id)) || screens.find((screen) => screen.view === view) || screens[0] || null
}
