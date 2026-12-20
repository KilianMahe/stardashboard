// The session journal: what changed for the player, read from the field transitions the bridge
// publishes (place, posture, ship, landing, quantum, contract, CrimeStat, balance). Kept in the
// browser only, never sent anywhere.

import { isOn, stateName, text } from './catalog'
import type { Fields } from './protocol'
import type { IconName } from './ui/icons'
import { formatNumber, reading } from './widgets/reading'

export type JournalTone = 'info' | 'ok' | 'warn' | 'danger'

export interface JournalEntry {
  id: number
  at: Date
  icon: IconName
  text: string
  tone: JournalTone
}

const LIMIT = 40

const GAME_STATES: Record<string, string> = { FRONT_END: 'Menu principal', LOADING: 'Chargement', IN_GAME: 'En jeu' }
const POSTURES: Record<string, string> = { ON_FOOT: 'À pied', EVA: 'Sortie extravéhiculaire', SEATED: 'Assis' }
const QUANTUM: Record<string, string> = { ALIGNING: 'Alignement quantique', TRAVELING: 'Saut quantique', COOLDOWN: 'Arrivée du saut quantique' }

type Rule = (before: Fields, after: Fields) => Omit<JournalEntry, 'id' | 'at'> | null

const label = (fields: Fields, id: string) => (fields[id] ? text(fields[id]) : '')
const changed = (before: Fields, after: Fields, id: string) => label(before, id) !== label(after, id)

const RULES: Rule[] = [
  (b, a) => {
    const state = stateName(a['sd.game_state']?.value)
    return changed(b, a, 'sd.game_state') && state && GAME_STATES[state]
      ? { icon: 'activity', text: GAME_STATES[state], tone: 'info' }
      : null
  },
  (b, a) => (changed(b, a, 'sd.shard') && label(a, 'sd.shard') ? { icon: 'server', text: `Shard ${label(a, 'sd.shard')}`, tone: 'info' } : null),
  (b, a) => (changed(b, a, 'location') && label(a, 'location') ? { icon: 'map-pin', text: label(a, 'location'), tone: 'info' } : null),
  (b, a) => {
    const posture = POSTURES[stateName(a.locomotion?.value) ?? '']
    return changed(b, a, 'locomotion') && posture ? { icon: 'user', text: posture, tone: 'info' } : null
  },
  (b, a) => (changed(b, a, 'veh_name') && label(a, 'veh_name') ? { icon: 'rocket', text: `À bord : ${label(a, 'veh_name')}`, tone: 'info' } : null),
  (b, a) => (changed(b, a, 'seat_name') && label(a, 'seat_name') ? { icon: 'armchair', text: `Poste : ${label(a, 'seat_name')}`, tone: 'info' } : null),
  (b, a) => {
    if (b.is_landed === undefined || a.is_landed === undefined || isOn(b.is_landed.value) === isOn(a.is_landed.value)) return null
    return isOn(a.is_landed.value)
      ? { icon: 'plane-landing', text: 'Atterrissage', tone: 'ok' }
      : { icon: 'plane', text: 'Décollage', tone: 'info' }
  },
  (b, a) => {
    const state = QUANTUM[stateName(a.qt_state?.value) ?? '']
    return changed(b, a, 'qt_state') && state ? { icon: 'orbit', text: state, tone: 'info' } : null
  },
  (b, a) =>
    changed(b, a, 'sd.contract_title') && label(a, 'sd.contract_title')
      ? { icon: 'scroll-text', text: `Contrat : ${label(a, 'sd.contract_title')}`, tone: 'info' }
      : null,
  (b, a) => {
    const before = reading(b, 'crime_stat').value
    const after = reading(a, 'crime_stat').value
    if (before === null || after === null || before === after) return null
    return after > before
      ? { icon: 'siren', text: `CrimeStat ${after}`, tone: 'danger' }
      : { icon: 'siren', text: after === 0 ? 'CrimeStat effacé' : `CrimeStat ${after}`, tone: 'ok' }
  },
  (b, a) => {
    const before = reading(b, 'uec').value
    const after = reading(a, 'uec').value
    if (before === null || after === null || before === after) return null
    const delta = after - before
    return { icon: 'wallet', text: `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))} aUEC`, tone: delta > 0 ? 'ok' : 'warn' }
  },
  (b, a) => {
    const before = reading(b, 'health').severity
    const after = reading(a, 'health').severity
    const grave = (s: string) => s === 'danger' || s === 'critical'
    return !grave(before) && grave(after) ? { icon: 'heart-pulse', text: 'Santé critique', tone: 'danger' } : null
  },
]

/** The journal: newest entry first, at most [`LIMIT`] entries. */
export class Journal {
  entries: JournalEntry[] = $state([])
  #last: Fields | null = null
  #next = 0

  /** Compares the fields with the previous ones and records what changed. The first call only
   * sets the baseline; an empty set (game gone) resets it. */
  observe(fields: Fields, at = new Date()) {
    if (Object.keys(fields).length === 0) {
      this.#last = null
      return
    }
    const before = this.#last
    this.#last = fields
    if (before === null) return
    const added = RULES.map((rule) => rule(before, fields))
      .filter((entry) => entry !== null)
      .map((entry) => ({ ...entry, id: this.#next++, at }))
    if (added.length > 0) this.entries = [...added.reverse(), ...this.entries].slice(0, LIMIT)
  }
}

/** The journal of this page, fed by the app. */
export const journal = new Journal()
