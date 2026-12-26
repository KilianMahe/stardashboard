// The player's settings, kept by the local bridge (`/api/settings`).

import { t, type Lang } from './i18n/index.svelte'
import type { OverlayKeys } from './overlay/keys'
import type { ViewId } from './views.svelte'
import type { SessionDisplay } from './session'
import type { Appearance } from './styles/appearance.svelte'

/** A link to a web site, opened in a new tab. */
export interface Link {
  name: string
  url: string
}

export const MAX_LINKS = 20

/** Whether `link` is one the bridge accepts: a name of 1 to 40 characters and an https:// address. */
export function validLink(link: Link): boolean {
  const name = link.name.trim()
  const url = link.url.trim()
  if (name.length === 0 || [...name].length > 40 || url.length > 300) return false
  if (/[\s"<>]/.test(url)) return false
  const host = /^https:\/\/([^/]+)/.exec(url)?.[1]
  return host !== undefined && !host.includes('@')
}

export interface Settings {
  port: number
  lan: boolean
  /** The screen chosen for each view, by screen id. */
  screens: Partial<Record<ViewId, string>>
  /** A passphrase typed by hand is kept on this PC (read only). */
  passphraseSaved: boolean
  /** The port or the local network option changed: the bridge must restart to apply them. */
  restartNeeded: boolean
  /** This browser runs on the PC of the bridge: only it may change the settings. */
  canChange: boolean
  /** With the local network open: the addresses a tablet can open, such as `http://192.168.1.20:2943/`. */
  addresses: string[]
  /** Links to web sites, in the settings menu. */
  links: Link[]
  /** The language of the dashboard; `null`: that of the browser. */
  language: Lang | null
  /** The in-game overlay is shown. */
  overlay?: boolean
  /** Why the overlay could not open (no WebView2 Runtime…), if it could not. */
  overlayError?: string | null
  /** The overlay's global shortcuts. */
  overlayKeys?: OverlayKeys
  /** Whether Windows took each shortcut: `null` when it did, or why not; `null` with no shortcuts here. */
  overlayKeysStatus?: { toggle: string | null; edit: string | null } | null
  /** What the top bar strip and the Session panel show. */
  session?: SessionDisplay
  /** How the dashboard and the overlay look: the style of the whole app. */
  appearance?: Appearance
}

export type Answer<T> = { ok: true; value: T } | { ok: false; error: string }

type Fetch = typeof fetch
const browserFetch: Fetch = (input, init) => fetch(input, init)

async function reason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { errors?: unknown }
    if (Array.isArray(body.errors) && body.errors.length > 0) return body.errors.map(String).join(' ; ')
  } catch {
    // Not JSON: the status says enough.
  }
  return t('settings.error.status', { status: response.status })
}

export async function call<T>(url: string, init: RequestInit | undefined, fetcher: Fetch): Promise<Answer<T>> {
  try {
    const response = await fetcher(url, init)
    if (!response.ok) return { ok: false, error: await reason(response) }
    return { ok: true, value: (await response.json()) as T }
  } catch {
    return { ok: false, error: t('settings.error.down') }
  }
}

export function loadSettings(fetcher: Fetch = browserFetch): Promise<Answer<Settings>> {
  return call<Settings>('/api/settings', { cache: 'no-store' }, fetcher)
}

export function saveSettings(
  settings: Pick<Settings, 'port' | 'lan' | 'screens' | 'language'> & { links?: Link[]; overlay?: boolean; overlayKeys?: OverlayKeys; session?: SessionDisplay; appearance?: Appearance },
  fetcher: Fetch = browserFetch,
): Promise<Answer<Settings>> {
  // The language goes along every time: the bridge would set it back to automatic otherwise.
  const body = { port: settings.port, lan: settings.lan, screens: settings.screens, links: settings.links, language: settings.language, overlay: settings.overlay, overlayKeys: settings.overlayKeys, session: settings.session, appearance: settings.appearance }
  return call<Settings>('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, fetcher)
}

/** Tells the rest of the page (the top bar) that the settings changed. */
export function announceSettings(settings: Settings): void {
  globalThis.dispatchEvent?.(new CustomEvent<Settings>('sd-settings', { detail: settings }))
}

/** Changes only what the strip and the Session panel show (from the PC of the bridge). */
export async function saveSessionDisplay(session: SessionDisplay, fetcher: Fetch = browserFetch): Promise<Answer<Settings>> {
  const loaded = await loadSettings(fetcher)
  if (!loaded.ok) return loaded
  return saveSettings({ ...loaded.value, overlay: undefined, overlayKeys: undefined, session }, fetcher)
}

/** Changes only the language (`null`: that of the browser); allowed from a tablet too. */
export function saveLanguage(language: Lang | null, fetcher: Fetch = browserFetch): Promise<Answer<Settings>> {
  return call<Settings>(
    '/api/settings/language',
    { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language }) },
    fetcher,
  )
}

/** Restarts the bridge; answers the port it comes back on. */
export function restartBridge(fetcher: Fetch = browserFetch): Promise<Answer<{ port: number }>> {
  return call<{ port: number }>('/api/restart', { method: 'POST' }, fetcher)
}

/** Whether `text` is a port the settings accept. */
export function validPort(text: string): boolean {
  if (!/^\d{4,5}$/.test(text.trim())) return false
  const port = Number(text)
  return port >= 1024 && port <= 65535
}
