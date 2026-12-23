import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BridgeClient, defaultUrl, reconnectDelay, type SocketLike } from './bridge.svelte'

class FakeSocket implements SocketLike {
  onopen: SocketLike['onopen'] = null
  onmessage: SocketLike['onmessage'] = null
  onclose: SocketLike['onclose'] = null
  onerror: SocketLike['onerror'] = null
  closed = false

  constructor(readonly url: string) {}

  readonly sent: string[] = []

  /** A message from the bridge. */
  push(message: object): void {
    this.onmessage?.({ data: JSON.stringify(message) })
  }

  /** A message from the browser. */
  send(data: string): void {
    this.sent.push(data)
  }

  drop(): void {
    this.onclose?.({})
  }

  close(): void {
    this.closed = true
  }
}

const hello = { type: 'hello', app: 'StarDashboard', version: '0.0.0', protocol: 1 }
const status = {
  type: 'status',
  game: 'connected',
  last_error: null,
  passphrase: { kind: 'demo' },
  lan: false,
  demo: true,
}
const field = (text: string) => ({ value: Number.parseFloat(text), text })

function setup() {
  const sockets: FakeSocket[] = []
  const client = new BridgeClient({
    url: 'ws://bridge/ws',
    connect: (url) => {
      const socket = new FakeSocket(url)
      sockets.push(socket)
      return socket
    },
    minDelayMs: 100,
    maxDelayMs: 1000,
  })
  client.start()
  return { client, sockets, last: () => sockets[sockets.length - 1] }
}

describe('BridgeClient', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('goes online on hello and keeps the bridge status', () => {
    const { client, last } = setup()
    expect(client.link).toBe('connecting')
    expect(last().url).toBe('ws://bridge/ws')
    last().push(hello)
    last().push(status)
    expect(client.link).toBe('online')
    expect(client.version).toBe('0.0.0')
    expect(client.status?.game).toBe('connected')
    expect(client.status?.demo).toBe(true)
  })

  it("counts the hellos after the first one", () => {
    const { client, last } = setup()
    last().push(hello)
    expect(client.reconnections).toBe(0)
    last().push(hello)
    expect(client.reconnections).toBe(1)
  })

  it('applies a snapshot then deltas in sequence', () => {
    const { client, last } = setup()
    last().push(hello)
    last().push({ type: 'snapshot', seq: 4, fields: { heart_rate: field('72 BPM'), speed: field('0 m/s') } })
    last().push({ type: 'delta', seq: 5, changed: { heart_rate: field('75 BPM') }, removed: ['speed'] })
    expect(client.field('heart_rate')?.text).toBe('75 BPM')
    expect(client.field('speed')).toBeUndefined()
    expect(client.seq).toBe(5)
    // Old or repeated deltas change nothing.
    last().push({ type: 'delta', seq: 5, changed: { heart_rate: field('90 BPM') }, removed: [] })
    expect(client.field('heart_rate')?.text).toBe('75 BPM')
  })

  it('reconnects for a fresh snapshot when a delta is missing', () => {
    const { client, sockets, last } = setup()
    last().push(hello)
    last().push({ type: 'snapshot', seq: 1, fields: {} })
    last().push({ type: 'delta', seq: 3, changed: { heart_rate: field('80 BPM') }, removed: [] })
    expect(sockets[0].closed).toBe(true)
    expect(sockets).toHaveLength(2)
    expect(client.field('heart_rate')).toBeUndefined()
  })

  it('reconnects with a growing delay after the bridge drops', () => {
    const { client, sockets, last } = setup()
    last().drop()
    expect(client.link).toBe('offline')
    vi.advanceTimersByTime(99)
    expect(sockets).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(sockets).toHaveLength(2)
    last().drop()
    vi.advanceTimersByTime(199)
    expect(sockets).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(sockets).toHaveLength(3)
    // A successful hello resets the delay.
    last().push(hello)
    last().drop()
    vi.advanceTimersByTime(100)
    expect(sockets).toHaveLength(4)
  })

  it('stops on a bridge with another protocol version', () => {
    const { client, sockets, last } = setup()
    last().push({ ...hello, protocol: 2 })
    expect(client.link).toBe('incompatible')
    expect(sockets[0].closed).toBe(true)
    vi.advanceTimersByTime(10_000)
    expect(sockets).toHaveLength(1)
  })

  it('stops reconnecting once stopped', () => {
    const { client, sockets, last } = setup()
    client.stop()
    last().drop()
    vi.advanceTimersByTime(10_000)
    expect(sockets).toHaveLength(1)
    expect(client.link).toBe('offline')
  })

  it('sends one trigger per call and resolves with the bridge answer', async () => {
    const { client, last } = setup()
    last().push(hello)
    last().push({ ...status, actions: ['v_lights'] })
    expect(client.canTrigger('v_lights')).toBe(true)
    expect(client.canTrigger('v_self_destruct')).toBe(false)
    const result = client.trigger('v_lights')
    expect(last().sent).toHaveLength(1)
    const sent = JSON.parse(last().sent[0])
    expect(sent).toEqual({ type: 'trigger', request: sent.request, action: 'v_lights' })
    last().push({ type: 'action_result', request: sent.request, action: 'v_lights', status: 'ok' })
    await expect(result).resolves.toBe('ok')
  })

  it('answers no_game without a bridge, and when the bridge drops', async () => {
    const { client, last } = setup()
    await expect(client.trigger('v_lights')).resolves.toBe('no_game')
    last().push(hello)
    const pending = client.trigger('v_lights')
    last().drop()
    await expect(pending).resolves.toBe('no_game')
  })

  it('ignores messages that are not the protocol', () => {
    const { client, last } = setup()
    last().onmessage?.({ data: 'not json' })
    last().onmessage?.({ data: '{"type":"other"}' })
    expect(client.lastMessageAt).toBe(0)
  })
})

