// The ship's power as the game reports it (`VehiclePowerState`, nine groups) and the commands it
// exposes: power on or off for the whole ship, the thrusters, the shields and the weapons only.

import { isOn } from '../catalog'
import type { Key } from '../i18n/index.svelte'
import type { Fields } from '../protocol'
import type { IconName } from '../ui/icons'

export interface PowerGroup {
  /** Field of the group's state, or `null` for the whole ship. */
  field: string | null
  /** Key of the group's name. */
  label: Key
  icon: IconName
  /** Toggle action the game offers for this group, or `null`: no command exposed. */
  toggle: string | null
}

export const POWER_GROUPS: PowerGroup[] = [
  { field: null, label: 'widgets.power.group.all', icon: 'power', toggle: 'v_power_toggle' },
  { field: 'pwr_engines', label: 'widgets.power.group.engines', icon: 'rocket', toggle: 'v_power_toggle_thrusters' },
  { field: 'pwr_shields', label: 'widgets.power.group.shields', icon: 'shield', toggle: 'v_power_toggle_shields' },
  { field: 'pwr_weapons', label: 'widgets.power.group.weapons', icon: 'swords', toggle: 'v_power_toggle_weapons' },
  { field: 'pwr_plants', label: 'widgets.power.group.plants', icon: 'zap', toggle: null },
  { field: 'pwr_shield_emitters', label: 'widgets.power.group.emitters', icon: 'shield-half', toggle: null },
  { field: 'pwr_coolers', label: 'widgets.power.group.coolers', icon: 'snowflake', toggle: null },
  { field: 'pwr_sensors', label: 'widgets.power.group.sensors', icon: 'radar', toggle: null },
  { field: 'pwr_life_support', label: 'widgets.power.group.lifeSupport', icon: 'wind', toggle: null },
  { field: 'pwr_gravity_gen', label: 'widgets.power.group.gravity', icon: 'arrow-down-to-line', toggle: null },
]

const GROUP_FIELDS = POWER_GROUPS.flatMap((g) => (g.field ? [g.field] : []))

/**
 * Switches whose state is worked out from other fields, not read from their own: the game's « all
 * power » flag (`pwr_all`) is on only when all nine groups are, so one group off (a gravity
 * generator, say) keeps it off on a running ship. Its switch shows the whole ship as the Power
 * widget does: on when any group is powered, `null` when no group is known.
 */
export const DERIVED_SWITCHES: Readonly<Partial<Record<string, (fields: Fields) => boolean | null>>> = {
  pwr_all: (fields) => powerState(fields, POWER_GROUPS[0]!),
}

/**
 * Whether the group is powered, `null` without data. The whole ship counts as powered when any
 * group is: the game's own "all power" flag needs all nine, and a ship without gravity generator
 * or with its emitters idle never sets it.
 */
export function powerState(fields: Fields, group: PowerGroup): boolean | null {
  if (group.field !== null) return fields[group.field] === undefined ? null : isOn(fields[group.field]?.value)
  const known = GROUP_FIELDS.filter((f) => fields[f] !== undefined)
  return known.length === 0 ? null : known.some((f) => isOn(fields[f]?.value))
}
