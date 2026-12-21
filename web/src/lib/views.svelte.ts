// Which view the dashboard shows: the one the bridge detects (AUTO), or the one the player picked.

import { t, type Key } from './i18n/index.svelte'

export type ViewId = 'on_foot' | 'pilot' | 'crew' | 'mining'

/** The four views; `label` is read in the current language each time it is shown. */
export const VIEWS: readonly { readonly id: ViewId; readonly label: string }[] = (['on_foot', 'pilot', 'crew', 'mining'] as const).map(
  (id) => ({
    id,
    get label(): string {
      return t(`ui.views.${id}` as Key)
    },
  }),
)

export function isViewId(value: unknown): value is ViewId {
  return VIEWS.some((view) => view.id === value)
}

const STORAGE_KEY = 'stardashboard.view'

interface Saved {
  auto: boolean
  manual: ViewId
}

/** A key-value store, `localStorage` in the browser. */
export interface Storage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/**
 * The view choice. In AUTO, the view follows the bridge's `sd.view` (already debounced). Picking a
 * view by hand turns AUTO off: the view then stays put whatever the player does, until AUTO is
 * turned back on. The choice survives a reload.
 */
export class ViewChoice {
  auto = $state(true)
  manual: ViewId = $state('on_foot')
  /** Last view the bridge detected. */
  detected: ViewId | null = $state(null)

  readonly current: ViewId = $derived(this.auto ? (this.detected ?? this.manual) : this.manual)

  constructor(private readonly storage: Storage | null = globalThis.localStorage ?? null) {
    try {
      const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null
      if (typeof saved?.auto === 'boolean') this.auto = saved.auto
      if (isViewId(saved?.manual)) this.manual = saved.manual
    } catch {
      // A broken saved choice: start in AUTO.
    }
  }

  /** The bridge detected a view (from the `sd.view` field). */
  observe(view: unknown): void {
    if (isViewId(view)) this.detected = view
  }

  /** The player picked a view: it stays until AUTO comes back. */
  pick(view: ViewId): void {
    this.manual = view
    this.auto = false
    this.save()
  }

  /** Turns AUTO on or off; off keeps the view on screen. */
  setAuto(auto: boolean): void {
    if (!auto) this.manual = this.current
    this.auto = auto
    this.save()
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({ auto: this.auto, manual: this.manual } satisfies Saved))
    } catch {
      // Private mode or full storage: the choice lasts until the page closes.
    }
  }
}
