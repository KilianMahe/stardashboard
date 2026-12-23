// Before the end-to-end tests: an empty folder of player screens, no settings and no overlay layout for the test bridge
// (the same paths as in playwright.config.ts).

import { mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

export const SCREENS_DIR = resolve(import.meta.dirname, '..', 'e2e-screens')

export default function setup(): void {
  rmSync(resolve(import.meta.dirname, '..', 'e2e-settings.json'), { force: true })
  // The overlay's layout, saved next to the settings.
  rmSync(resolve(import.meta.dirname, '..', 'overlay.json'), { force: true })
  // The configuration assistant's state, token and journal, next to the settings too.
  for (const name of ['mcp.json', 'mcp-token', 'backups']) rmSync(resolve(import.meta.dirname, '..', name), { recursive: true, force: true })
  rmSync(SCREENS_DIR, { recursive: true, force: true })
  mkdirSync(SCREENS_DIR, { recursive: true })
}
