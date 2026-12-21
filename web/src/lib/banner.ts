// What the global banner shows: the connection, the game's state and the player's context.

import type { LinkState } from './bridge.svelte'
import { fieldDef, numeric, stateName } from './catalog'
import { type Key, t } from './i18n/index.svelte'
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
      return { state: 'bridge_offline', label: t('banner.bridgeOffline'), tone: 'danger', detail: t('banner.bridgeOffline.detail') }
    case 'connecting':
      return { state: 'bridge_connecting', label: t('banner.bridgeConnecting'), tone: 'warn' }
    case 'incompatible':
      return {
        state: 'bridge_incompatible',
        label: t('banner.bridgeIncompatible'),
        tone: 'danger',
        detail: t('banner.bridgeIncompatible.detail'),
      }
    case 'online':
      break
  }
  switch (status?.game) {
    case undefined:
    case 'connecting':
      return { state: 'game_connecting', label: t('banner.gameConnecting'), tone: 'warn' }
    case 'no_passphrase':
      return {
        state: 'no_passphrase',
        label: t('banner.noPassphrase'),
        tone: 'danger',
        detail: t('banner.noPassphrase.detail'),
      }
    case 'disconnected':
      return {
        state: 'game_offline',
        label: t('banner.gameOffline'),
        tone: 'warn',
        detail: status.last_error ?? t('banner.gameOffline.detail'),
      }
    case 'unauthenticated':
      return {
        state: 'unauthenticated',
        label: t('banner.unauthenticated'),
        tone: 'danger',
        detail: t('banner.unauthenticated.detail'),
      }
    case 'connected':
      return status.stale === true
        ? { state: 'stale', label: t('banner.stale'), tone: 'warn', detail: t('banner.stale.detail') }
        : { state: 'live', label: t('banner.live'), tone: 'ok' }
  }
}

/** The overlay to show over the screen, or `null` when the values are live and meaningful. */
export function overlay(input: Input): Overlay | null {
  const { state } = connection(input)
  if (state === 'stale') {
    return {
      state: 'stale',
      label: t('banner.stale'),
      detail: t('banner.overlay.stale.detail'),
      tone: 'warn',
    }
  }
  if (state !== 'live') {
    return {
      state: 'offline',
      label: t('banner.overlay.offline'),
      detail: t('banner.overlay.offline.detail'),
      tone: 'warn',
    }
  }
  const fields = input.fields
  switch (stateName(fields['sd.game_state']?.value)) {
    case 'LOADING':
      return { state: 'loading', label: t('banner.overlay.loading'), detail: t('banner.overlay.loading.detail'), tone: 'info' }
    case 'FRONT_END':
      return { state: 'front_end', label: t('banner.overlay.frontEnd'), detail: t('banner.overlay.frontEnd.detail'), tone: 'info' }
  }
  const health = numeric(fieldDef('health'), fields['health']?.value)
  if (health !== null && health <= 0) {
    return { state: 'dead', label: t('banner.overlay.dead'), detail: t('banner.overlay.dead.detail'), tone: 'danger' }
  }
  if (fields['sd.menu_open']?.value === true) {
    return { state: 'paused', label: t('banner.overlay.paused'), detail: t('banner.overlay.paused.detail'), tone: 'info' }
  }
  return null
}

const PLACES = new Set(['ON_FOOT', 'EVA', 'SEATED'])
const ROLES = new Set(['PILOT', 'GUNNER', 'CREW'])

/** The player's context, for the banner. */
export function context({ fields }: Input): Context {
  const placeName = stateName(fields['locomotion']?.value) ?? ''
  const roleName = stateName(fields['crew_role']?.value) ?? ''
  const place = PLACES.has(placeName) ? t(`banner.place.${placeName}` as Key) : null
  const role = placeName === 'SEATED' && ROLES.has(roleName) ? t(`banner.role.${roleName}` as Key) : null
  const location = fields['location']?.text || null
  return { place, role, location }
}
