import { expect, it } from 'vitest'
import { pageOf } from './route.svelte'

it('reads the page from the hash', () => {
  expect(pageOf('#/debug')).toBe('debug')
  expect(pageOf('#debug')).toBe('debug')
  expect(pageOf('#/dev/ship')).toBe('ship')
  expect(pageOf('')).toBe('home')
  expect(pageOf('#/dev/widgets')).toBe('widgets')
  expect(pageOf('#/nope')).toBe('home')
})
