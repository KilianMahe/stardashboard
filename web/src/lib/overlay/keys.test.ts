import { describe, expect, it } from 'vitest'
import { capture, keyName, sameCombo } from './keys'

const press = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) =>
  capture({ code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods })

describe('overlay shortcuts', () => {
  it('names the keys the bridge takes', () => {
    expect(keyName('KeyO')).toBe('O')
    expect(keyName('Digit7')).toBe('7')
    expect(keyName('F10')).toBe('F10')
    expect(keyName('Numpad5')).toBe('Num5')
    expect(keyName('PageDown')).toBe('PageDown')
    expect(keyName('Space')).toBeNull()
    expect(keyName('F25')).toBeNull()
  })

  it('captures a combination as the bridge writes it', () => {
    expect(press('F10', { ctrlKey: true, shiftKey: true })).toEqual({ combo: 'Ctrl+Shift+F10' })
    expect(press('KeyO', { altKey: true, metaKey: true })).toEqual({ combo: 'Alt+Win+O' })
    expect(press('F13')).toEqual({ combo: 'F13' })
    expect(press('ShiftLeft', { shiftKey: true })).toEqual({ waiting: true })
    expect(press('KeyO')).toEqual({ error: 'modifier' })
    expect(press('Space', { ctrlKey: true })).toEqual({ error: 'key' })
    expect(sameCombo('Ctrl+O', ' ctrl + o')).toBe(true)
  })
})
