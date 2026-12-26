// When a widget shows: always (no condition), or only during a quantum jump or in some contexts
// (on foot, pilot, crew / turret, operator / mining), and on the game's data: a value above or
// below a limit, a state among some. The same rule for the screens and the overlay. A hidden
// widget keeps its place: the others do not move. A condition only shows or hides a widget: it
// never triggers a game action.

import { fieldDef, isOn, numeric, stateName, type FieldDef } from '../catalog'
import type { Fields } from '../protocol'
import { t } from '../i18n/index.svelte'
import { VIEWS, isViewId, type ViewId } from '../views.svelte'

export const CONDITIONS = ['quantum', 'atmosphere', 'on_foot', 'pilot', 'crew', 'mining'] as const
export type Context = (typeof CONDITIONS)[number]

/** Operators on numbers (in the unit shown) and on states, texts and yes / no. */
export const NUMBER_OPS = ['above', 'below', 'between', 'equal', 'notEqual'] as const
export const STATE_OPS = ['is', 'isNot'] as const
export type RuleOp = (typeof NUMBER_OPS)[number] | (typeof STATE_OPS)[number]

/** A condition on a field: `value` (and `to` for between) for numbers, `values` for states. */
export interface Rule {
  field: string
  op: RuleOp
  value?: number
  to?: number
  values?: string[]
}

/** One entry of a widget's `when`: a context (or the quantum jump), or a condition on the data. */
export type Condition = Context | Rule

/** Most conditions on the data a widget holds, and values a condition lists. */
export const MAX_RULES = 8
export const MAX_RULE_VALUES = 16

export const isRule = (c: Condition): c is Rule => typeof c === 'object' && c !== null

/** How a field is compared: as a number, or by its state, text or yes / no. */
export function ruleKind(def: FieldDef | undefined): 'number' | 'state' {
  if (!def) return 'number'
  if (def.shape === 'number' || def.shape === 'gauge' || def.kind === 'count') return 'number'
  return 'state'
}

/** The states a field can take when the catalog knows them (yes / no for booleans), else `null`. */
export function ruleChoices(def: FieldDef | undefined): string[] | null {
  if (!def) return null
  if (def.shape === 'bool' || def.shape === 'availability' || def.kind === 'bool') return ['true', 'false']
  if (def.states && def.states.length > 0) return def.states.filter((s) => s.name !== 'UNSPECIFIED').map((s) => s.name)
  return null
}

/** The field's value as a condition reads it: a number in the unit shown, a state name, `true` /
 * `false`, a text; `null` when the field is absent (then no condition on it is met). */
export function ruleValue(fields: Fields, id: string): number | string | null {
  const field = fields[id]
  if (field === undefined || field.value === null || field.value === undefined) return null
  const def = fieldDef(id)
  if (ruleKind(def) === 'number') return numeric(def, field.value)
  const value = field.value
  if (typeof value === 'boolean' || (typeof value === 'object' && 'active' in value)) return isOn(value) ? 'true' : 'false'
  const state = stateName(value)
  if (state !== null) return state
  if (typeof value === 'string') return value
  return field.text || null
}

/** Whether a condition on the data is met now. Absent data: never. */
export function ruleMet(rule: Rule, fields: Fields): boolean {
  const value = ruleValue(fields, rule.field)
  if (value === null) return false
  if (typeof value === 'number') {
    const precision = fieldDef(rule.field)?.precision ?? 0
    const shown = Number(value.toFixed(Math.min(precision, 6)))
    const a = rule.value
    if (a === undefined) return false
    switch (rule.op) {
      case 'above':
        return value > a
      case 'below':
        return value < a
      case 'between':
        return rule.to !== undefined && value >= Math.min(a, rule.to) && value <= Math.max(a, rule.to)
      case 'equal':
        return shown === a
      case 'notEqual':
        return shown !== a
      default:
        return false
    }
  }
  const values = (rule.values ?? []).map((v) => v.toLowerCase())
  const has = values.includes(value.toLowerCase())
  if (rule.op === 'is') return has
  if (rule.op === 'isNot') return values.length > 0 && !has
  return false
}

/** Whether a widget's conditions on the data are met: all of them, or at least one. */
export function rulesMet(rules: readonly Rule[], mode: 'all' | 'any' | undefined, fields: Fields): boolean {
  if (rules.length === 0) return true
  return mode === 'any' ? rules.some((r) => ruleMet(r, fields)) : rules.every((r) => ruleMet(r, fields))
}

/**
 * Keeps a widget's answer on the data steady around a limit: a change must last `showMs` to show
 * it and `hideMs` to hide it, so a value that wavers does not make it blink. The first answer
 * counts at once.
 */
export class RuleHold {
  private readonly state = new Map<string, { shown: boolean; pending: { want: boolean; since: number } | null }>()

  constructor(
    private readonly showMs = 500,
    private readonly hideMs = 1500,
  ) {}

  update(key: string, want: boolean, now: number): boolean {
    const entry = this.state.get(key)
    if (!entry) {
      this.state.set(key, { shown: want, pending: null })
      return want
    }
    if (want === entry.shown) {
      entry.pending = null
      return entry.shown
    }
    if (entry.pending?.want !== want) entry.pending = { want, since: now }
    if (now - entry.pending.since >= (want ? this.showMs : this.hideMs)) {
      entry.shown = want
      entry.pending = null
    }
    return entry.shown
  }

  /** Whether an answer is waiting for its delay (the caller looks again a little later). */
  waiting(): boolean {
    return [...this.state.values()].some((e) => e.pending !== null)
  }
}

