// When each widget of the overlay shows: always, or only in the contexts the player chose (on foot,
// pilot, crew / turret, operator / mining). The context is the bridge's `sd.view`, already
// debounced like the dashboard's views (1 s, 3 s between atmosphere and space).

import { widgetShown, type DataCheck } from '../screens/when'
import { isViewId, type ViewId } from '../views.svelte'
import { WITH_BUTTONS, type OverlayItem, type OverlayLayout } from './schema'

export interface OverlayContext {
  /** The view the bridge detects; `null` while it has none. */
  view: ViewId | null
  /** The game is connected to the bridge. */
  connected: boolean
  /** The player is in the game: not at the main menu nor on a loading screen. */
  inGame: boolean
  /** The ship aligns or travels in quantum. */
  quantum: boolean
  /** In a ship, in an atmosphere (debounced by the bridge). */
  atmosphere?: boolean
  /** The game's incoming missile warning is on. */
  missile?: boolean
}

/** The context from the bridge's fields and status. */
export function overlayContext(
  view: unknown,
  game: string | undefined,
  { inGame = true, quantum = false, atmosphere = false, missile = false }: { inGame?: boolean; quantum?: boolean; atmosphere?: boolean; missile?: boolean } = {},
): OverlayContext {
  return { view: isViewId(view) ? view : null, connected: game === 'connected', inGame, quantum, atmosphere, missile }
}

/** Where the game is, from its `sd.game_state` (`FRONT_END`, `LOADING`, `IN_GAME`). */
export type GamePhase = 'menu' | 'loading' | 'in_game' | 'unknown'

export function gamePhase(state: unknown): GamePhase {
  const name = state !== null && typeof state === 'object' && 'name' in state ? (state as { name: unknown }).name : null
  if (name === 'FRONT_END') return 'menu'
  if (name === 'LOADING') return 'loading'
  if (name === 'IN_GAME') return 'in_game'
  return 'unknown'
}

/**
 * Whether the overlay may show: only in the game, never at the main menu nor on a loading screen.
 * A change must last `delayMs` to count, so a brief change or loss of data does not make it blink;
 * an unknown state (no data) keeps the last answer. The first known state counts at once.
 */
export class InGameGate {
  private shown: boolean | null = null
  private pending: { shown: boolean; since: number } | null = null

  constructor(private readonly delayMs = 1000) {}

  update(phase: GamePhase, now: number): boolean {
    if (phase === 'unknown') {
      this.pending = null
      return this.shown ?? true
    }
    const want = phase === 'in_game'
    if (this.shown === null) this.shown = want
    if (want === this.shown) {
      this.pending = null
      return this.shown
    }
    if (this.pending?.shown !== want) this.pending = { shown: want, since: now }
    if (now - this.pending.since >= this.delayMs) {
      this.shown = want
      this.pending = null
    }
    return this.shown
  }
}

/** Whether an item shows in this context; its conditions on the data only with `data` (the editors
 * leave it out: the widget stays visible there). */
export function shows(item: OverlayItem, context: OverlayContext, data?: DataCheck): boolean {
  if (WITH_BUTTONS.has(item.widget.type)) return false
  if (!widgetShown(item.widget, context, data)) return false
  if (item.show.length === 0) return true
  return context.view !== null && item.show.includes(context.view)
}

/** The items to draw now. With `data`, each item's conditions on the data are checked too, held by
 * its place in the layout. */
export function visibleItems(layout: OverlayLayout, context: OverlayContext, data?: DataCheck): OverlayItem[] {
  if (!context.inGame) return []
  if (layout.hideWhenDisconnected && !context.connected) return []
  return layout.items.filter((item, i) => shows(item, context, data && { ...data, key: String(i) }))
}
