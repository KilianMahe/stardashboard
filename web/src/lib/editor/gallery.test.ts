import { describe, expect, it } from 'vitest'
import { fieldDef } from '../catalog'
import { ACTION_DESCRIPTIONS, FIELD_DESCRIPTIONS } from '../dataDoc.descriptions'
import { KNOWN_ACTIONS, THEMES } from '../dataPicker'
import { textIn, type Key } from '../i18n/index.svelte'
import { parseOverlay } from '../overlay/schema'
import { parseScreen } from '../screens/schema'
import { MODELS, OVERLAY_MODELS, modelSettings } from './gallery'

/** Data known to stay empty in the game for now. */
const EMPTY = ['qt_dest']

function fieldsOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(fieldsOf)
  if (value === null || typeof value !== 'object') return []
  const object = value as Record<string, unknown>
  const own = typeof object.field === 'string' ? [object.field] : []
  const listed = Array.isArray(object.fields) ? (object.fields as string[]) : []
  return [...own, ...listed, ...Object.values(object).flatMap(fieldsOf)]
}

describe('ready-made widgets', () => {
  it('holds about twenty models with unique names, in known themes', () => {
    expect(MODELS.length).toBeGreaterThanOrEqual(20)
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length)
    for (const model of MODELS) expect(THEMES, model.id).toContain(model.theme)
    expect(MODELS.filter((m) => m.alert).length).toBeGreaterThanOrEqual(8)
  })

  it('is named and described in the six languages', () => {
    for (const lang of ['fr', 'en', 'es', 'pt', 'de', 'it'] as const) {
      for (const model of MODELS) {
        for (const part of ['name', 'desc']) {
          const key = `gallery.${model.id}.${part}` as Key
          expect(textIn(lang, key), `${lang} ${key}`).not.toBe(key)
        }
        expect(textIn(lang, `gallery.${model.id}.name` as Key).length, model.id).toBeLessThanOrEqual(40)
      }
    }
  })

  it('uses checked data only, never data known to stay empty, and known actions', () => {
    for (const model of MODELS) {
      for (const id of fieldsOf(model.widget)) {
        expect(fieldDef(id), `${model.id}: ${id}`).toBeTruthy()
        expect(FIELD_DESCRIPTIONS[id]?.unsure, `${model.id}: ${id}`).toBeFalsy()
        expect(EMPTY, `${model.id}: ${id}`).not.toContain(id)
      }
      for (const button of (model.widget.buttons as { action: string }[] | undefined) ?? []) {
        expect(KNOWN_ACTIONS).toContain(button.action)
        expect(ACTION_DESCRIPTIONS[button.action]?.unsure).toBeFalsy()
      }
    }
    // The quantum card no longer shows the destination (ticket 477): offered, during a jump only.
    expect(MODELS.find((m) => m.widget.type === 'quantum')?.widget.when).toEqual(['quantum'])
  })

  it('makes valid widgets for a screen, and for the overlay without the buttons', () => {
    const widgets = MODELS.map((model, i) => ({ ...modelSettings(model), x: 0, y: i, w: Math.min(model.w, 12), h: 1 }))
    const screen = parseScreen({ schemaVersion: 1, id: 'gallery', name: 'Gallery', grid: { columns: 12, rows: 24 }, widgets: widgets.slice(0, 24) })
    expect(screen.ok ? [] : screen.errors).toEqual([])
    const rest = parseScreen({ schemaVersion: 1, id: 'gallery2', name: 'Gallery', grid: { columns: 12, rows: 24 }, widgets: widgets.slice(24).map((w, i) => ({ ...w, y: i })) })
    expect(rest.ok ? [] : rest.errors).toEqual([])
    expect(OVERLAY_MODELS.length).toBeLessThan(MODELS.length)
    const overlay = parseOverlay({
      schemaVersion: 1,
      name: 'Gallery',
      hideWhenDisconnected: false,
      items: OVERLAY_MODELS.map((model) => ({ widget: { ...modelSettings(model), x: 0, y: 0, w: 1, h: 1 }, x: 0, y: 0, w: 20, h: 10, opacity: 1, show: [] })),
    })
    expect(overlay.ok ? [] : overlay.errors).toEqual([])
  })
})
