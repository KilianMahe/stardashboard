// The settings page against the demo bridge (settings in the test file `e2e-settings.json`): the
// screen chosen for a view shows in that view, a bad port is refused, and the demo takes no
// passphrase. The bridge is not restarted here. With CAPTURE_DIR set, also saves a capture of the page.

import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

// The bridge keeps its settings in memory: put the defaults back, even after a failure, so that the
// other tests see the default screens.
test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {} } })
})

test('chooses the screen of a view and refuses a bad port', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const settings = page.getByTestId('settings')
  await expect(settings.getByLabel('Écran de la vue Pilote')).toBeVisible({ timeout: 120_000 })
  await expect(settings.getByRole('button', { name: 'Utiliser' })).toBeDisabled()
  if (process.env.CAPTURE_DIR) {
    mkdirSync(process.env.CAPTURE_DIR, { recursive: true })
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.screenshot({ path: join(process.env.CAPTURE_DIR, 'reglages-1920x1080.png') })
    await page.setViewportSize({ width: 1600, height: 900 })
  }

  await settings.getByLabel('Écran de la vue Pilote').selectOption({ label: 'Opérateur' })
  await settings.getByRole('button', { name: 'Enregistrer' }).click()
  // The test bridge runs on port 2950, not the default 2943: a restart is suggested.
  await expect(settings.getByRole('status')).toHaveText(/^Réglages enregistrés/)

  await page.goto('/#/')
  await page.keyboard.press('2')
  await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', 'mining')

  await page.goto('/#/settings')
  await settings.getByLabel('Port du tableau de bord').fill('80')
  await expect(settings.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await settings.getByLabel('Écran de la vue Pilote').selectOption({ label: 'Automatique' })
  await settings.getByLabel('Port du tableau de bord').fill('2950')
  await settings.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(settings.getByRole('status')).toHaveText('Réglages enregistrés.')
})