describe('helpers', () => {
  it('doubles the delay up to the cap', () => {
    expect([0, 1, 2, 3, 4, 10].map((n) => reconnectDelay(n))).toEqual([500, 1000, 2000, 4000, 5000, 5000])
  })

  it('builds the WebSocket address from the page', () => {
    expect(defaultUrl({ protocol: 'http:', host: '127.0.0.1:2943' })).toBe('ws://127.0.0.1:2943/ws')
    expect(defaultUrl({ protocol: 'https:', host: 'pc:2943' })).toBe('wss://pc:2943/ws')
  })
})

describe('play time fields', () => {
  it('are shown in the language of the page', async () => {
    const { locale } = await import('./i18n/index.svelte')
    const before = locale.lang
    locale.lang = 'en'
    try {
      const { client, last } = setup()
      last().push(hello)
      last().push({ type: 'snapshot', seq: 1, fields: { 'sd.play_total': { value: 7500, text: '2 h 05' } } })
      expect(client.field('sd.play_total')?.text).toBe('2h 05')
      last().push({ type: 'delta', seq: 2, changed: { 'sd.play_session': { value: 60, text: '0 h 01' } }, removed: [] })
      expect(client.field('sd.play_session')?.text).toBe('0h 01')
      client.stop()
    } finally {
      locale.lang = before
    }
  })
})

describe('fields made in the browser', () => {
  it('keeps them across snapshots', () => {
    const { client, last } = setup()
    last().push(hello)
    client.setLocal('sd.local_time', { value: 60, text: '01:00' })
    expect(client.field('sd.local_time')?.text).toBe('01:00')
    last().push({ type: 'snapshot', seq: 1, fields: { speed: field('1 m/s') } })
    expect(client.field('sd.local_time')?.text).toBe('01:00')
    expect(client.field('speed')?.text).toBe('1 m/s')
    client.stop()
  })
})
