// The player's settings, kept by the local bridge (`/api/settings`).

import type { ViewId } from './views.svelte'

export interface Settings {
  port: number
  lan: boolean
  /** The screen chosen for each view, by screen id. */
  screens: Partial<Record<ViewId, string>>
  /** A passphrase typed by hand is kept on this PC (read only). */
  passphraseSaved: boolean
  /** The port or the local network option changed: the bridge must restart to apply them. */
  restartNeeded: boolean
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
  return `le pont a répondu ${response.status}`
}

async function call<T>(url: string, init: RequestInit | undefined, fetcher: Fetch): Promise<Answer<T>> {
  try {
    const response = await fetcher(url, init)
    if (!response.ok) return { ok: false, error: await reason(response) }
    return { ok: true, value: (await response.json()) as T }
  } catch {
    return { ok: false, error: 'Le pont local ne répond pas.' }
  }
}

export function loadSettings(fetcher: Fetch = browserFetch): Promise<Answer<Settings>> {
  return call<Settings>('/api/settings', { cache: 'no-store' }, fetcher)
}

export function saveSettings(settings: Pick<Settings, 'port' | 'lan' | 'screens'>, fetcher: Fetch = browserFetch): Promise<Answer<Settings>> {
  const body = { port: settings.port, lan: settings.lan, screens: settings.screens }
  return call<Settings>('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, fetcher)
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
