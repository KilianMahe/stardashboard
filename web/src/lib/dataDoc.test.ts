import { describe, expect, it } from 'vitest'
import { FIELDS } from './catalog'
import { renderDataDoc } from './dataDoc'
import { FIELD_DESCRIPTIONS } from './dataDoc.descriptions'

describe('documentation of the data and actions', () => {
  it('describes every field', () => {
    for (const def of FIELDS) expect(FIELD_DESCRIPTIONS[def.id], def.id).toBeTruthy()
  })

  it('is up to date in French and in English (pnpm docs:data writes it again)', async () => {
    await expect(renderDataDoc('fr')).toMatchFileSnapshot('../../../docs/donnees-et-actions.md')
    await expect(renderDataDoc('en')).toMatchFileSnapshot('../../../docs/data-and-actions.md')
  })
})