/** What the conditions look at: the context the bridge detects, and the quantum drive. */
export interface Situation {
  view: ViewId | null
  /** The ship aligns or travels in quantum. */
  quantum: boolean
  /** In a ship, in an atmosphere: the bridge's `sd.environment`, from the air density at the ship
   * and debounced (3 s) so that the edge of an atmosphere does not flicker. */
  atmosphere?: boolean
  /** The game's incoming missile warning is on. */
  missile?: boolean
}

/** The incoming missile warning (`ann_misl`): `null` when off, else how strong and whether it flashes. */
export function missileWarning(fields: Fields): { level: 'minor' | 'major'; flashing: boolean } | null {
  const state = stateName(fields.ann_misl?.value) ?? ''
  const match = /^(MINOR|MAJOR)_(FLASHING|ON)$/.exec(state)
  if (!match) return null
  return { level: match[1] === 'MAJOR' ? 'major' : 'minor', flashing: match[2] === 'FLASHING' }
}

const QUANTUM = new Set(['ALIGNING', 'TRAVELING'])

export function situation(fields: Fields): Situation {
  const view = fields['sd.view']?.value
  return {
    view: isViewId(view) ? view : null,
    quantum: QUANTUM.has(stateName(fields.qt_state?.value) ?? ''),
    // The bridge says nothing about the atmosphere on foot; checked again so that a stale value does not count.
    atmosphere: isViewId(view) && view !== 'on_foot' && fields['sd.environment']?.value === 'atmosphere',
    missile: missileWarning(fields) !== null,
  }
}

/** Widgets that show only during a warning of the game, whatever their conditions. */
const ALERT_ONLY: Record<string, keyof Situation> = { missile: 'missile' }

/** What a widget's conditions on the data are checked against; left out, they are not checked (the
 * editors: a widget always shows there). `hold` steadies the answer by `key`. */
export interface DataCheck {
  fields: Fields
  hold?: RuleHold
  key?: string
  at?: number
}

/** A widget's settings that say when it shows. */
export interface Shown {
  type: string
  when?: readonly Condition[]
  whenMode?: 'all' | 'any'
}

/**
 * Whether a widget shows now: its own alert if it has one, one of its contexts if it has some, and
 * its conditions on the data (all of them, or at least one with `whenMode: 'any'`).
 */
export function widgetShown(widget: Shown, now: Situation, data?: DataCheck): boolean {
  const alert = ALERT_ONLY[widget.type]
  if (alert && !now[alert]) return false
  if (!conditionMet(widget.when, now)) return false
  if (!data) return true
  const rules = (widget.when ?? []).filter(isRule)
  if (rules.length === 0) return true
  const want = rulesMet(rules, widget.whenMode, data.fields)
  return data.hold && data.key !== undefined ? data.hold.update(data.key, want, data.at ?? Date.now()) : want
}

/** In the editors: the alert a widget waits for, if any. */
export function alertLabel(type: string): string | null {
  return ALERT_ONLY[type] === 'missile' ? t('when.missile') : null
}

/** A context in words: « En quantum », « En atmosphère », a view's name. */
export function contextLabel(condition: Context): string {
  if (condition === 'quantum') return t('when.quantum')
  if (condition === 'atmosphere') return t('when.atmosphere')
  return VIEWS.find((v) => v.id === condition)?.label ?? condition
}

/** Whether a widget's contexts allow it now: one of them is met, or it has none. The conditions on
 * the data are checked apart (`rulesMet`). */
export function conditionMet(when: readonly Condition[] | undefined, now: Situation): boolean {
  const contexts = (when ?? []).filter((c): c is Context => !isRule(c))
  if (contexts.length === 0) return true
  return contexts.some((condition) => (condition === 'quantum' ? now.quantum : condition === 'atmosphere' ? now.atmosphere === true : now.view === condition))
}

const OP_SIGNS: Record<Exclude<RuleOp, 'between'>, string> = { above: '>', below: '<', equal: '=', notEqual: '≠', is: '=', isNot: '≠' }

/** A state, yes / no or text as the player reads it. */
export function choiceLabel(value: string): string {
  if (value === 'true') return t('when.yes')
  if (value === 'false') return t('when.no')
  return value
}

/** A condition on the data in words: « Boucliers < 30 », « Train = DEPLOYED | DEPLOYING ». */
export function ruleLabel(rule: Rule): string {
  const def = fieldDef(rule.field)
  const name = def?.longLabel ?? rule.field
  if (rule.op === 'between') return `${name} ${rule.value ?? '?'}…${rule.to ?? '?'}`
  if (rule.op === 'is' || rule.op === 'isNot') return `${name} ${OP_SIGNS[rule.op]} ${(rule.values ?? []).map(choiceLabel).join(' | ')}`
  return `${name} ${OP_SIGNS[rule.op]} ${rule.value ?? '?'}`
}

/** The conditions in words, for the editor's badge (`null`: always). */
export function conditionLabel(when: readonly Condition[] | undefined, mode?: 'all' | 'any'): string | null {
  if (!when || when.length === 0) return null
  const contexts = when.filter((c): c is Context => !isRule(c))
  const rules = when.filter(isRule)
  const parts = contexts.map(contextLabel)
  if (rules.length > 0) parts.push(rules.map(ruleLabel).join(mode === 'any' ? ` ${t('when.or')} ` : ` ${t('when.and')} `))
  return parts.join(' · ')
}
