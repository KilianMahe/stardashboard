// The configuration assistant (ticket 494): an AI client changes the screens and the overlay
// layout through `sd-bridge mcp`, never a value of the game nor a game action. Turned on here;
// its changes are listed, flagged when they add buttons or links, and can be undone.

import { call, type Answer } from './settings'

type Fetch = typeof fetch
const browserFetch: Fetch = (input, init) => fetch(input, init)

export type Target = { kind: 'screen'; id: string } | { kind: 'overlay' } | { kind: 'view'; view: string }

/** One change made by the assistant. */
export interface Change {
  atMs: number
  tool: string
  target: Target
  addedButtons: string[]
  links: string[]
  undone: boolean
}

export interface AssistantState {
  enabled: boolean
  /** How many changes so far (the assistant's and their undo). */
  changes: number
  /** Newest first, 20 at most. */
  journal: Change[]
  /** The bridge's program, for the client's configuration. */
  command: string | null
}

const json = (body: unknown): RequestInit => ({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export function loadAssistant(fetcher: Fetch = browserFetch): Promise<Answer<AssistantState>> {
  return call<AssistantState>('/api/mcp', { cache: 'no-store' }, fetcher)
}

export function setAssistant(enabled: boolean, fetcher: Fetch = browserFetch): Promise<Answer<AssistantState>> {
  return call<AssistantState>('/api/mcp', json({ enabled }), fetcher)
}

/** A new token: a client still using the old one is refused. */
export function renewToken(fetcher: Fetch = browserFetch): Promise<Answer<AssistantState>> {
  return call<AssistantState>('/api/mcp/token', { method: 'POST' }, fetcher)
}

/** Undoes the assistant's last change. `conflict`: the player changed the same thing since, and
 * only a confirmed undo (`force`) overwrites it. */
export async function undoChange(force: boolean, fetcher: Fetch = browserFetch): Promise<Answer<AssistantState> | { ok: false; conflict: true }> {
  let conflict = false
  const answer = await call<AssistantState>(
    '/api/mcp/undo',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force }) },
    async (input, init) => {
      const response = await fetcher(input, init)
      conflict = response.status === 409
      return response
    },
  )
  return conflict ? { ok: false, conflict: true } : answer
}

/** The number of changes, `null` when the bridge does not answer (or has no assistant). */
export async function fetchChanges(fetcher: Fetch = browserFetch): Promise<number | null> {
  const answer = await call<{ changes: number }>('/api/mcp/changes', { cache: 'no-store' }, fetcher)
  return answer.ok && typeof answer.value.changes === 'number' ? answer.value.changes : null
}

export const WATCH_MS = 3000

/** Follows the assistant's changes: `onChange` runs each time the count moves (not at the start). */
export class ChangeWatch {
  #last: number | null = null
  #timer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly onChange: () => void,
    private readonly read: () => Promise<number | null> = () => fetchChanges(),
  ) {}

  async check(): Promise<void> {
    const count = await this.read()
    if (count === null) return
    // A restarted bridge counts from 0 again: a smaller count is a new start, not a change.
    if (this.#last !== null && count > this.#last) this.onChange()
    this.#last = count
  }

  start(): void {
    void this.check()
    this.#timer = setInterval(() => void this.check(), WATCH_MS)
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer)
    this.#timer = null
  }
}

/** The client's configuration, as most MCP clients read it (`mcpServers`). */
export function clientConfig(command: string | null): string {
  const config = { mcpServers: { stardashboard: { command: command ?? 'C:\\…\\sd-bridge.exe', args: ['mcp'] } } }
  return JSON.stringify(config, null, 2)
}
