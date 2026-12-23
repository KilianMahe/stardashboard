// Import of a file made by "Export my data" (ticket 492). The file is checked here first (format,
// version, every screen and the overlay with the same schemas as the editor), then the bridge
// checks it again, shows what would change, and writes only once the player confirmed.

import { EXPORT_FORMAT } from './export'
import { t } from './i18n/index.svelte'
import { parseOverlay } from './overlay/schema'
import { parseScreen } from './screens/schema'
import { call, type Answer } from './settings'

type Fetch = typeof fetch
const browserFetch: Fetch = (input, init) => fetch(input, init)

/** The largest file taken (as the bridge). */
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024
/** The version of the file this dashboard knows. */
export const IMPORT_SCHEMA_VERSION = 1

/** What to import, chosen in the preview. */
export interface ImportChoices {
  settings: boolean
  screens: boolean
  overlay: boolean
  playTime: boolean
  /** The hours typed: `true` those of the file. */
  startHoursFromFile: boolean
  /** Also the sessions that ended before the reset of the total here. */
  beforeReset: boolean
}

export const ALL_PARTS: ImportChoices = { settings: true, screens: true, overlay: true, playTime: true, startHoursFromFile: false, beforeReset: false }

export interface NamedScreen {
  id: string
  name: string
}

export interface PlayMerge {
  newSessions: number
  completed: number
  addedMs: number
  skippedBeforeReset: number
}

/** What an import would do, from the bridge. */
export interface ImportPreview {
  appVersion: string | null
  exportedAtMs: number | null
  settings: { changes: string[]; notImported: string[] } | null
  screens: { added: NamedScreen[]; replaced: NamedScreen[]; kept: NamedScreen[] } | null
  overlay: { default: boolean; changes: boolean } | null
  playTime: {
    sessions: number
    merge: PlayMerge
    totalSeconds: number
    totalAfterSeconds: number
    startHoursFile: number
    startHoursHere: number
    syncFromMs: number | null
    beforeReset: number
  } | null
  ignored: string[]
}

export interface ImportDone {
  screens: number
  playTime: PlayMerge | null
  settings: boolean
}

/** Reads and checks the file's text: the parsed file, or why it is refused. */
export function readImportFile(text: string, size = text.length): { ok: true; file: Record<string, unknown> } | { ok: false; errors: string[] } {
  if (size > MAX_IMPORT_BYTES) return { ok: false, errors: [t('import.tooBig', { max: MAX_IMPORT_BYTES / 1024 / 1024 })] }
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return { ok: false, errors: [t('import.notExport')] }
  }
  if (typeof file !== 'object' || file === null || Array.isArray(file)) return { ok: false, errors: [t('import.notExport')] }
  const top = file as Record<string, unknown>
  if (top.format !== EXPORT_FORMAT) return { ok: false, errors: [t('import.notExport')] }
  const version = top.schemaVersion
  if (typeof version === 'number' && version > IMPORT_SCHEMA_VERSION) return { ok: false, errors: [t('import.newer', { version })] }
  if (version !== IMPORT_SCHEMA_VERSION) return { ok: false, errors: [t('import.notExport')] }
  const errors: string[] = []
  if (top.screens !== undefined && top.screens !== null) {
    if (!Array.isArray(top.screens)) errors.push(t('import.badPart', { part: 'screens' }))
    else
      top.screens.forEach((screen, i) => {
        const parsed = parseScreen(screen)
        if (!parsed.ok) errors.push(...parsed.errors.slice(0, 3).map((error) => t('import.badScreen', { n: i + 1, error })))
      })
  }
  if (top.overlay !== undefined && top.overlay !== null) {
    const parsed = parseOverlay(top.overlay)
    if (!parsed.ok) errors.push(...parsed.errors.slice(0, 3).map((error) => t('import.badOverlay', { error })))
  }
  if (errors.length > 0) return { ok: false, errors: errors.slice(0, 20) }
  return { ok: true, file: top }
}

function post<T>(url: string, body: unknown, fetcher: Fetch): Promise<Answer<T>> {
  return call<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, fetcher)
}

/** What importing `file` would do: nothing is written. */
export function previewImport(file: Record<string, unknown>, choices: ImportChoices, fetcher: Fetch = browserFetch): Promise<Answer<ImportPreview>> {
  return post<ImportPreview>('/api/import/preview', { file, choices }, fetcher)
}

/** Imports `file`, after a backup of the state before. */
export function applyImport(file: Record<string, unknown>, choices: ImportChoices, fetcher: Fetch = browserFetch): Promise<Answer<ImportDone>> {
  return post<ImportDone>('/api/import', { file, choices }, fetcher)
}

/** The date of the backup made before the last import, if one can be put back. */
export async function loadImportBackup(fetcher: Fetch = browserFetch): Promise<number | null> {
  const answer = await call<{ atMs: number | null }>('/api/import/backup', { cache: 'no-store' }, fetcher)
  return answer.ok ? answer.value.atMs : null
}

/** Goes back to the state before the last import. */
export function undoImport(fetcher: Fetch = browserFetch): Promise<Answer<{ undone: boolean }>> {
  return call<{ undone: boolean }>('/api/import/undo', { method: 'POST' }, fetcher)
}
