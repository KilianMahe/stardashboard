// What the assistant (MCP) learns about the data, the actions and the rules of the dashboard
// (ticket 508), made from the same catalog, descriptions and rules as the documentation and the
// editor. The bridge serves these files as they are; a test fails when they are out of date
// (`pnpm docs:data` writes them again). Static descriptions only: never a value nor the current view.

import { FIELDS, englishName, type FieldDef } from './catalog'
import { ACTION_DESCRIPTIONS, FIELD_DESCRIPTIONS } from './dataDoc.descriptions'
import { actionNameIn, nameIn, themeTitle, typeOf } from './dataDoc'
import { KNOWN_ACTIONS, THEMES, actionTheme, fieldOfAction, fold, themeOf } from './dataPicker'
import { textIn, type Key } from './i18n/index.svelte'
import { CONDITIONS, MAX_RULES, MAX_RULE_VALUES, NUMBER_OPS, STATE_OPS, ruleChoices, ruleKind } from './screens/when'
import { PRESETS } from './editor/model'
import { MODELS } from './editor/gallery'
import { STYLES } from './styles'
import { WITH_BUTTONS } from './overlay/schema'
import { VIEWS } from './views.svelte'
import { fieldFormats } from './widgets/units'

const both = (key: Key) => ({ fr: textIn('fr', key), en: textIn('en', key) })

function unitOf(def: FieldDef): string | undefined {
  // The bridge's video memory is named in the language of the interface: given in English here.
  return def.id === 'sd.vram' ? textIn('en', 'units.gb') : def.unit
}

/** What a number may be, in the unit shown (the conditions compare in that unit too). */
function rangeOf(def: FieldDef): Record<string, unknown> | undefined {
  if (def.shape === 'gauge') return { min: 0, max: 'given by the game with the value' }
  if (def.kind === 'ratio01') return def.multiply === 100 ? { min: 0, max: 100 } : { min: 0, max: 1 }
  return undefined
}

/** The display units a data may have (widget "format"), when it has others than its own. */
function formatsOf(id: string): Record<string, unknown> | undefined {
  const f = fieldFormats(id)
  return f ? { units: f.auto ? ['auto', ...f.units] : [...f.units], default: f.defaultUnit } : undefined
}

/** The data catalog, for `list_data`. */
export function mcpData(): Record<string, unknown>[] {
  return FIELDS.map((def) => {
    const described = FIELD_DESCRIPTIONS[def.id]
    const theme = themeOf(def)
    const states = def.shape === 'enum' || def.shape === 'bool' || def.shape === 'availability' ? ruleChoices(def) : null
    const entry: Record<string, unknown> = {
      id: def.id,
      name: { fr: nameIn('fr', def), en: nameIn('en', def) },
      theme,
      type: typeOf('en', def).replace(/ \(.*\)$/, ''),
      unit: unitOf(def),
      formats: formatsOf(def.id),
      range: rangeOf(def),
      states: states ?? undefined,
      low: def.low,
      high: def.high,
      condition: ruleKind(def) === 'number' ? 'number' : 'state',
      description: described ? { fr: described.fr, en: described.en } : undefined,
      unsure: described?.unsure ? true : undefined,
      source: def.id.startsWith('sd.') ? 'bridge' : 'game',
      search: fold([nameIn('fr', def), nameIn('en', def), englishName(def.id) ?? '', def.id, def.label, unitOf(def) ?? ''].join(' ')),
    }
    return Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined))
  })
}

/** The actions catalog, for `list_actions`. */
export function mcpActions(): Record<string, unknown>[] {
  return KNOWN_ACTIONS.map((action) => {
    const def = fieldOfAction(action)
    const described = ACTION_DESCRIPTIONS[action]
    const entry: Record<string, unknown> = {
      action,
      name: { fr: actionNameIn('fr', action), en: actionNameIn('en', action) },
      theme: actionTheme(action),
      field: def?.id,
      description: described ? { fr: described.fr, en: described.en } : undefined,
      unsure: described?.unsure ? true : undefined,
      search: fold([actionNameIn('fr', action), actionNameIn('en', action), action].join(' ')),
    }
    return Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined))
  })
}

/** The ready-made widgets of the editors' gallery, for `list_widget_models`. */
export function mcpModels(): Record<string, unknown>[] {
  return MODELS.map((model) => ({
    id: model.id,
    name: both(`gallery.${model.id}.name` as Key),
    description: both(`gallery.${model.id}.desc` as Key),
    theme: model.theme,
    alert: model.alert === true,
    onOverlay: !WITH_BUTTONS.has(model.widget.type),
    size: { w: model.w, h: model.h },
    // Buttons carry their action's name (in English here; the editor names them in the player's language).
    widget: Array.isArray(model.widget.buttons)
      ? { ...model.widget, buttons: (model.widget.buttons as { action: string }[]).map((b) => ({ label: actionNameIn('en', b.action).slice(0, 40), ...b })) }
      : model.widget,
  }))
}

