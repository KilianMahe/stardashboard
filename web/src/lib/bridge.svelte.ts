// WebSocket client of the local bridge, with a Svelte 5 store fed by its messages.

import { PLAY_SESSION, PLAY_TOTAL, playDuration } from './playtime'
import { shortAgent, type Viewport } from './viewport'
import {
  PROTOCOL_VERSION,
  parseMessage,
  type BridgeStatus,
  type FieldValue,
  type Fields,
  type ServerMessage,
  type ActionStatus,
  type ClientMessage,
} from './protocol'

/** A field as shown: the play time in the page's language (`2 h 05`), the others as sent. */
function localized(id: string, value: FieldValue): FieldValue {
  if ((id === PLAY_SESSION || id === PLAY_TOTAL) && typeof value.value === 'number') return { ...value, text: playDuration(value.value) }
  return value
}

function localizedAll(fields: Fields): Fields {
  const out: Fields = {}
  for (const [id, value] of Object.entries(fields)) out[id] = localized(id, value)
  return out
}

/** State of the link between this page and the bridge. */
export type LinkState = 'connecting' | 'online' | 'offline' | 'incompatible'

/** What the client needs from a WebSocket; a fake one in tests. */
export interface SocketLike {
  onopen: ((event: unknown) => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onclose: ((event: unknown) => void) | null
  onerror: ((event: unknown) => void) | null
  send(data: string): void
  close(): void
}

export interface BridgeClientOptions {
  /** WebSocket address; defaults to `/ws` on the page's host. */
  url?: string
  /** Opens a socket; defaults to the browser's `WebSocket`. */
  connect?: (url: string) => SocketLike
  /** First reconnection delay, doubled at each failure up to `maxDelayMs`. */
  minDelayMs?: number
  maxDelayMs?: number
}

/** Delay before reconnection attempt `attempt` (0-based), without jitter. */
export function reconnectDelay(attempt: number, minDelayMs = 500, maxDelayMs = 5000): number {
  return Math.min(maxDelayMs, minDelayMs * 2 ** Math.min(attempt, 16))
}

/** Default WebSocket address: `/ws` on the host that served the page. */
export function defaultUrl(location: { protocol: string; host: string }): string {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${scheme}//${location.host}/ws`
}

/**
 * Connects to the bridge, keeps the connection open and exposes its data as reactive state:
 * `link`, `status` (the bridge's own state), `fields` (every field with a value) and `seq`.
 */
export class BridgeClient {
  link: LinkState = $state('offline')
  status: BridgeStatus | null = $state(null)
  fields: Fields = $state({})
  seq = $state(-1)
  /** Bridge version, from its `hello`. */
  version: string | null = $state(null)
  /** How many times the bridge said hello again after the first time (restart, lost link). */
  reconnections = $state(0)
  /** Time of the last message from the bridge (ms since epoch), or 0. */
  lastMessageAt = $state(0)

  private readonly url: string
  private readonly connect: (url: string) => SocketLike
  private readonly minDelayMs: number
  private readonly maxDelayMs: number
  private socket: SocketLike | null = null
  private attempt = 0
  private timer: ReturnType<typeof setTimeout> | null = null
  private stopped = true
  private nextRequest = 1
  private readonly pending = new Map<number, (status: ActionStatus) => void>()

  constructor(options: BridgeClientOptions = {}) {
    this.url = options.url ?? defaultUrl(globalThis.location)
    this.connect =
      options.connect ?? ((url) => new WebSocket(url) as unknown as SocketLike)
    this.minDelayMs = options.minDelayMs ?? 500
    this.maxDelayMs = options.maxDelayMs ?? 5000
  }

  /** Fields made in the browser (the PC's clock), kept across snapshots. */
  private readonly local: Fields = {}

  /** Sets a field made in the browser; it stays until the page closes. */
  setLocal(id: string, value: FieldValue): void {
    this.local[id] = value
    if (this.fields[id]?.text !== value.text) this.fields[id] = value
  }

  /** Value of a field, or `undefined` when the game does not send it. */
  field(id: string): FieldValue | undefined {
    return this.fields[id]
  }

  /** Whether the game lets the dashboard trigger `action` now. */
  canTrigger(action: string): boolean {
    return this.link === 'online' && (this.status?.actions ?? []).includes(action)
  }

