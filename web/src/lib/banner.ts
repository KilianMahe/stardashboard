// What the global banner shows: the connection, the game's state and the player's context.

import type { LinkState } from './bridge.svelte'
import { fieldDef, numeric, stateName } from './catalog'
import type { BridgeStatus, Fields } from './protocol'

export type Tone = 'ok' | 'info' | 'warn' | 'danger'

/** The connection badge: the most important problem between the browser and the game. */
export interface Connection {
  /** Short code, used by tests and as a `data-state` for styling. */
  state:
    | 'bridge_offline'
    | 'bridge_connecting'
    | 'bridge_incompatible'
    | 'no_passphrase'
    | 'game_offline'
    | 'game_connecting'
    | 'unauthenticated'
    | 'stale'
    | 'live'
  label: string
  tone: Tone
  /** Longer explanation, shown as a tooltip. */
  detail?: string
}

/** An overlay over the screen when the values shown are not the player's live state. */
export interface Overlay {
  state: 'offline' | 'stale' | 'loading' | 'front_end' | 'paused' | 'dead'
  label: string
  detail: string
  tone: Tone
}

/** The player's context, in a few words. */
export interface Context {
  /** À pied, EVA, à bord. */
  place: string | null
  /** Pilote, artilleur, équipage. */
  role: string | null
  location: string | null
}

interface Input {
  link: LinkState
  status: BridgeStatus | null
  fields: Fields
}

/** The connection badge, from the link with the bridge and the bridge's link with the game. */
export function connection({ link, status }: Input): Connection {
  switch (link) {
    case 'offline':
      return { state: 'bridge_offline', label: 'PONT HORS LIGNE', tone: 'danger', detail: 'Lancez sd-bridge.' }
    case 'connecting':
      return { state: 'bridge_connecting', label: 'CONNEXION AU PONT', tone: 'warn' }
    case 'incompatible':
      return {
        state: 'bridge_incompatible',
        label: 'PONT INCOMPATIBLE',
        tone: 'danger',
        detail: 'Le pont et l’interface ne sont pas de la même version : rechargez la page.',
      }
    case 'online':
      break
  }
  switch (status?.game) {
    case undefined:
    case 'connecting':
      return { state: 'game_connecting', label: 'CONNEXION AU JEU', tone: 'warn' }
    case 'no_passphrase':
      return {
        state: 'no_passphrase',
        label: 'PASSPHRASE MANQUANTE',
        tone: 'danger',
        detail: 'Activez la télémétrie dans les options du jeu, puis saisissez sa passphrase dans le tableau de bord.',
      }
    case 'disconnected':
      return {
        state: 'game_offline',
        label: 'JEU HORS LIGNE',
        tone: 'warn',
        detail: status.last_error ?? 'Le jeu n’est pas lancé ou la télémétrie est désactivée.',
      }
    case 'unauthenticated':
      return {
        state: 'unauthenticated',
        label: 'PASSPHRASE REFUSÉE',
        tone: 'danger',
        detail: 'Le jeu a refusé la passphrase : saisissez la bonne dans le tableau de bord.',
      }
    case 'connected':
      return status.stale === true
        ? { state: 'stale', label: 'DONNÉES FIGÉES', tone: 'warn', detail: 'Le jeu n’envoie plus de données.' }
        : { state: 'live', label: 'JEU CONNECTÉ', tone: 'ok' }
  }
}

/** The overlay to show over the screen, or `null` when the values are live and meaningful. */
export function overlay(input: Input): Overlay | null {
  const { state } = connection(input)
  if (state === 'stale') {
    return {
      state: 'stale',
      label: 'DONNÉES FIGÉES',
      detail: 'Dernières valeurs reçues du jeu, plus mises à jour.',
      tone: 'warn',
    }
  }
  if (state !== 'live') {
    return {
      state: 'offline',
      label: 'HORS LIGNE',
      detail: 'Pas de données du jeu.',
      tone: 'warn',
    }
  }
  const fields = input.fields
  switch (stateName(fields['sd.game_state']?.value)) {
    case 'LOADING':
      return { state: 'loading', label: 'CHARGEMENT', detail: 'Le jeu charge.', tone: 'info' }
    case 'FRONT_END':
      return { state: 'front_end', label: 'MENU PRINCIPAL', detail: 'Pas encore dans l’univers.', tone: 'info' }
  }
  const health = numeric(fieldDef('health'), fields['health']?.value)
  if (health !== null && health <= 0) {
    return { state: 'dead', label: 'MORT', detail: 'En attente de réapparition.', tone: 'danger' }
  }
  if (fields['sd.menu_open']?.value === true) {
    return { state: 'paused', label: 'PAUSE', detail: 'Menu du jeu ouvert.', tone: 'info' }
  }
  return null
}

const PLACES: Record<string, string> = { ON_FOOT: 'À PIED', EVA: 'EVA', SEATED: 'À BORD' }
const ROLES: Record<string, string> = { PILOT: 'PILOTE', GUNNER: 'ARTILLEUR', CREW: 'ÉQUIPAGE' }

/** The player's context, for the banner. */
export function context({ fields }: Input): Context {
  const place = PLACES[stateName(fields['locomotion']?.value) ?? ''] ?? null
  const role = place === 'À BORD' ? (ROLES[stateName(fields['crew_role']?.value) ?? ''] ?? null) : null
  const location = fields['location']?.text || null
  return { place, role, location }
}
