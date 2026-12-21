// Export and import of screens as `.json` files. An imported file is read as text, never run:
// size limit, JSON only, no markup in any text, migration from an older `schemaVersion`, then the
// strict schema. Errors are in the language of the interface and name the widget concerned.

import { presetLabel, uniqueId } from '../editor/model'
import { t } from '../i18n/index.svelte'
import { SCHEMA_VERSION, markup, parseScreen, type Screen } from './schema'

/** Largest screen file accepted (the bridge has the same limit). */
export const MAX_FILE_BYTES = 64 * 1024

/** A step from one version of the format to the next: `MIGRATIONS[n]` turns version n into n + 1. */
export type Migration = (screen: Record<string, unknown>) => Record<string, unknown>

/** No older version yet: version 1 is the first published format. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {}

export type ImportResult = { ok: true; screen: Screen; renamed: boolean; migrated: boolean } | { ok: false; errors: string[] }

/** Brings a screen to the current version of the format. */
export function migrate(
  data: Record<string, unknown>,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  current = SCHEMA_VERSION,
): { ok: true; screen: Record<string, unknown>; migrated: boolean } | { ok: false; error: string } {
  const version = data.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: t('screens.version.missing') }
  }
  if (version > current) {
    return { ok: false, error: t('screens.version.newer', { version, current }) }
  }
  let screen = data
  for (let v = version; v < current; v++) {
    const step = migrations[v]
    if (!step) return { ok: false, error: t('screens.version.dropped', { version: v }) }
    screen = { ...step(screen), schemaVersion: v + 1 }
  }
  return { ok: true, screen, migrated: version < current }
}

/** `widgets.3.field : …` becomes `Widget 4 (Jauge barre), field : …` (`: ` without a space in English…). */
function readable(error: string, data: Record<string, unknown>): string {
  const match = /^widgets\.(\d+)(\.(.+?))? ?: (.*)$/.exec(error)
  if (!match) return error
  const widgets = Array.isArray(data.widgets) ? data.widgets : []
  const type = (widgets[Number(match[1])] as { type?: unknown } | undefined)?.type
  const label = typeof type === 'string' ? presetLabel(type) : 'widget'
  return t('screens.widgetError', { n: Number(match[1]) + 1, type: label, detail: match[3] ? `, ${match[3]}` : '', message: match[4] })
}

/**
 * Reads an imported file. `taken`: the identifiers in use; an imported screen that would take
 * one gets a new identifier, so an import never replaces a screen.
 */
export function importScreen(text: string, taken: Iterable<string>): ImportResult {
  if (new Blob([text]).size > MAX_FILE_BYTES) return { ok: false, errors: [t('screens.fileTooBig', { kib: MAX_FILE_BYTES / 1024 })] }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, errors: [t('screens.notJson')] }
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errors: [t('screens.notObject')] }
  }
  const record = data as Record<string, unknown>
  const unsafe = markup(record)
  if (unsafe.length > 0) return { ok: false, errors: unsafe.slice(0, 20) }
  const migrated = migrate(record)
  if (!migrated.ok) return { ok: false, errors: [migrated.error] }
  const parsed = parseScreen(migrated.screen)
  if (!parsed.ok) return { ok: false, errors: parsed.errors.map((e) => readable(e, migrated.screen)) }
  const used = new Set(taken)
  const renamed = used.has(parsed.screen.id)
  const screen = renamed ? { ...parsed.screen, id: uniqueId(parsed.screen.name, used) } : parsed.screen
  return { ok: true, screen, renamed, migrated: migrated.migrated }
}

/** The text of an exported screen: indented JSON, the current format. */
export function exportScreen(screen: Screen): string {
  return `${JSON.stringify(screen, null, 2)}\n`
}

/** File name of an exported screen. */
export function exportName(screen: Screen): string {
  return `stardashboard-${screen.id}.json`
}
