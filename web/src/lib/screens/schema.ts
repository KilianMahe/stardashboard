// Screens: a grid of widgets, saved as versioned JSON that players export and import. Every
// imported screen goes through `parseScreen`: unknown keys, unknown widgets, unknown fields and
// anything that is not a plain value are refused.

import * as z from 'zod'
import { de, en, es, fr, it, pt } from 'zod/locales'
import { fieldDef, isFieldId } from '../catalog'
import { SESSION_ENTRIES } from '../session'
import { CONDITIONS, MAX_RULES, MAX_RULE_VALUES, NUMBER_OPS, STATE_OPS, isRule, ruleKind, type Condition } from './when'
import { locale, t, type Lang } from '../i18n/index.svelte'
import { THEME_VARIABLES, isColor } from '../theme'
import { ICON_NAMES } from '../ui/icons'
import { VIEWS, type ViewId } from '../views.svelte'
import { UNITS_REVISION, migrateScreen } from '../units'
import { UNIT_IDS, formatFits } from '../widgets/units'

/** Version of the screen format. Bumped on every incompatible change. */
export const SCHEMA_VERSION = 1

const MAX_GRID = 24
const MAX_WIDGETS = 64

/** A field of the catalog, or one the bridge adds (`sd.*`). */
const fieldId = z
  .string()
  .max(64)
  .refine((id) => isFieldId(id) || /^sd\.[a-z_]+$/.test(id), { error: (iss) => t('screens.unknownField', { id: String(iss.input) }) })

/** A field the player can switch from the dashboard (toggle or cycle). */
const switchId = z.string().refine((id) => ['toggle', 'cycle'].includes(fieldDef(id)?.access.kind ?? ''), {
  error: (iss) => t('screens.notSwitchable', { id: String(iss.input) }),
})

const label = z.string().min(1).max(40)
const icon = z.enum(ICON_NAMES)
const color = z.string().refine(isColor, { error: () => t('screens.hexColor') })
const limits = z.strictObject({ warning: z.number().optional(), danger: z.number().optional(), critical: z.number().optional() })
const range = { min: z.number().optional(), max: z.number().optional() }
const thresholds = { low: limits.optional(), high: limits.optional() }

const themeShape = Object.fromEntries(Object.keys(THEME_VARIABLES).map((name) => [name, color.optional()])) as Record<
  keyof typeof THEME_VARIABLES,
  z.ZodOptional<typeof color>
>
const theme = z.strictObject(themeShape)

/** A condition on the game's data: a number above, below, between, equal or not; a state, text or
 * yes / no among some values or not. */
const rule = z
  .strictObject({
    field: fieldId,
    op: z.enum([...NUMBER_OPS, ...STATE_OPS]),
    value: z.number().optional(),
    to: z.number().optional(),
    values: z.array(z.string().min(1).max(64)).min(1).max(MAX_RULE_VALUES).optional(),
  })
  .superRefine((r, ctx) => {
    const numberOp = (NUMBER_OPS as readonly string[]).includes(r.op)
    const kind = ruleKind(fieldDef(r.field))
    if (numberOp !== (kind === 'number')) ctx.addIssue({ code: 'custom', message: t('screens.ruleOp'), path: ['op'] })
    if (numberOp && (r.value === undefined || (r.op === 'between') !== (r.to !== undefined) || r.values !== undefined)) {
      ctx.addIssue({ code: 'custom', message: t('screens.ruleValue'), path: ['value'] })
    }
    if (!numberOp && (r.values === undefined || r.value !== undefined || r.to !== undefined)) {
      ctx.addIssue({ code: 'custom', message: t('screens.ruleValues'), path: ['values'] })
    }
  })
  .meta({ id: 'DataCondition' })

const contextKey = (c: Condition) => (isRule(c) ? null : c)

