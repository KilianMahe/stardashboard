// Action widgets: what they need from the bridge, and how they report the outcome.

import { type FieldDef, isOn, stateName } from '../catalog'
import { type Key, t } from '../i18n/index.svelte'
import type { ActionStatus, Fields, RawValue } from '../protocol'

/** The part of the bridge client action widgets use. */
export interface ActionPort {
  canTrigger(action: string): boolean
  trigger(action: string): Promise<ActionStatus>
}

/** What the player should know before clicking: the game accepts the action, but acts only there. */
const HINTS: Record<string, Key> = {
  v_atc_request: 'widgets.action.hint.atc',
  v_atc_loading_area_request: 'widgets.action.hint.atc',
}

/** Hint shown in the tooltip of an action's button, if any, in the current language. */
export function actionHint(action: string): string | null {
  const key = HINTS[action]
  return key ? t(key) : null
}

/** Short text for the outcome of an action, in the current language. */
export function actionMessage(status: ActionStatus): string {
  return t(`widgets.action.status.${status}` as Key)
}

/** Enum states that mean "on" for a switch: deployed gear, open doors, locked doors… */
const ON_STATES = new Set(['DEPLOYED', 'DEPLOYING', 'OPENED', 'LOCKED', 'ON', 'ENABLED'])

export interface SwitchState {
  /** Lit, unlit, or `null` while the game has not sent the field. */
  on: boolean | null
  /** `false` when the game says the setting does not exist on this vehicle. */
  available: boolean
}

/** What a switch shows for a field's value. */
export function switchState(def: FieldDef | undefined, value: RawValue | undefined): SwitchState {
  if (value === undefined || value === null) return { on: null, available: true }
  const available = !(typeof value === 'object' && 'enabled' in value && !value.enabled)
  const name = stateName(value)
  const raw = name === null ? isOn(value) : ON_STATES.has(name)
  const access = def?.access
  return { on: access?.kind === 'toggle' && access.invert ? !raw : raw, available }
}

/** Whether a button lit by a field's state is on: `null` (no LED) while the field is absent. */
export function litState(fields: Fields, lit: { field: string; state: string }): boolean | null {
  const field = fields[lit.field]
  return field === undefined ? null : stateName(field.value) === lit.state
}
