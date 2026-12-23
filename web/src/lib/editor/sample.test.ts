import { describe, expect, it } from 'vitest'
import { FIELDS } from '../catalog'
import { sampleFields, sampleShown } from './sample'

const def = (id: string) => FIELDS.find((f) => f.id === id)!

describe('example values of the preview', () => {
  it('gives every field of the catalog a value', () => {
    const fields = sampleFields()
    for (const f of FIELDS) expect(fields[f.id], f.id).toBeDefined()
  })

  it('sits between the low and high limits of a field, so that each limit can show', () => {
    for (const f of FIELDS) {
      const shown = sampleShown(f)
      for (const v of Object.values(f.low ?? {})) if (typeof v === 'number') expect(shown, f.id).toBeGreaterThan(v)
      for (const v of Object.values(f.high ?? {})) if (typeof v === 'number') expect(shown, f.id).toBeLessThan(v)
    }
    expect(sampleShown(def('health'))).toBe(75)
  })
})
