import { describe, expect, it } from 'vitest'
import { type Storage, ViewChoice } from './views.svelte'

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}

describe('ViewChoice', () => {
  it('follows the bridge in AUTO', () => {
    const choice = new ViewChoice(memory())
    expect(choice.current).toBe('on_foot')
    choice.observe('pilot')
    expect(choice.current).toBe('pilot')
    choice.observe('nonsense')
    expect(choice.current).toBe('pilot')
  })

  it('stays on a picked view until AUTO is back', () => {
    const choice = new ViewChoice(memory())
    choice.observe('pilot')
    choice.pick('mining')
    expect(choice.auto).toBe(false)
    choice.observe('crew')
    expect(choice.current).toBe('mining')
    choice.setAuto(true)
    expect(choice.current).toBe('crew')
  })

  it('keeps the view on screen when AUTO is turned off', () => {
    const choice = new ViewChoice(memory())
    choice.observe('crew')
    choice.setAuto(false)
    choice.observe('pilot')
    expect(choice.current).toBe('crew')
  })

  it('remembers the choice across reloads', () => {
    const storage = memory()
    new ViewChoice(storage).pick('crew')
    const again = new ViewChoice(storage)
    expect(again.auto).toBe(false)
    expect(again.current).toBe('crew')
    storage.data.set('stardashboard.view', '{broken')
    expect(new ViewChoice(storage).auto).toBe(true)
  })
})
