// Messages the bridge sends over the WebSocket `/ws`, mirror of `sd-core::protocol` (Rust).

/** Version of the protocol this interface understands. */
export const PROTOCOL_VERSION = 1

/** Connection between the bridge and the game's telemetry service. */
export type GameStatus =
  | 'no_passphrase'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'unauthenticated'

/** Where the bridge found the telemetry passphrase. */
export type PassphraseSource =
  | { kind: 'missing' }
  | { kind: 'profile'; channel: string }
  | { kind: 'environment' }
  | { kind: 'console' }
  | { kind: 'interface' }
  | { kind: 'saved' }
  | { kind: 'demo' }

/** State of the bridge, also served on `/api/status`. */
export interface BridgeStatus {
  game: GameStatus
  last_error: string | null
  passphrase: PassphraseSource
  lan: boolean
  demo: boolean
  /** Connected, but no frame for 2 s: the values shown are old. */
  stale?: boolean
  /** Actions the game lets the dashboard trigger now (its allowlist). */
  actions?: string[]
}

/** Outcome of a game action, from the bridge. */
export type ActionStatus =
  | 'ok'
  | 'no_game'
  | 'not_allowed'
  | 'too_fast'
  | 'unknown_action'
  | 'map_inactive'
  | 'rate_limited'
  | 'filtered'
  | 'failed'

/** Messages from the browser to the bridge. */
export type ClientMessage =
  | { type: 'trigger'; request: number; action: string }
  /** Window size in CSS pixels and device pixel ratio in percent, for the bridge's logs. */
  | { type: 'viewport'; width: number; height: number; scale: number; agent: string }
  | { type: 'keep_awake'; mode: string; detail: string; agent: string }

/** Raw value of a field, as the SDK's field catalog reads it. */
export type RawValue =
  | number
  | boolean
  | string
  | null
  | { ordinal: number; name: string | null }
  | { current: number | null; max: number | null }
  | { enabled: boolean; active: boolean }
  | WeaponEntry[]

/** One weapon of the ship (bridge field `sd.weapons`). */
export interface WeaponEntry {
  name: string
  powered: boolean
  ready: boolean
  preset: boolean
}

/** A field value: the raw value and the display text, with its unit. */
export interface FieldValue {
  value: RawValue
  text: string
}

export type Fields = Record<string, FieldValue>

export type ServerMessage =
  | { type: 'hello'; app: string; version: string; protocol: number }
  | ({ type: 'status' } & BridgeStatus)
  | { type: 'snapshot'; seq: number; fields: Fields }
  | { type: 'delta'; seq: number; changed: Fields; removed: string[] }
  | { type: 'action_result'; request: number; action: string; status: ActionStatus }

const TYPES = new Set(['hello', 'status', 'snapshot', 'delta', 'action_result'])

/** Parses one message from the bridge; `null` for anything that is not a known message. */
export function parseMessage(text: string): ServerMessage | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof data !== 'object' || data === null) return null
  const type = (data as { type?: unknown }).type
  if (typeof type !== 'string' || !TYPES.has(type)) return null
  return data as ServerMessage
}
