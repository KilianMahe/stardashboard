// After the bridge restarts, the open page may still run the previous interface: the WebSocket
// reconnects on its own and the page is never fetched again. On each reconnection we fetch the
// page and compare the script it names with the one running; a different one means a new build.

/** The entry script a page names (`/assets/index-<hash>.js`), or `null` (dev server, no build). */
export function entryScript(html: string): string | null {
  return /\/assets\/index-[\w-]+\.js/.exec(html)?.[0] ?? null
}

/** The entry script of the running page. */
export function runningScript(doc: Document = document): string | null {
  for (const script of doc.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')) {
    const found = entryScript(script.getAttribute('src') ?? '')
    if (found) return found
  }
  return null
}

/**
 * Whether the bridge now serves another build than the running one. Never reloads by itself, and
 * says `false` when anything is unknown (dev server, fetch error).
 */
export async function newBuildServed(fetchPage: () => Promise<string>, running: string | null): Promise<boolean> {
  if (running === null) return false
  try {
    const served = entryScript(await fetchPage())
    return served !== null && served !== running
  } catch {
    return false
  }
}
