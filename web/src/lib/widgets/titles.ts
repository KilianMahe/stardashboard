// Panel titles and labels of the default screens: written in French in `screens/*.json`, shown in the
// current language. Any other title (written by the player) is shown as is.

import { type Key, t } from '../i18n/index.svelte'

/** The French title of a default screen's panel, and its key. */
export const DEFAULT_TITLES: Readonly<Record<string, Key>> = {
  Alarmes: 'screen.title.alarms',
  Armement: 'screen.title.armament',
  Besoins: 'screen.title.needs',
  Biométrie: 'screen.title.biometrics',
  Boucliers: 'screen.title.shields',
  'Cap et facteur G': 'screen.title.headingG',
  Carburant: 'screen.title.fuel',
  Casque: 'screen.title.helmet',
  'Conditions et effets': 'screen.title.conditions',
  Contrat: 'screen.title.contract',
  Défense: 'screen.title.defense',
  Environnement: 'screen.title.environment',
  Hydrogène: 'screen.title.hydrogen',
  Journal: 'screen.title.journal',
  'Mode de vol': 'screen.title.flightMode',
  Mode: 'screen.title.mode',
  Pilote: 'screen.title.pilot',
  Position: 'screen.title.position',
  Poste: 'screen.title.seat',
  Pouls: 'screen.title.pulse',
  Puissance: 'screen.title.power',
  Rôle: 'screen.title.role',
  'Saut quantique': 'screen.title.quantumJump',
  Solde: 'screen.title.balance',
  Visée: 'screen.title.aiming',
  Vitaux: 'screen.title.vitals',
  'Vitesse et altitude': 'screen.title.speedAltitude',
  Vitesse: 'screen.title.speed',
  // Labels of buttons, gauges and switches.
  'ATC cargo': 'screen.label.atcCargo',
  Déverrouiller: 'screen.label.unlock',
  Verrouiller: 'screen.label.lock',
  'Ouvrir portes': 'screen.label.openDoors',
  'Fermer portes': 'screen.label.closeDoors',
  'Ext.': 'screen.label.outside',
  Faim: 'screen.label.hunger',
  Soif: 'screen.label.thirst',
  Santé: 'screen.label.health',
  Gravité: 'screen.label.gravity',
  Oxygène: 'screen.label.oxygen',
  Pression: 'screen.label.pressure',
  Radiations: 'screen.label.radiation',
  Température: 'screen.label.temperature',
  Train: 'screen.label.gear',
  Feux: 'screen.label.lights',
}

/** A panel title in the current language when it is one of the default screens' titles. */
export function panelTitle(title: string): string {
  const key = Object.prototype.hasOwnProperty.call(DEFAULT_TITLES, title) ? DEFAULT_TITLES[title] : undefined
  return key ? t(key) : title
}

/**
 * A widget of a screen with its default French title and labels (`title`, `label`, the values
 * of `labels`, in the widget and its items or buttons) in the current language.
 */
export function localized<T>(widget: T): T {
  const walk = (value: unknown, key: string, inLabels: boolean): unknown => {
    if (typeof value === 'string') return inLabels || key === 'title' || key === 'label' ? panelTitle(value) : value
    if (Array.isArray(value)) return value.map((item) => walk(item, '', false))
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k, key === 'labels')]))
    return value
  }
  return walk(widget, '', false) as T
}
