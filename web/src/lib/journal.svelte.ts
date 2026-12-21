// The session journal: what changed for the player, read from the field transitions the bridge
// publishes (place, posture, ship, landing, quantum, contract, CrimeStat, balance). Kept in the
// browser only, never sent anywhere.

import { isOn, stateName, text } from './catalog'
import { type Key, t } from './i18n/index.svelte'
import type { Fields } from './protocol'
import type { IconName } from './ui/icons'
import { formatAuec } from './money'
import { reading } from './widgets/reading'

export type JournalTone = 'info' | 'ok' | 'warn' | 'danger'

/** What a rule found: the text is a function, so that the entry follows the current language. */
interface Found {
  icon: IconName
  text: () => string
  tone: JournalTone
}

/** An entry of the journal; its text is in the current language. */
export class JournalEntry {
  readonly id: number
  readonly at: Date
  readonly icon: IconName
  readonly tone: JournalTone
  readonly #text: () => string

  constructor(found: Found, id: number, at: Date) {
    this.id = id
    this.at = at
    this.icon = found.icon
    this.tone = found.tone
    this.#text = found.text
  }

  get text(): string {
    return this.#text()
  }
}

const LIMIT = 40

const GAME_STATES = new Set(['FRONT_END', 'LOADING', 'IN_GAME'])
const POSTURES = new Set(['ON_FOOT', 'EVA', 'SEATED'])
const QUANTUM = new Set(['ALIGNING', 'TRAVELING', 'COOLDOWN'])

/** A text of the journal, translated when shown. */
const say =
  (key: Key, params?: Record<string, string | number>) =>
  (): string =>
    t(key, params)
const plainText = (value: string) => (): string => value

type Rule = (before: Fields, after: Fields) => Found | null

const label = (fields: Fields, id: string) => (fields[id] ? text(fields[id]) : '')
const changed = (before: Fields, after: Fields, id: string) => label(before, id) !== label(after, id)

const RULES: Rule[] = [
  (b, a) => {
    const state = stateName(a['sd.game_state']?.value)
    return changed(b, a, 'sd.game_state') && state && GAME_STATES.has(state)
      ? { icon: 'activity', text: say(`session.state.${state}` as Key), tone: 'info' }
      : null
  },
  (b, a) => (changed(b, a, 'sd.shard') && label(a, 'sd.shard') ? { icon: 'server', text: plainText(`Shard ${label(a, 'sd.shard')}`), tone: 'info' } : null),
  (b, a) => (changed(b, a, 'location') && label(a, 'location') ? { icon: 'map-pin', text: plainText(label(a, 'location')), tone: 'info' } : null),
  (b, a) => {
    const posture = stateName(a.locomotion?.value) ?? ''
    return changed(b, a, 'locomotion') && POSTURES.has(posture) ? { icon: 'user', text: say(`journal.posture.${posture}` as Key), tone: 'info' } : null
  },
  (b, a) => (changed(b, a, 'veh_name') && label(a, 'veh_name') ? { icon: 'rocket', text: say('journal.aboard', { name: label(a, 'veh_name') }), tone: 'info' } : null),
  (b, a) => (changed(b, a, 'seat_name') && label(a, 'seat_name') ? { icon: 'armchair', text: say('journal.seat', { name: label(a, 'seat_name') }), tone: 'info' } : null),
  (b, a) => {
    if (b.is_landed === undefined || a.is_landed === undefined || isOn(b.is_landed.value) === isOn(a.is_landed.value)) return null
    return isOn(a.is_landed.value)
      ? { icon: 'plane-landing', text: say('journal.landing'), tone: 'ok' }
      : { icon: 'plane', text: say('journal.takeoff'), tone: 'info' }
  },
  (b, a) => {
    const state = stateName(a.qt_state?.value) ?? ''
    return changed(b, a, 'qt_state') && QUANTUM.has(state) ? { icon: 'orbit', text: say(`journal.quantum.${state}` as Key), tone: 'info' } : null
  },
  (b, a) =>
    changed(b, a, 'sd.contract_title') && label(a, 'sd.contract_title')
      ? { icon: 'scroll-text', text: say('journal.contract', { name: label(a, 'sd.contract_title') }), tone: 'info' }
      : null,
  (b, a) => {
    const before = reading(b, 'crime_stat').value
    const after = reading(a, 'crime_stat').value
    if (before === null || after === null || before === after) return null
    return after > before
      ? { icon: 'siren', text: plainText(`CrimeStat ${after}`), tone: 'danger' }
      : { icon: 'siren', text: after === 0 ? say('journal.crimeCleared') : plainText(`CrimeStat ${after}`), tone: 'ok' }
  },
  (b, a) => {
    const before = reading(b, 'uec').value
    const after = reading(a, 'uec').value
    if (before === null || after === null || before === after) return null
    const delta = after - before
    return { icon: 'wallet', text: () => `${delta > 0 ? '+' : '−'}${formatAuec(Math.abs(delta))}`, tone: delta > 0 ? 'ok' : 'warn' }
  },
  (b, a) => {
    const before = reading(b, 'health').severity
    const after = reading(a, 'health').severity
    const grave = (s: string) => s === 'danger' || s === 'critical'
    return !grave(before) && grave(after) ? { icon: 'heart-pulse', text: say('journal.healthCritical'), tone: 'danger' } : null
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
      .map((entry) => new JournalEntry(entry, this.#next++, at))
    if (added.length > 0) this.entries = [...added.reverse(), ...this.entries].slice(0, LIMIT)
  }
}

/** The journal of this page, fed by the app. */
export const journal = new Journal()
