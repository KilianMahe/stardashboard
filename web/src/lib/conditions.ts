// Conditions and effects on the player right now, from the fields: one chip each.

import { isOn } from './catalog'
import type { Fields } from './protocol'
import type { IconName } from './ui/icons'
import { reading } from './widgets/reading'

export interface Condition {
  id: string
  icon: IconName
  label: string
  tone: 'ok' | 'info' | 'warn' | 'danger'
}

export function conditions(fields: Fields): Condition[] {
  const list: Condition[] = []
  const grave = (s: string) => s === 'danger' || s === 'critical'
  if (isOn(fields.armistice_zone?.value)) list.push({ id: 'armistice', icon: 'shield', label: 'Zone d’armistice', tone: 'ok' })
  if (fields.breathable?.value === false) list.push({ id: 'air', icon: 'wind', label: 'Air non respirable', tone: 'warn' })
  const radiation = reading(fields, 'ambient_radiation')
  if (radiation.value !== null && radiation.value > 0.05)
    list.push({ id: 'radiation', icon: 'radiation', label: 'Radiations', tone: grave(radiation.severity) ? 'danger' : 'warn' })
  const health = reading(fields, 'health')
  if (health.severity !== 'normal') list.push({ id: 'health', icon: 'heart-pulse', label: 'Blessé', tone: grave(health.severity) ? 'danger' : 'warn' })
  const oxygen = reading(fields, 'oxygen')
  if (oxygen.severity !== 'normal') list.push({ id: 'oxygen', icon: 'wind', label: 'Oxygène bas', tone: grave(oxygen.severity) ? 'danger' : 'warn' })
  const temp = reading(fields, 'body_temp', { low: { warning: 35.5, danger: 35 }, high: { warning: 38, danger: 39.5 } })
  if (temp.severity !== 'normal' && temp.value !== null)
    list.push({ id: 'temp', icon: 'thermometer', label: temp.value < 37 ? 'Hypothermie' : 'Hyperthermie', tone: grave(temp.severity) ? 'danger' : 'warn' })
  const intox = reading(fields, 'intoxication')
  if (intox.value !== null && intox.value > 0) list.push({ id: 'intox', icon: 'pill', label: 'Intoxication', tone: intox.value >= 3 ? 'danger' : 'warn' })
  const crime = reading(fields, 'crime_stat')
  if (crime.value !== null && crime.value > 0) list.push({ id: 'crime', icon: 'siren', label: `CrimeStat ${crime.value}`, tone: 'danger' })
  if (fields['sd.menu_open']?.value === true) list.push({ id: 'menu', icon: 'list', label: 'Menu ouvert', tone: 'info' })
  return list
}
