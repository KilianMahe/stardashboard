// The default screens, from `screens/*.json` at the root of the repository, embedded at build time.

import { type Screen, parseScreen } from './schema'

const files = import.meta.glob<unknown>('../../../../screens/*.json', { eager: true, import: 'default' })

/** Default screens, in view order. A screen that does not validate breaks the build's tests. */
export const DEFAULT_SCREENS: readonly Screen[] = ['on-foot', 'pilot', 'crew', 'mining'].map((id) => {
  const path = `../../../../screens/${id}.json`
  const parsed = parseScreen(files[path])
  if (!parsed.ok) throw new Error(`${path}: ${parsed.errors.join('; ')}`)
  return parsed.screen
})