const place = {
  x: z.int().min(0).max(MAX_GRID - 1),
  y: z.int().min(0).max(MAX_GRID - 1),
  w: z.int().min(1).max(MAX_GRID),
  h: z.int().min(1).max(MAX_GRID),
  /** Title of the panel around the widget; no panel without it. */
  title: label.optional(),
  tone: z.enum(['accent', 'ok', 'warn', 'danger']).optional(),
  /** Icon before the panel title. */
  icon: icon.optional(),
  /** The panel without its title line: the content takes its room. */
  hideHeader: z.boolean().optional(),
  /**
   * When it shows; always without it. Contexts (quantum jump, on foot, pilot…): one of them. Then
   * conditions on the data: all of them, or at least one with `whenMode: "any"`.
   */
  when: z
    .array(z.union([z.enum(CONDITIONS), rule]))
    .min(1)
    .max(CONDITIONS.length + MAX_RULES)
    .refine(
      (list) => {
        const contexts = list.map(contextKey).filter((c) => c !== null)
        return new Set(contexts).size === contexts.length
      },
      { error: () => t('screens.whenTwice') },
    )
    .refine((list) => list.filter(isRule).length <= MAX_RULES, { error: () => t('screens.tooManyRules', { max: MAX_RULES }) })
    .optional(),
  /** How the conditions on the data add up: all of them (the default) or at least one. */
  whenMode: z.enum(['all', 'any']).optional(),
}

/** How one data is shown: its unit (`auto`: it follows the value) and decimals. Only the text: the
 * thresholds, bounds and conditions stay in the field's own unit. */
const format = z
  .strictObject({
    unit: z.enum(['auto', ...UNIT_IDS]).optional(),
    decimals: z.int().min(0).max(4).optional(),
    /** In `auto`: from how many of each larger unit it is used (1 by default). */
    from: z.partialRecord(z.enum(UNIT_IDS), z.number().positive().max(100_000)).optional(),
  })
  .meta({ id: 'DataFormat' })

const vitalItem = z.strictObject({ field: fieldId, label: label.optional(), icon: icon.optional(), format: format.optional(), ...range, ...thresholds })

/** More data in one widget, after its own `field` (6 in all), side by side or one above the other. */
const moreItem = z.strictObject({ field: fieldId, label: label.optional(), format: format.optional(), ...range, ...thresholds })
const curveSeries = z.strictObject({ field: fieldId, label: label.optional(), color: z.enum(['accent', 'ok', 'warn', 'danger']).optional() })
const direction = z.enum(['horizontal', 'vertical']).optional()
const more = { more: z.array(moreItem).max(5).optional(), direction }

