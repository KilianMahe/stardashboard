import { expect, it } from 'vitest'
import { pageOf } from './route.svelte'

it('reads the page from the hash', () => {
  expect(pageOf('#/debug')).toBe('debug')
  expect(pageOf('#debug')).toBe('debug')
  expect(pageOf('#/dev/ship')).toBe('ship')
  expect(pageOf('#/editor')).toBe('editor')
  expect(pageOf('#/editor/overlay')).toBe('overlayEditor')
  expect(pageOf('#/settings')).toBe('settings')
  expect(pageOf('')).toBe('home')
  expect(pageOf('#/dev/widgets')).toBe('widgets')
  expect(pageOf('#/nope')).toBe('home')
})
