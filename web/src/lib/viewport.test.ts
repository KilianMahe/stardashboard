import { describe, expect, it } from 'vitest'
import { shortAgent } from './viewport'

describe('shortAgent', () => {
  it('names the browser and the system', () => {
    const tablet = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    expect(shortAgent(tablet)).toBe('Chrome · Android')
    const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
    expect(shortAgent(edge)).toBe('Edge · Windows')
    expect(shortAgent('curl/8')).toBe('Navigateur')
  })
})
