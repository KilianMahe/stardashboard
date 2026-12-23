// Captures of the French README (docs/captures): the widget gallery and the statistics page, only
// with CAPTURE_DIR set.

import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { shoot } from './captures.ts'

test.use({ locale: 'fr-FR', viewport: { width: 1920, height: 1080 } })

test('captures of the French README', async ({ page }) => {
  const dir = process.env.CAPTURE_DIR
  test.skip(!dir, 'CAPTURE_DIR not set')
  test.setTimeout(120_000)
  mkdirSync(dir!, { recursive: true })
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 60_000 })
  await shoot(page, dir!, 'fr')
})