/** A complete screen, valid like `save_screen` wants it (checked by a test). */
export const EXAMPLE_SCREEN = {
  schemaVersion: 1,
  id: 'my-pilot',
  name: 'My pilot screen',
  view: 'pilot',
  grid: { columns: 12, rows: 8 },
  widgets: [
    { type: 'ship', x: 0, y: 0, w: 12, h: 1 },
    { type: 'airdata', x: 0, y: 1, w: 3, h: 2, title: 'Flight' },
    { type: 'attitude', x: 3, y: 1, w: 3, h: 2, title: 'Attitude' },
    { type: 'shields', x: 6, y: 1, w: 3, h: 2, title: 'Shields' },
    { type: 'fuel', x: 9, y: 1, w: 3, h: 2, title: 'Fuel' },
    { type: 'quantum', x: 0, y: 3, w: 4, h: 2, title: 'Quantum', when: ['quantum'] },
    { type: 'bar', x: 4, y: 3, w: 4, h: 1, field: 'h2_fuel', title: 'Low hydrogen', when: [{ field: 'h2_fuel', op: 'below', value: 30 }] },
    {
      type: 'readout',
      x: 8,
      y: 3,
      w: 4,
      h: 1,
      field: 'shields',
      title: 'Shields under attack',
      when: [
        { field: 'shields', op: 'below', value: 50 },
        { field: 'is_landed', op: 'is', values: ['false'] },
      ],
      whenMode: 'all',
    },
    { type: 'missile', x: 4, y: 4, w: 4, h: 1 },
    { type: 'switches', x: 0, y: 5, w: 6, h: 1, fields: ['gear', 'vtol', 'lights'] },
    { type: 'curve', x: 6, y: 5, w: 6, h: 3, field: 'speed', title: 'Speed' },
  ],
}

/** A complete overlay layout, valid like `save_overlay` wants it (checked by a test). */
export const EXAMPLE_OVERLAY = {
  schemaVersion: 1,
  name: 'My overlay',
  hideWhenDisconnected: true,
  items: [
    { widget: { type: 'vitals', x: 0, y: 0, w: 4, h: 1, items: [{ field: 'health' }, { field: 'oxygen' }] }, x: 1, y: 88, w: 24, h: 8, opacity: 0.85, show: ['on_foot'] },
    { widget: { type: 'readout', x: 0, y: 0, w: 2, h: 1, field: 'speed', title: 'Speed' }, x: 40, y: 2, w: 10, h: 6, opacity: 0.8, show: ['pilot'] },
    {
      widget: { type: 'bar', x: 0, y: 0, w: 3, h: 1, field: 'qt_fuel', title: 'Quantum fuel', when: ['quantum', { field: 'qt_fuel', op: 'below', value: 30 }] },
      x: 75,
      y: 2,
      w: 20,
      h: 6,
      opacity: 0.9,
      scale: 1.2,
      show: [],
    },
    { widget: { type: 'missile', x: 0, y: 0, w: 3, h: 1 }, x: 38, y: 40, w: 24, h: 8, opacity: 1, show: ['pilot', 'crew'] },
  ],
}

