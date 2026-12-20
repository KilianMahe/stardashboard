// The ship's power as the game reports it (`VehiclePowerState`, nine groups) and the commands it
// exposes: power on or off for the whole ship, the thrusters, the shields and the weapons only.

import { isOn } from '../catalog'
import type { Fields } from '../protocol'
import type { IconName } from '../ui/icons'

export interface PowerGroup {
  /** Field of the group's state, or `null` for the whole ship. */
  field: string | null
  label: string
  icon: IconName
  /** Toggle action the game offers for this group, or `null`: no command exposed. */
  toggle: string | null
}

export const POWER_GROUPS: PowerGroup[] = [
  { field: null, label: 'Tout', icon: 'power', toggle: 'v_power_toggle' },
  { field: 'pwr_engines', label: 'Moteurs', icon: 'rocket', toggle: 'v_power_toggle_thrusters' },
  { field: 'pwr_shields', label: 'Boucliers', icon: 'shield', toggle: 'v_power_toggle_shields' },
  { field: 'pwr_weapons', label: 'Armes', icon: 'swords', toggle: 'v_power_toggle_weapons' },
  { field: 'pwr_plants', label: 'Réacteurs', icon: 'zap', toggle: null },
  { field: 'pwr_shield_emitters', label: 'Émetteurs', icon: 'shield-half', toggle: null },
  { field: 'pwr_coolers', label: 'Refroid.', icon: 'snowflake', toggle: null },
  { field: 'pwr_sensors', label: 'Capteurs', icon: 'radar', toggle: null },
  { field: 'pwr_life_support', label: 'Survie', icon: 'wind', toggle: null },
  { field: 'pwr_gravity_gen', label: 'Gravité', icon: 'arrow-down-to-line', toggle: null },
]

const GROUP_FIELDS = POWER_GROUPS.flatMap((g) => (g.field ? [g.field] : []))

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