export const widgetSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('vitals'), ...place, items: z.array(vitalItem).min(1).max(6), direction }),
  z.strictObject({ type: z.literal('biometrics'), ...place }),
  z.strictObject({ type: z.literal('ship'), ...place }),
  z.strictObject({ type: z.literal('power'), ...place }),
  z.strictObject({ type: z.literal('journal'), ...place }),
  z.strictObject({ type: z.literal('fuel'), ...place }),
  z.strictObject({ type: z.literal('airdata'), ...place }),
  z.strictObject({ type: z.literal('attitude'), ...place }),
  z.strictObject({ type: z.literal('pilot'), ...place }),
  z.strictObject({ type: z.literal('powercontrols'), ...place }),
  z.strictObject({ type: z.literal('flight'), ...place }),
  z.strictObject({ type: z.literal('helmet'), ...place }),
  z.strictObject({ type: z.literal('defense'), ...place }),
  z.strictObject({ type: z.literal('conditions'), ...place }),
  z.strictObject({ type: z.literal('readout'), ...place, field: fieldId, label: label.optional(), format: format.optional(), symbol: icon.optional(), size: z.enum(['sm', 'md', 'lg']).optional(), precision: z.int().min(0).max(4).optional(), ...thresholds, ...more }),
  z.strictObject({ type: z.literal('bar'), ...place, field: fieldId, label: label.optional(), format: format.optional(), orientation: z.enum(['horizontal', 'vertical']).optional(), ...range, ...thresholds, ...more }),
  z.strictObject({ type: z.literal('ring'), ...place, field: fieldId, label: label.optional(), format: format.optional(), size: z.int().min(48).max(320).optional(), ...range, ...thresholds, ...more }),
  z.strictObject({ type: z.literal('tape'), ...place, field: fieldId, label: label.optional(), step: z.number().positive().optional(), majorEvery: z.int().min(1).max(20).optional(), span: z.number().positive().optional(), side: z.enum(['left', 'right']).optional() }),
  z.strictObject({ type: z.literal('compass'), ...place, field: fieldId.optional() }),
  z.strictObject({ type: z.literal('vario'), ...place, field: fieldId.optional(), range: z.number().positive().optional() }),
  z.strictObject({ type: z.literal('gmeter'), ...place, range: z.number().positive().optional() }),
  z.strictObject({ type: z.literal('lamps'), ...place, preset: z.enum(['annunciators', 'power']).optional(), fields: z.array(fieldId).max(32).optional(), columns: z.int().min(1).max(10).optional() }),
  z.strictObject({ type: z.literal('shields'), ...place }),
  z.strictObject({ type: z.literal('weapons'), ...place }),
  z.strictObject({ type: z.literal('location'), ...place }),
  z.strictObject({ type: z.literal('contract'), ...place }),
  z.strictObject({ type: z.literal('quantum'), ...place }),
  // Shows only during the game's incoming missile warning (in the editors: always).
  z.strictObject({ type: z.literal('missile'), ...place }),
  z.strictObject({ type: z.literal('curve'), ...place, field: fieldId, label: label.optional(), window: z.int().min(5).max(600).optional(), ...range, color: z.enum(['accent', 'ok', 'warn', 'danger']).optional(), more: z.array(curveSeries).max(3).optional() }),
  z.strictObject({
    type: z.literal('session'),
    ...place,
    /** What it shows, in this order; the default set without it. */
    entries: z
      .array(z.enum(SESSION_ENTRIES))
      .min(1)
      .max(SESSION_ENTRIES.length)
      .refine((list) => new Set(list).size === list.length, { error: () => t('screens.sessionTwice') })
      .optional(),
  }),
  z.strictObject({ type: z.literal('switches'), ...place, fields: z.array(switchId).min(1).max(16), labels: z.record(z.string(), label).optional(), columns: z.int().min(1).max(8).optional() }),
  z.strictObject({
    type: z.literal('actions'),
    ...place,
    buttons: z
      .array(
        z.strictObject({
          action: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),
          label,
          tone: z.enum(['accent', 'warn', 'danger']).optional(),
          /** Lights the button while the field is in this state (the game's state name). */
          lit: z.strictObject({ field: fieldId, state: z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/) }).optional(),
        }),
      )
      .min(1)
      .max(16),
    columns: z.int().min(1).max(8).optional(),
  }),
]).superRefine((w, ctx) => {
  // A format only with a unit of the data's own kind (a distance in m, km, Mm, Gm…).
  const loose = w as unknown as { field?: string; format?: object; more?: { field: string; format?: object }[]; items?: { field: string; format?: object }[] }
  const check = (field: string | undefined, f: object | undefined, path: (string | number)[]) => {
    if (f !== undefined && (field === undefined || !formatFits(field, f))) ctx.addIssue({ code: 'custom', message: t('screens.formatUnit', { field: field ?? '' }), path })
  }
  check(loose.field, loose.format, ['format'])
  loose.more?.forEach((item, i) => check(item.field, item.format, ['more', i, 'format']))
  loose.items?.forEach((item, i) => check(item.field, item.format, ['items', i, 'format']))
})

