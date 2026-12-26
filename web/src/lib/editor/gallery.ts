// Ready-made widgets (ticket 506): a widget type already set up with its data, its title and, for
// the alerts, the conditions that show it. Built from the catalog and its documentation: only data
// whose meaning is checked, never data known to stay empty. An added model is a normal widget.

import { t, type Key } from '../i18n/index.svelte'
import { actionName, type ThemeId } from '../dataPicker'
import { WITH_BUTTONS } from '../overlay/schema'
import type { WidgetType } from '../screens/schema'

export interface WidgetModel {
  id: string
  theme: ThemeId
  /** An alert: shown only while something needs the player's eye. */
  alert?: boolean
  w: number
  h: number
  /** The widget, without its place and its title (its name, in the language of the moment). */
  widget: { type: WidgetType } & Record<string, unknown>
}

const below = (field: string, value: number) => ({ field, op: 'below', value })
const above = (field: string, value: number) => ({ field, op: 'above', value })
const is = (field: string, ...values: string[]) => ({ field, op: 'is', values })

export const MODELS: readonly WidgetModel[] = [
  // Alerts.
  { id: 'shieldsLow', theme: 'defense', alert: true, w: 3, h: 1, widget: { type: 'readout', field: 'shields', tone: 'danger', size: 'lg', when: [below('shields', 30)] } },
  { id: 'hullLow', theme: 'defense', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'hull', tone: 'danger', when: [below('hull', 50)] } },
  { id: 'fuelLow', theme: 'flight', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'h2_fuel', tone: 'warn', when: [below('h2_fuel', 25)] } },
  { id: 'quantumFuelLow', theme: 'quantum', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'qt_fuel', tone: 'warn', when: [below('qt_fuel', 25)] } },
  { id: 'hungerLow', theme: 'health', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'hunger', tone: 'warn', when: [below('hunger', 30)] } },
  { id: 'thirstLow', theme: 'health', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'thirst', tone: 'warn', when: [below('thirst', 30)] } },
  { id: 'oxygenLow', theme: 'health', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'oxygen', tone: 'danger', when: [below('oxygen', 50)] } },
  { id: 'healthLow', theme: 'health', alert: true, w: 3, h: 1, widget: { type: 'readout', field: 'health', tone: 'danger', size: 'lg', when: [below('health', 50)] } },
  {
    id: 'shipOverheat',
    theme: 'annunciators',
    alert: true,
    w: 3,
    h: 1,
    widget: { type: 'lamps', fields: ['ann_cool'], tone: 'danger', when: [is('ann_cool', 'MINOR_FLASHING', 'MINOR_ON', 'MAJOR_FLASHING', 'MAJOR_ON')] },
  },
  {
    id: 'bodyTemperature',
    theme: 'health',
    alert: true,
    w: 3,
    h: 1,
    widget: { type: 'readout', field: 'body_temp', tone: 'warn', when: [above('body_temp', 38), below('body_temp', 35.5)], whenMode: 'any' },
  },
  { id: 'missile', theme: 'defense', alert: true, w: 3, h: 1, widget: { type: 'missile' } },
  { id: 'boostActive', theme: 'flight', alert: true, w: 3, h: 1, widget: { type: 'bar', field: 'boost_reserves', when: [is('boost_engaged', 'true')] } },
  // Readings.
  { id: 'speedAltitude', theme: 'flight', w: 3, h: 1, widget: { type: 'readout', field: 'speed', more: [{ field: 'alt' }] } },
  // In a ship, in an atmosphere: the bridge's debounced environment, so the edge of an atmosphere does not flicker.
  { id: 'altitudeAtmosphere', theme: 'flight', w: 3, h: 1, widget: { type: 'readout', field: 'alt', size: 'lg', format: { unit: 'auto' }, when: ['atmosphere'] } },
  {
    id: 'landing',
    theme: 'flight',
    w: 3,
    h: 1,
    widget: { type: 'readout', field: 'radar_alt', more: [{ field: 'vsi' }], when: [is('is_landed', 'false'), below('radar_alt', 200)] },
  },
  { id: 'gForce', theme: 'flight', w: 2, h: 1, widget: { type: 'gmeter' } },
  { id: 'quantumJump', theme: 'quantum', w: 3, h: 1, widget: { type: 'readout', field: 'qt_state', more: [{ field: 'qt_fuel' }], when: ['quantum'] } },
  { id: 'quantumCard', theme: 'quantum', w: 3, h: 2, widget: { type: 'quantum', when: ['quantum'] } },
  { id: 'quantumProgress', theme: 'quantum', w: 3, h: 2, widget: { type: 'bar', field: 'qt_dist', more: [{ field: 'qt_eta' }], direction: 'vertical', when: ['quantum'] } },
  { id: 'vitals', theme: 'health', w: 4, h: 1, widget: { type: 'vitals', items: [{ field: 'health' }, { field: 'oxygen' }, { field: 'hunger' }, { field: 'thirst' }] } },
  { id: 'surroundings', theme: 'environment', w: 3, h: 1, widget: { type: 'readout', field: 'ext_temp', more: [{ field: 'gravity' }] } },
  { id: 'playTime', theme: 'session', w: 3, h: 1, widget: { type: 'readout', field: 'sd.play_total', more: [{ field: 'sd.play_session' }] } },
  { id: 'network', theme: 'performance', w: 3, h: 1, widget: { type: 'readout', field: 'ping', more: [{ field: 'server_fps' }] } },
  { id: 'framerate', theme: 'performance', w: 4, h: 2, widget: { type: 'curve', field: 'fps' } },
  // With buttons: screens only.
  { id: 'landingSwitches', theme: 'flight', w: 3, h: 1, widget: { type: 'switches', fields: ['gear', 'vtol', 'lights'] } },
  {
    id: 'atc',
    theme: 'flight',
    w: 4,
    h: 1,
    widget: { type: 'actions', buttons: [{ action: 'v_atc_request' }, { action: 'v_atc_loading_area_request' }] },
  },
]

/** The models an overlay can hold: none with buttons, the overlay is read only. */
export const OVERLAY_MODELS: readonly WidgetModel[] = MODELS.filter((model) => !WITH_BUTTONS.has(model.widget.type))

export function modelName(model: WidgetModel): string {
  return t(`gallery.${model.id}.name` as Key)
}

export function modelDescription(model: WidgetModel): string {
  return t(`gallery.${model.id}.desc` as Key)
}

/** The settings of a new widget made from a model, with its name as title. */
export function modelSettings(model: WidgetModel): Record<string, unknown> {
  const widget = structuredClone(model.widget)
  // Buttons are named after their action, in the language of the moment.
  if (Array.isArray(widget.buttons)) {
    widget.buttons = (widget.buttons as { action: string; label?: string }[]).map((b) => ({ ...b, label: b.label ?? actionName(b.action).slice(0, 40) }))
  }
  return { ...widget, title: modelName(model) }
}
