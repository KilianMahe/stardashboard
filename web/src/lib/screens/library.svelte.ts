// The player's screens next to the default ones. A player screen never replaces a default file:
// it is saved apart, so an update of the default screens never overwrites it. For a view, the most
// recently saved player screen wins over the default one; deleting it brings the default back.

import { t } from '../i18n/index.svelte'
import { DEFAULT_SCREENS } from './defaults'
import { parseScreen, type Screen } from './schema'

/** Where the player's screens are kept. */
export interface ScreenBackend {
  /** Every saved screen, most recently saved first, as stored (validated by the library). */
  load(): Promise<unknown[]>
  save(screen: Screen): Promise<void>
  remove(id: string): Promise<void>
}

/** A stored screen that no longer validates: shown to the player, never used. */
export interface BrokenScreen {
  name: string
  errors: string[]
}

export class ScreenLibrary {
  /** The player's screens, most recently saved first. */
  user = $state<Screen[]>([])
  broken = $state<BrokenScreen[]>([])
  loaded = $state(false)
  /** Last load or save error, in the language of the interface. */
  error = $state<string | null>(null)

  /** Every screen: the player's first, then the defaults they do not replace. */
  get screens(): Screen[] {
    return [...this.user, ...this.defaults.filter((d) => !this.user.some((u) => u.id === d.id))]
  }

  constructor(
    private readonly backend: ScreenBackend,
    readonly defaults: readonly Screen[] = DEFAULT_SCREENS,
  ) {}

  isDefault(id: string): boolean {
    return this.defaults.some((screen) => screen.id === id) && !this.user.some((screen) => screen.id === id)
  }

  isUser(id: string): boolean {
    return this.user.some((screen) => screen.id === id)
  }

  async load(): Promise<void> {
    try {
      const stored = await this.backend.load()
      const user: Screen[] = []
      const broken: BrokenScreen[] = []
      for (const item of stored) {
        const parsed = parseScreen(item)
        if (parsed.ok) user.push(parsed.screen)
        else broken.push({ name: nameOf(item), errors: parsed.errors })
      }
      this.user = user
      this.broken = broken
      this.error = null
    } catch (error) {
      this.error = t('screens.loadFailed', { error: message(error) })
    } finally {
      this.loaded = true
    }
  }

  /** Saves a screen (validated again) and puts it first. Returns the errors, if any. */
  async save(screen: Screen): Promise<string[]> {
    const parsed = parseScreen($state.snapshot(screen))
    if (!parsed.ok) return parsed.errors
    try {
      await this.backend.save(parsed.screen)
    } catch (error) {
      return [t('screens.saveFailed', { error: message(error) })]
    }
    this.user = [parsed.screen, ...this.user.filter((s) => s.id !== parsed.screen.id)]
    return []
  }

  async remove(id: string): Promise<string[]> {
    try {
      await this.backend.remove(id)
    } catch (error) {
      return [t('screens.deleteFailed', { error: message(error) })]
    }
    this.user = this.user.filter((s) => s.id !== id)
    return []
  }
}

function nameOf(item: unknown): string {
  if (item !== null && typeof item === 'object' && 'name' in item && typeof item.name === 'string') return item.name.slice(0, 40)
  return t('screens.unnamed')
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const STORAGE_KEY = 'stardashboard.screens'

/** Screens kept in the browser (`localStorage`). */
export class LocalBackend implements ScreenBackend {
  constructor(private readonly storage: Pick<globalThis.Storage, 'getItem' | 'setItem'> | null = globalThis.localStorage ?? null) {}

  private read(): unknown[] {
    const saved: unknown = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  }

  private write(screens: unknown[]): void {
    if (!this.storage) throw new Error(t('screens.noStorage'))
    this.storage.setItem(STORAGE_KEY, JSON.stringify(screens))
  }

  load(): Promise<unknown[]> {
    return Promise.resolve(this.read())
  }

  save(screen: Screen): Promise<void> {
    const others = this.read().filter((s) => (s as { id?: unknown } | null)?.id !== screen.id)
    this.write([screen, ...others])
    return Promise.resolve()
  }

  remove(id: string): Promise<void> {
    this.write(this.read().filter((s) => (s as { id?: unknown } | null)?.id !== id))
    return Promise.resolve()
  }
}

/** Why the bridge refused a request: its `errors`, else the HTTP status. */
async function refusal(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    const errors = (body as { errors?: unknown } | null)?.errors
    if (Array.isArray(errors) && errors.length > 0) return errors.map(String).join(' ; ')
  } catch {
    // Not JSON: the status says enough.
  }
  return t('screens.bridgeStatus', { status: response.status })
}

/**
 * Screens kept by the bridge (`/api/screens`), in `%APPDATA%\StarDashboard\screens`: they survive
 * a change of browser and an update of the application.
 */
export class HttpBackend implements ScreenBackend {
  constructor(
    private readonly base = '/api/screens',
    private readonly fetcher: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  async load(): Promise<unknown[]> {
    const response = await this.fetcher(this.base, { cache: 'no-store' })
    if (!response.ok) throw new Error(await refusal(response))
    const data: unknown = await response.json()
    return Array.isArray(data) ? data : []
  }

  async save(screen: Screen): Promise<void> {
    const response = await this.fetcher(`${this.base}/${encodeURIComponent(screen.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(screen),
    })
    if (!response.ok) throw new Error(await refusal(response))
  }

  async remove(id: string): Promise<void> {
    const response = await this.fetcher(`${this.base}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    if (!response.ok && response.status !== 404) throw new Error(await refusal(response))
  }
}

/**
 * Moves the screens an earlier version kept in the browser to the library (the bridge), once:
 * those already there are left as they are. The browser's copy is dropped when all are moved.
 */
export async function adoptLocalScreens(library: ScreenLibrary, local: LocalBackend, clear: () => void): Promise<void> {
  const stored = await local.load()
  if (stored.length === 0) return
  let failed = false
  for (const item of stored.toReversed()) {
    const parsed = parseScreen(item)
    if (!parsed.ok || library.isUser(parsed.screen.id)) continue
    if ((await library.save(parsed.screen)).length > 0) failed = true
  }
  if (!failed) clear()
}