  /**
   * Asks the bridge to fire one game action. Call it only from a click handler: one click, one
   * action. Resolves with the bridge's answer, or `no_game` without a connection.
   */
  trigger(action: string): Promise<ActionStatus> {
    const socket = this.socket
    if (socket === null || this.link !== 'online') return Promise.resolve('no_game')
    const request = this.nextRequest++
    const message: ClientMessage = { type: 'trigger', request, action }
    return new Promise((resolve) => {
      this.pending.set(request, resolve)
      try {
        socket.send(JSON.stringify(message))
      } catch {
        this.pending.delete(request)
        resolve('no_game')
      }
    })
  }

  /** Tells the bridge the window size, for its logs. Nothing happens without a connection. */
  reportViewport(viewport: Viewport): void {
    if (this.socket === null || this.link !== 'online') return
    const message: ClientMessage = { type: 'viewport', ...viewport }
    try {
      this.socket.send(JSON.stringify(message))
    } catch {
      // The next connection reports it again.
    }
  }

  /** How the screen is kept on in full screen, for the logs of the bridge (a tablet that sleeps). */
  reportAwake(mode: string, detail: string): void {
    if (this.socket === null || this.link !== 'online') return
    const message: ClientMessage = { type: 'keep_awake', mode, detail, agent: shortAgent(navigator.userAgent) }
    try {
      this.socket.send(JSON.stringify(message))
    } catch {
      // Only for the logs.
    }
  }

  private settle(status: ActionStatus): void {
    for (const resolve of this.pending.values()) resolve(status)
    this.pending.clear()
  }

  /** Opens the connection, then reopens it whenever it drops. */
  start(): void {
    if (!this.stopped) return
    this.stopped = false
    this.open()
  }

  /** Closes the connection and stops reconnecting. */
  stop(): void {
    this.stopped = true
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
    const socket = this.socket
    this.socket = null
    socket?.close()
    this.link = 'offline'
    this.settle('no_game')
  }

  private open(): void {
    this.link = 'connecting'
    let socket: SocketLike
    try {
      socket = this.connect(this.url)
    } catch {
      this.scheduleReconnect()
      return
    }
    this.socket = socket
    socket.onmessage = (event) => {
      if (this.socket === socket && typeof event.data === 'string') this.receive(event.data)
    }
    socket.onclose = () => {
      if (this.socket !== socket) return
      this.socket = null
      if (this.link !== 'incompatible') this.link = 'offline'
      this.settle('no_game')
      this.scheduleReconnect()
    }
    socket.onerror = () => {
      // `onclose` follows and reconnects.
    }
    socket.onopen = null
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.link === 'incompatible') return
    const delay = reconnectDelay(this.attempt, this.minDelayMs, this.maxDelayMs)
    this.attempt += 1
    this.timer = setTimeout(() => {
      this.timer = null
      if (!this.stopped) this.open()
    }, delay)
  }

  /** Handles one message; exposed for tests. */
  receive(text: string): void {
    const message = parseMessage(text)
    if (message === null) return
    this.lastMessageAt = Date.now()
    this.apply(message)
  }

  private apply(message: ServerMessage): void {
    switch (message.type) {
      case 'hello':
        if (message.protocol !== PROTOCOL_VERSION) {
          // An older or newer bridge: do not guess its messages, and do not hammer it.
          this.link = 'incompatible'
          const socket = this.socket
          this.socket = null
          socket?.close()
          return
        }
        if (this.version !== null) this.reconnections += 1
        this.version = message.version
        this.link = 'online'
        this.attempt = 0
        return
      case 'status': {
        const { type: _type, ...status } = message
        this.status = status
        return
      }
      case 'snapshot':
        this.fields = { ...localizedAll(message.fields), ...this.local }
        this.seq = message.seq
        return
      case 'delta':
        if (message.seq <= this.seq) return
        if (message.seq !== this.seq + 1) {
          // A delta went missing: the bridge sends a full snapshot on a new connection.
          this.resync()
          return
        }
        for (const [id, value] of Object.entries(message.changed)) this.fields[id] = localized(id, value)
        for (const id of message.removed) delete this.fields[id]
        this.seq = message.seq
        return
      case 'action_result': {
        const resolve = this.pending.get(message.request)
        this.pending.delete(message.request)
        resolve?.(message.status)
        return
      }
    }
  }

  private resync(): void {
    const socket = this.socket
    this.socket = null
    socket?.close()
    this.link = 'connecting'
    this.attempt = 0
    if (!this.stopped) this.open()
  }
}
