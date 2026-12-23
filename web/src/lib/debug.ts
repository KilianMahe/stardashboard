// Rows of the debug page: every catalog field, plus fields the bridge sent that the catalog lacks.

import { FIELDS, englishName } from './catalog'
import { fold } from './dataPicker'
import { t } from './i18n/index.svelte'
import type { Fields, RawValue } from './protocol'

export interface DebugRow {
  id: string
  label: string
  longLabel: string
  unit: string
  /** Proto path, or the name of the SDK extractor. */
  source: string
  /** `toggle` / `cycle` when the field drives a game action. */
  action: string
  received: boolean
  raw: string
  text: string
}

/** The raw value as compact JSON, `—` when there is none. */
export function rawText(value: RawValue | undefined): string {
  return value === undefined ? '—' : JSON.stringify(value)
}

/** One row per catalog field, then one per extra field (`sd.*`), filtered by `query`. */
export function debugRows(fields: Fields, query = ''): DebugRow[] {
  const rows: DebugRow[] = FIELDS.map((def) => {
    const field = fields[def.id]
    return {
      id: def.id,
      label: def.label,
      longLabel: def.longLabel,
      unit: def.unit ?? '',
      source: def.path ?? `extract:${def.extract}`,
      action: def.access.kind === 'toggle' ? def.access.action : def.access.kind === 'cycle' ? `${def.access.forward} / ${def.access.back}` : '',
      received: field !== undefined,
      raw: rawText(field?.value),
      text: field?.text ?? '',
    }
  })
  const known = new Set(rows.map((row) => row.id))
  for (const [id, field] of Object.entries(fields).sort(([a], [b]) => a.localeCompare(b))) {
    if (known.has(id)) continue
    rows.push({
      id,
      label: '',
      longLabel: t('debug.bridgeField'),
      unit: '',
      source: 'sd-bridge',
      action: '',
      received: true,
      raw: rawText(field.value),
      text: field.text,
    })
  }
  const needle = fold(query.trim())
  if (needle === '') return rows
  return rows.filter((row) =>
    [row.id, row.label, row.longLabel, englishName(row.id) ?? '', row.source].some((part) => fold(part).includes(needle)),
  )
}
