// Page routing on the URL hash: works from the bridge's embedded files with no server rule.

export type Page = 'home' | 'debug' | 'widgets' | 'ship' | 'editor' | 'settings' | 'overlay' | 'overlayEditor' | 'stats'

/** The page a hash names; anything unknown is the home page. */
export function pageOf(hash: string): Page {
  const path = hash.replace(/^#\/?/, '')
  if (path === 'debug') return 'debug'
  if (path === 'editor') return 'editor'
  if (path === 'settings') return 'settings'
  if (path === 'stats') return 'stats'
  if (path === 'overlay') return 'overlay'
  if (path === 'editor/overlay') return 'overlayEditor'
  if (path === 'dev/widgets') return 'widgets'
  if (path === 'dev/ship') return 'ship'
  return 'home'
}

/** The current page, kept in step with the URL hash. */
export class Route {
  page = $state<Page>(pageOf(location.hash))

  #sync = () => {
    this.page = pageOf(location.hash)
  }

  start(): void {
    addEventListener('hashchange', this.#sync)
  }

  stop(): void {
    removeEventListener('hashchange', this.#sync)
  }
}
