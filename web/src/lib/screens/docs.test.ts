// The example of docs/format-ecran.md is a valid screen: the documentation stays true.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { parseScreen } from './schema'

it('accepts the example of the screen format documentation', () => {
  const doc = readFileSync(resolve(import.meta.dirname, '../../../../docs/format-ecran.md'), 'utf8')
  const example = /```json\n([\s\S]*?)```/.exec(doc)?.[1]
  expect(example).toBeDefined()
  const parsed = parseScreen(JSON.parse(example!))
  expect(parsed).toMatchObject({ ok: true })
})
