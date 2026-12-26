import { describe, expect, it } from 'vitest'
import { MakerHold, makerStyle, readAppearance, sameMaker } from './appearance.svelte'

const look = { style: 'glace', byMaker: true, makers: [{ maker: 'Chantier Démo', style: 'ambre' }] }

describe('makerStyle', () => {
  it("gives the style of the ship's manufacturer, as the player listed it", () => {
    expect(makerStyle(look, 'pilot', 'Chantier Démo')).toBe('ambre')
    expect(makerStyle(look, 'crew', '  chantier   démo ')).toBe('ambre')
  })

  it('is off by default, on foot, without a manufacturer, or one not listed', () => {
    expect(makerStyle({ ...look, byMaker: undefined }, 'pilot', 'Chantier Démo')).toBeUndefined()
    expect(makerStyle(look, 'on_foot', 'Chantier Démo')).toBeUndefined()
    expect(makerStyle(look, 'pilot', undefined)).toBeUndefined()
    expect(makerStyle(look, 'pilot', '')).toBeUndefined()
    expect(makerStyle(look, 'pilot', 'Autre')).toBeUndefined()
    expect(makerStyle({ ...look, makers: [{ maker: 'Chantier Démo', style: 'later' }] }, 'pilot', 'Chantier Démo')).toBeUndefined()
  })

  it('compares names without case nor extra spaces', () => {
    expect(sameMaker('A  B', ' a b ')).toBe(true)
    expect(sameMaker('A', 'B')).toBe(false)
  })
})

describe('MakerHold', () => {
  it('keeps the last manufacturer through a short blank, not a long one', () => {
    const hold = new MakerHold(3000)
    expect(hold.update('Chantier Démo', 0)).toBe('Chantier Démo')
    expect(hold.update('', 1000)).toBe('Chantier Démo')
    expect(hold.update(undefined, 2900)).toBe('Chantier Démo')
    expect(hold.update(undefined, 3100)).toBeUndefined()
    expect(hold.update('Autre', 3200)).toBe('Autre')
  })
})

describe('readAppearance', () => {
  it('keeps only the known keys, with the right types', () => {
    expect(readAppearance(undefined)).toEqual({})
    expect(readAppearance({ style: 'ambre' })).toEqual({ style: 'ambre' })
    expect(readAppearance({ ...look, other: 1, makers: [...look.makers, { maker: 3 }] })).toEqual(look)
    expect(readAppearance({ byMaker: 'yes', makers: 'x' })).toEqual({})
  })
})
