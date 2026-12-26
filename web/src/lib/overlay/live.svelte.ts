// The overlay's layout as the overlay page follows it: loaded at start, then again each time the
// editor saves a new one (the bridge's revision changes; checked every few seconds, locally).

import { defaultOverlay, type OverlayLayout } from './schema'
import { loadOverlay, type LoadedOverlay } from './api'
import type { Appearance } from '../styles/appearance.svelte'

export const CHECK_MS = 2000

export class LiveOverlay {
  layout: OverlayLayout = $state(defaultOverlay())
  revision = $state(-1)
  errors: string[] = $state([])
  /** The style of the whole app, which the overlay takes unless its layout has its own. */
  appearance: Appearance = $state({})
  #timer: ReturnType<typeof setInterval> | null = null

  constructor(private readonly load: () => Promise<LoadedOverlay> = () => loadOverlay()) {}

  /** Loads the layout when the bridge has a new one. */
  async refresh(): Promise<void> {
    try {
      const loaded = await this.load()
      const appearance = loaded.appearance ?? {}
      if (JSON.stringify(appearance) !== JSON.stringify(this.appearance)) this.appearance = appearance
      if (loaded.revision === this.revision) return
      this.layout = loaded.layout
      this.revision = loaded.revision
      this.errors = loaded.errors
    } catch {
      // The bridge is away: keep the layout on screen.
    }
  }

  start(): void {
    void this.refresh()
    this.#timer = setInterval(() => void this.refresh(), CHECK_MS)
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer)
    this.#timer = null
  }
}

/** The page is drawn as on a 1920 × 1080 screen, then scaled to the game's: the same look at any
 * resolution and any Windows scale. A screen wider than 16:9 (ultrawide) scales with its height,
 * so the widgets keep their room. */
export function overlayZoom(width: number, height = (width * 9) / 16): number {
  if (!(width > 0)) return 1
  const base = height > 0 ? Math.min(width, (height * 16) / 9) : width
  return Math.min(4, Math.max(0.5, base / 1920))
}
