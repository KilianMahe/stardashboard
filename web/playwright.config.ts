// End-to-end tests: the interface served by the bridge in demo mode (`pnpm e2e`).
//
// The bridge must be built first (`cargo build -p sd-bridge`, after `pnpm build`); Playwright
// starts it on port 2950. Browser: CHROMIUM_PATH when set (the CI image), else Microsoft Edge on
// Windows, else Playwright's own Chromium.

import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const PORT = 2950
const exe = process.platform === 'win32' ? String.raw`.\sd-bridge.exe` : './sd-bridge'
const chromium = process.env.CHROMIUM_PATH
/** The player's screens of the test bridge: never the real ones. Emptied by `e2e/setup.ts` before the tests. */
const SCREENS_DIR = resolve(import.meta.dirname, 'e2e-screens')
/** The settings of the test bridge: never the real ones. Removed by `e2e/setup.ts`. */
const SETTINGS = resolve(import.meta.dirname, 'e2e-settings.json')

export default defineConfig({
  testDir: 'e2e',
  // One bridge and one folder of screens for every test: one test at a time.
  workers: 1,
  globalSetup: './e2e/setup.ts',
  timeout: 240_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]] : 'list',
  outputDir: 'e2e-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // The tests read the French texts; the language of the browser decides it while none is chosen.
    locale: 'fr-FR',
    trace: 'off',
    launchOptions: chromium ? { executablePath: chromium, args: ['--no-sandbox'] } : {},
    channel: !chromium && process.platform === 'win32' ? 'msedge' : undefined,
  },
  webServer: {
    command: `${exe} --demo --port ${PORT} --screens-dir "${SCREENS_DIR}" --settings "${SETTINGS}"`,
    cwd: '../bridge/target/debug',
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