/** The guide, for `get_guide`. */
export function mcpGuide(): Record<string, unknown> {
  return {
    about:
      'StarDashboard is a dashboard for Star Citizen shown in a browser on a second screen (or a tablet), plus an optional in-game overlay. You can arrange its screens and its overlay. You never see a game value nor what the player is doing now: only these static descriptions.',
    views: {
      list: VIEWS.map((v) => ({ id: v.id, name: both(`ui.views.${v.id}` as Key) })),
      meaning: {
        on_foot: 'On foot or in EVA: vitals, suit, environment, location, contract.',
        pilot: 'In the pilot seat: flight, shields, weapons, quantum, fuel, power.',
        crew: 'In a crew seat or a turret.',
        mining: 'At the controls of a mining, salvage or scanning tool (operator mode).',
      },
      switching:
        'The bridge picks the view from the game (locomotion, crew seat, operator mode) and switches by itself, after 1 s without change (3 s between atmosphere and space) so that it does not blink. The player may pin a view; AUTO goes back to the automatic choice.',
    },
    screens: {
      whichScreen:
        'Each view shows one screen. A screen\'s "view" field makes it the default screen of that view. set_view_screen chooses the screen of a view instead (null: back to the default). One screen can serve several views through set_view_screen.',
      grid: 'A screen is a grid of columns x rows cells (1 to 24 each, 12 x 8 usual). x, y, w, h of a widget are cells; widgets must stay inside the grid and should not overlap. At most 64 widgets.',
      sizes: 'Recommended size (w x h cells on a 12 x 8 grid) of each widget type, as the editor adds it: see recommendedSizes. Smaller works for readouts; text-heavy widgets (journal, contract, biometrics) need their size.',
      recommendedSizes: Object.fromEntries(PRESETS.map((p) => [p.type, { w: p.w, h: p.h }])),
      style: 'Optional "style" of a screen: the id of one of the styles (see styles) for this screen alone; left out: the style the player chose for the whole app. Its "theme" colors still win over the style\'s.',
      buttons:
        'Widgets with buttons (actions, switches, powercontrols, flight) send one game action per click of the player, never by themselves. Buttons added through you are flagged to the player.',
    },
    overlay: {
      what: 'Widgets drawn over the game\'s own screen, read only (no buttons: actions, switches, powercontrols and flight are refused).',
      placement: 'x, y, w, h in % of the game\'s screen (w, h at least 2, inside 100). opacity 0.2 to 1, scale 0.5 to 2. The widget inside keeps its own fields; its x, y, w, h are not used.',
      show: 'item.show lists the views (on_foot, pilot, crew, mining) the item shows in; empty: every view.',
      hidden: 'The whole overlay hides at the game\'s main menu and on loading screens, and while the game is not connected when hideWhenDisconnected is true. The player turns the overlay on; save_overlay does not.',
      withButtons: [...WITH_BUTTONS].toSorted(),
      style: 'Optional "style": the id of one of the styles (see styles) for the overlay alone; left out: the style the player chose for the whole app. Only the look changes (colors, frames, font, gauges), never the placement.',
    },
    styles: STYLES.map((style) => ({ id: style.id, name: style.name.en, look: style.description.en })),
    when: {
      order:
        'A widget shows when all of these hold: its screen is shown (view, set_view_screen) or, in the overlay, its item.show holds; one of the contexts of "when" holds, if it names any; and its conditions on the data hold. The "missile" widget also needs the game\'s missile warning.',
      contexts: { list: [...CONDITIONS], meaning: 'quantum: aligning or travelling in quantum; atmosphere: in a ship, inside an atmosphere (from the air density at the ship, held 3 s at its edge); the views as detected. One of those named is enough.' },
      conditions: {
        shape: '{ "field": data id, "op": operator, "value": number, "to": number (between only) } or { "field", "op": "is" | "isNot", "values": [texts] }',
        numberOperators: [...NUMBER_OPS],
        stateOperators: [...STATE_OPS],
        numbers: 'Compared in the unit shown (list_data unit and range: % for proportions, 0 to 100). between includes both ends.',
        states: 'For states, texts and yes / no (list_data "condition": "state"): values are state names from list_data "states" (true / false for yes / no). is: one of them; isNot: none of them.',
        combine: '"whenMode": "all" (default) or "any" (at least one condition on the data).',
        absent: 'Absent data meets no condition, isNot included.',
        steady: 'On the dashboard and the overlay a change must last 0.5 s to show the widget and 1.5 s to hide it.',
        limits: `At most ${MAX_RULES} conditions on the data per widget, ${MAX_RULE_VALUES} values per condition.`,
        hidden: 'A hidden widget keeps its place, empty, with nothing to click. In the editors it stays visible with a badge.',
        never: 'A condition only shows or hides a widget: it never triggers a game action. You are never told whether a condition holds now.',
      },
    },
    format:
      'readout, bar and ring (and each item of their "more", and of vitals "items") take "format": { "unit": "auto" or a unit, "decimals": 0 to 4, "from": { unit: number } } for the data that list_data gives "formats". "auto": the unit follows the value (m, km, Mm, Gm; s, then "2 min 05", then "1 h 12"); "from": { "Mm": 5 } uses Mm from 5 Mm on (1 by default). Only the text changes: min, max, low, high and the conditions stay in the data\'s own unit (list_data unit). Without format: the default of list_data "formats".',
    data: 'list_data gives each data item: id, names (fr, en), theme, type, unit, formats (other display units, when it has some), range, states, warning limits (low / high), description, "unsure" when its meaning is still to be checked in the game (prefer the others), and "source": "bridge" for the bridge\'s own fields (sd.*). Filter it with theme and search.',
    models: 'list_widget_models gives the ready-made widgets of the editors (alerts with their conditions, common readings), each a widget to place with x, y, w, h (and a title); onOverlay false for those with buttons.',
    themes: THEMES.map((id) => ({ id, name: { fr: themeTitle('fr', id, false), en: themeTitle('en', id, false) } })),
    examples: { screen: EXAMPLE_SCREEN, overlay: EXAMPLE_OVERLAY },
  }
}

/** The three files the bridge serves, as JSON text. */
export function mcpFiles(): { data: string; actions: string; guide: string; models: string } {
  const json = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`
  return { data: json(mcpData()), actions: json(mcpActions()), guide: json(mcpGuide()), models: json(mcpModels()) }
}