export const screenSchema = z
  .strictObject({
    schemaVersion: z.literal(SCHEMA_VERSION),
    /** Revision of the shown units (ticket 510): left out in older files, converted when read. */
    units: z.literal(UNITS_REVISION).optional(),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/),
    name: label,
    /** The view this screen shows in AUTO. */
    view: z.enum(VIEWS.map((v) => v.id) as [ViewId, ...ViewId[]]).optional(),
    theme: theme.optional(),
    /** The screen's own style (ticket 644); left out: the app's style. An unknown id shows the app's. */
    style: z.string().regex(/^[a-z0-9-]{1,32}$/).optional(),
    grid: z.strictObject({ columns: z.int().min(1).max(MAX_GRID), rows: z.int().min(1).max(MAX_GRID) }),
    widgets: z.array(widgetSchema).max(MAX_WIDGETS),
  })
  .superRefine((screen, ctx) => {
    screen.widgets.forEach((w, i) => {
      if (w.x + w.w > screen.grid.columns || w.y + w.h > screen.grid.rows) {
        ctx.addIssue({ code: 'custom', message: t('screens.outOfGrid'), path: ['widgets', i] })
      }
    })
  })

export type Screen = z.infer<typeof screenSchema>
export type Widget = Screen['widgets'][number]
export type WidgetType = Widget['type']

/** The settings a widget type accepts, besides its type (for the editor). */
export function widgetKeys(type: WidgetType): string[] {
  const option = widgetSchema.options.find((o) => o.shape.type.value === type)
  return option ? Object.keys(option.shape).filter((key) => key !== 'type') : []
}

export type ParseResult = { ok: true; screen: Screen } | { ok: false; errors: string[] }

/** Every text of a value with markup or a control character, by path (`''`: the screen itself). */
export function markup(value: unknown, path = '', depth = 0): string[] {
  const shown = path || t('screens.root')
  if (depth > 8) return [t('screens.tooDeep', { path: shown })]
  if (typeof value === 'string') {
    // eslint-disable-next-line no-control-regex
    return /[<>\u0000-\u001f\u007f]/.test(value) ? [t('screens.markup', { path: shown })] : []
  }
  if (Array.isArray(value)) return value.flatMap((item, i) => markup(item, `${shown}.${i}`, depth + 1))
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => [
      ...(/[<>]/.test(key) ? [t('screens.badKey', { path: shown })] : []),
      ...markup(item, path === '' ? key : `${path}.${key}`, depth + 1),
    ])
  }
  return []
}

/** Zod's own messages in each language (those of the schema above are in the texts). */
const ZOD_LOCALES: Record<Lang, () => { localeError: z.core.$ZodErrorMap }> = { fr, en, es, pt, de, it }
const zodErrors = new Map<Lang, z.core.$ZodErrorMap>()

function zodErrorMap(lang: Lang): z.core.$ZodErrorMap {
  let map = zodErrors.get(lang)
  if (!map) {
    map = ZOD_LOCALES[lang]().localeError
    zodErrors.set(lang, map)
  }
  return map
}

/** Validates a screen (parsed JSON or text): no markup in any text, then the strict schema. */
export function parseScreen(input: unknown): ParseResult {
  let data = input
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input)
    } catch {
      return { ok: false, errors: [t('screens.invalidJson')] }
    }
  }
  const unsafe = markup(data)
  if (unsafe.length > 0) return { ok: false, errors: unsafe.slice(0, 20) }
  data = migrateScreen(data)
  const result = screenSchema.safeParse(data, { error: zodErrorMap(locale.lang) })
  if (result.success) return { ok: true, screen: result.data }
  return {
    ok: false,
    errors: result.error.issues
      .slice(0, 20)
      .map((issue) => t('screens.issue', { path: issue.path.join('.') || t('screens.root'), message: issue.message })),
  }
}

/** The JSON Schema of the screen format, for `schemas/screen.schema.json`. */
export function screenJsonSchema(): object {
  return z.toJSONSchema(screenSchema, { unrepresentable: 'any' })
}
