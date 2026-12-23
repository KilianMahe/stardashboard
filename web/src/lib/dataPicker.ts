// Choosing a data item or a game action (ticket 493): grouped by theme, named in the language of
// the interface, found by a search on the translated name, the English name, the identifier and the
// unit, without minding accents or case.

import { FIELDS, englishName, type FieldDef } from './catalog'
import { t, textIn, type Key } from './i18n/index.svelte'

/** Themes, in the order they are shown. */
export const THEMES = [
  'flight',
  'assist',
  'quantum',
  'ship',
  'defense',
  'power',
  'annunciators',
  'weapons',
  'vision',
  'health',
  'player',
  'place',
  'environment',
  'forceFeedback',
  'performance',
  'session',
  'other',
] as const
export type ThemeId = (typeof THEMES)[number]

const BY_FIELD: Record<string, ThemeId> = {
  is_landed: 'flight',
  gear: 'flight',
  vtol: 'flight',
  transformation: 'flight',
  h2_fuel: 'flight',
  qt_fuel: 'quantum',
  ifcs_spacebrake_boost: 'assist',
  ifcs_g_safe_boost_off: 'assist',
  hud_adv_scm: 'vision',
  hud_adv_nav: 'vision',
  hud_labels: 'vision',
  course_prediction: 'vision',
  flight_light_amp: 'vision',
  light_amp: 'vision',
  turret_light_amp: 'vision',
  hull: 'defense',
  shields: 'defense',
  shield_front: 'defense',
  shield_back: 'defense',
  shield_left: 'defense',
  shield_right: 'defense',
  pwr_all: 'power',
  uec: 'player',
  player_name: 'player',
  locomotion: 'player',
  crew_role: 'player',
  seat_name: 'player',
  operator_mode: 'player',
  location: 'place',
  location_system: 'place',
  jurisdiction: 'place',
  armistice_zone: 'place',
  crime_stat: 'place',
  ext_temp: 'environment',
  ambient_radiation: 'environment',
  breathable: 'environment',
  gravity: 'environment',
  pressure: 'environment',
  'sd.vram': 'performance',
  'sd.vram_percent': 'performance',
}

const BY_PREFIX: [string, ThemeId][] = [
  ['ifcs_', 'assist'],
  ['boost_', 'flight'],
  ['qt_', 'quantum'],
  ['pwr_', 'power'],
  ['ann_', 'annunciators'],
  ['wpn_', 'weapons'],
  ['veh_', 'ship'],
  ['ff_', 'forceFeedback'],
  ['sd.', 'session'],
]

const BY_PATH: [string, ThemeId][] = [
  ['vehicle.state.flight.', 'flight'],
  ['vehicle.state.', 'ship'],
  ['actor.vitals.', 'health'],
  ['actor.state.', 'player'],
  ['actor.environment.', 'environment'],
  ['weapons.', 'weapons'],
  ['force_feedback.', 'forceFeedback'],
  ['game.debug.', 'performance'],
]

/** The theme of a field. */
export function themeOf(def: Pick<FieldDef, 'id' | 'path'>): ThemeId {
  const theme = BY_FIELD[def.id] ?? BY_PREFIX.find(([prefix]) => def.id.startsWith(prefix))?.[1]
  if (theme) return theme
  return BY_PATH.find(([prefix]) => def.path?.startsWith(prefix))?.[1] ?? 'other'
}

export function themeName(theme: ThemeId): string {
  return t(`dataTheme.${theme}` as Key)
}

/** Game actions without a field of their own, offered by the game and used by the default screens. */
export const STANDALONE_ACTIONS = [
  'v_atc_request',
  'v_atc_loading_area_request',
  'v_open_all_doors',
  'v_close_all_doors',
  'v_lock_all_doors',
  'v_unlock_all_doors',
  'v_master_mode_set_nav',
  'v_master_mode_set_scm',
  'v_set_quantum_mode',
  'toggleEquipHelmet',
] as const

/** The field a game action mirrors, if any. */
const FIELD_OF_ACTION: ReadonlyMap<string, FieldDef> = new Map(
  FIELDS.flatMap((def) => {
    const access = def.access
    if (access.kind === 'toggle') return [[access.action, def] as const]
    if (access.kind === 'cycle') return [[access.forward, def] as const, [access.back, def] as const]
    return []
  }),
)

/** Every game action the documentation knows: those of the catalog's fields and the standalone ones. */
export const KNOWN_ACTIONS: readonly string[] = [...new Set([...FIELD_OF_ACTION.keys(), ...STANDALONE_ACTIONS])].toSorted()

/** The field a game action mirrors, if any. */
export function fieldOfAction(action: string): FieldDef | undefined {
  return FIELD_OF_ACTION.get(action)
}

const ACTION_THEME: Record<string, ThemeId> = {
  v_atc_request: 'ship',
  v_atc_loading_area_request: 'ship',
  v_open_all_doors: 'ship',
  v_close_all_doors: 'ship',
  v_lock_all_doors: 'ship',
  v_unlock_all_doors: 'ship',
  v_master_mode_set_nav: 'ship',
  v_master_mode_set_scm: 'ship',
  v_set_quantum_mode: 'quantum',
  toggleEquipHelmet: 'player',
}

/** The theme of a game action: that of its field, or `other` for one the documentation does not know. */
export function actionTheme(action: string): ThemeId {
  const def = fieldOfAction(action)
  return def ? themeOf(def) : (ACTION_THEME[action] ?? 'other')
}

/** Name of a game action in the language of the interface; its identifier when unknown. */
export function actionName(action: string): string {
  const key = `actionName.${action}` as Key
  const name = t(key)
  return name === key ? action : name
}

/** English name of a game action (searched too). */
function actionEnglish(action: string): string {
  const key = `actionName.${action}` as Key
  return textIn('en', key)
}

/** Text without accents nor case, for the search. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Whether every word of `query` is in one of `texts`. */
function matches(texts: string[], query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const all = fold(texts.join(' '))
  return words.every((word) => all.includes(word))
}

export function fieldMatches(def: FieldDef, query: string): boolean {
  return matches([def.longLabel, englishName(def.id) ?? '', def.id, def.label, def.unit ?? ''], query)
}

export function actionMatches(action: string, query: string): boolean {
  return matches([actionName(action), actionEnglish(action), action], query)
}

/** Items grouped by theme, in the order of the themes, each group sorted by name. */
export function grouped<T>(items: readonly T[], theme: (item: T) => ThemeId, name: (item: T) => string): { theme: ThemeId; items: T[] }[] {
  const groups = new Map<ThemeId, T[]>()
  for (const item of items) {
    const id = theme(item)
    groups.set(id, [...(groups.get(id) ?? []), item])
  }
  return THEMES.filter((id) => groups.has(id)).map((id) => ({
    theme: id,
    items: groups.get(id)!.toSorted((a, b) => name(a).localeCompare(name(b))),
  }))
}
