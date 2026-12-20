import { describe, expect, it } from 'vitest'
import { entryScript, newBuildServed } from './update'

const page = (hash: string) => `<!doctype html><script type="module" crossorigin src="/assets/index-${hash}.js"></script>`

describe('update after a bridge restart', () => {
  it('reads the entry script a page names', () => {
    expect(entryScript(page('0Rz3lNfE'))).toBe('/assets/index-0Rz3lNfE.js')
    expect(entryScript('<script type="module" src="/src/main.ts"></script>')).toBeNull()
  })

  it('sees a new build only when the served script differs', async () => {
    const running = '/assets/index-old.js'
    expect(await newBuildServed(async () => page('new'), running)).toBe(true)
    expect(await newBuildServed(async () => page('old'), running)).toBe(false)
  })

  it('stays put when anything is unknown', async () => {
    expect(await newBuildServed(async () => page('new'), null)).toBe(false)
    expect(await newBuildServed(async () => '<p>pont sans interface</p>', '/assets/index-old.js')).toBe(false)
    expect(
      await newBuildServed(async () => {
        throw new Error('offline')
      }, '/assets/index-old.js'),
    ).toBe(false)
  })
})
