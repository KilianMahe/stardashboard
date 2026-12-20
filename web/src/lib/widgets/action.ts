// Action widgets: what they need from the bridge, and how they report the outcome.

import { type FieldDef, isOn, stateName } from '../catalog'
import type { ActionStatus, Fields, RawValue } from '../protocol'

/** The part of the bridge client action widgets use. */
export interface ActionPort {
  canTrigger(action: string): boolean
  trigger(action: string): Promise<ActionStatus>
}

const MESSAGES: Record<ActionStatus, string> = {
  ok: 'Envoyé',
  no_game: 'Jeu non connecté',
  not_allowed: 'Action non autorisée par le jeu',
  too_fast: 'Trop rapide',
  unknown_action: 'Action inconnue du jeu',
  map_inactive: 'Indisponible ici',
  rate_limited: 'Trop rapide pour le jeu',
  filtered: 'Bloquée par le jeu pour le moment',
  failed: 'Échec',
}

/** Short French text for the outcome of an action. */
export function actionMessage(status: ActionStatus): string {
  return MESSAGES[status]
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
