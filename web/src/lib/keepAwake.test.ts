import { describe, expect, it, vi } from 'vitest'
import { type AwakeHost, type AwakeMode, KeepAwake } from './keepAwake.svelte'

function host(over: Partial<AwakeHost> = {}, play: () => Promise<void> = async () => {}) {
  const state = { plays: 0, stops: 0, playing: false, time: 0, frozen: false, onpause: () => {}, check: () => {} }
  const h: AwakeHost = {
    secure: false,
    video: (onpause) => {
      state.onpause = onpause
      return {
        play: async () => {
          state.plays += 1
          await play()
          state.playing = true
        },
        stop: () => {
          state.stops += 1
          state.playing = false
        },
        playing: () => state.playing,
        time: () => (state.playing && !state.frozen ? (state.time += 0.5) : state.time),
      }
    },
    wait: async () => {},
    every: (_ms, check) => {
      state.check = check
      return () => {}
    },
    ...over,
  }
  return { h, state }
}

function reports() {
  const list: [AwakeMode, string][] = []
  return { list, report: (mode: AwakeMode, detail: string) => void list.push([mode, detail]) }
}

describe('KeepAwake', () => {
  it('says the video plays only when it moves forward', async () => {
    const { h, state } = host()
    state.frozen = true
    const r = reports()
    const awake = new KeepAwake(() => h, r.report)
    await awake.hold()
    expect(awake.mode).toBe('failed')
    expect(r.list.at(-1)).toEqual(['failed', 'video does not move (wake lock: none)'])
  })

  it('checks the video every few seconds and plays it again when it is stuck', async () => {
    const { h, state } = host()
    const r = reports()
    const awake = new KeepAwake(() => h, r.report)
    await awake.hold()
    expect(awake.mode).toBe('video')
    await awake.check()
    expect(state.plays).toBe(1)
    state.frozen = true
    await awake.check()
    expect(state.plays).toBe(2)
    expect(r.list.some(([, d]) => d.startsWith('video stuck'))).toBe(true)
  })

  it('plays the video in plain HTTP (a tablet), says why, and stops it on release', async () => {
    const { h, state } = host()
    const r = reports()
    const awake = new KeepAwake(() => h, r.report)
    const started = awake.hold()
    // Started inside the click, before any await.
    expect(state.plays).toBe(1)
    await started
    expect(awake.mode).toBe('video')
    expect(r.list.at(-1)).toEqual(['video', 'video playing (wake lock: none)'])
    awake.release()
    expect(awake.mode).toBe('off')
    expect(state.stops).toBe(1)
    expect(r.list.at(-1)).toEqual(['off', 'full screen left'])
  })

  it('uses the wake lock where the browser allows it', async () => {
    const release = vi.fn(async () => {})
    const { h, state } = host({ secure: true, wakeLock: { request: vi.fn(async () => ({ release })) } })
    const awake = new KeepAwake(() => h)
    await awake.hold()
    expect(awake.mode).toBe('wake-lock')
    expect(state.plays).toBe(0)
    awake.release()
    expect(release).toHaveBeenCalledOnce()
  })

  it('falls back to the video when the wake lock is refused, and says when nothing works', async () => {
    const refused = host({ secure: true, wakeLock: { request: vi.fn(async () => Promise.reject(new Error('no'))) } })
    const awake = new KeepAwake(() => refused.h)
    await awake.hold()
    expect(awake.mode).toBe('video')

    const blocked = new DOMException('autoplay', 'NotAllowedError')
    const r = reports()
    const broken = new KeepAwake(() => host({}, async () => Promise.reject(blocked)).h, r.report)
    await broken.hold()
    expect(broken.mode).toBe('failed')
    expect(r.list.at(-1)).toEqual(['failed', 'video refused: NotAllowedError (wake lock: none)'])
  })

  it('plays the video again when it pauses by itself, only while wanted', async () => {
    const { h, state } = host()
    const awake = new KeepAwake(() => h)
    await awake.hold()
    state.playing = false
    state.onpause()
    await Promise.resolve()
    await Promise.resolve()
    expect(state.plays).toBe(2)
    await awake.resume()
    expect(state.plays).toBe(2)
    awake.release()
    await awake.resume()
    expect(state.plays).toBe(2)
  })
})
