// Export of the player's data (ticket 489): one versioned JSON file made by the bridge, saved by
// the browser. It never holds the passphrase.

import { call, type Answer } from './settings'

type Fetch = typeof fetch

/** What the file says it is. */
export const EXPORT_FORMAT = 'stardashboard-export'

/** The exported file, as the bridge makes it (only what the dashboard reads here). */
export interface ExportFile {
  format: typeof EXPORT_FORMAT
  schemaVersion: number
  appVersion: string
  exportedAtMs: number
  screens: unknown[]
  playTime: { sessions: unknown[] } | null
}

/** Asks the bridge for the file (from this PC only). */
export function fetchExport(fetcher: Fetch = (input, init) => fetch(input, init)): Promise<Answer<ExportFile>> {
  return call<ExportFile>('/api/export', { method: 'POST' }, fetcher)
}

/** Name of the file: `stardashboard-data-YYYY-MM-DD.json`, the local day. */
export function exportFileName(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `stardashboard-data-${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}.json`
}

/** The file's text: indented, so that a person can read it. */
export function exportText(file: ExportFile): string {
  return `${JSON.stringify(file, null, 2)}\n`
}
