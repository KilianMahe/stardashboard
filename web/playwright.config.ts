// End-to-end tests: the interface served by the bridge in demo mode (`pnpm e2e`).
//
// The bridge must be built first (`cargo build -p sd-bridge`, after `pnpm build`); Playwright
// starts it on port 2950. Browser: CHROMIUM_PATH when set (the CI image), else Microsoft Edge on
// Windows, else Playwright's own Chromium.

import { defineConfig } from '@playwright/test'

const PORT = 2950
const exe = process.platform === 'win32' ? String.raw`.\sd-bridge.exe` : './sd-bridge'
const chromium = process.env.CHROMIUM_PATH

export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]] : 'list',
  outputDir: 'e2e-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    launchOptions: chromium ? { executablePath: chromium, args: ['--no-sandbox'] } : {},
    channel: !chromium && process.platform === 'win32' ? 'msedge' : undefined,
  },
  webServer: {
    command: `${exe} --demo --port ${PORT}`,
    cwd: '../bridge/target/debug',
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
