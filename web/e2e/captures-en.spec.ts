// Captures of the English README (docs/captures/en), in English: only with CAPTURE_DIR set.

import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { shoot } from './captures.ts'

test.use({ locale: 'en-GB', viewport: { width: 1920, height: 1080 } })

test('captures of the English README', async ({ page }) => {
  const captures = process.env.CAPTURE_DIR
  test.skip(!captures, 'CAPTURE_DIR not set')
  test.setTimeout(240_000)
  const dir = join(captures!, 'en')
  mkdirSync(dir, { recursive: true })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  // The demo flies from 90 s on: wait for the ship's weapons so every view has its data.
  await page.keyboard.press('2')
  await expect(page.getByText('Canon laser A')).toBeVisible({ timeout: 150_000 })
  for (const [key, name] of [
    ['1', 'on-foot'],
    ['2', 'pilot'],
    ['3', 'crew'],
    ['4', 'operator'],
  ] as const) {
    await page.keyboard.press(key)
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(dir, `${name}-1920x1080.png`) })
  }
  await page.goto('/#/editor')
  await page.getByTestId('screen-list').getByRole('button', { name: /^Pilot/ }).first().click()
  // A widget's settings window, opened with its pencil.
  const cell = page.getByTestId('canvas').getByRole('button', { name: /: move$/ }).nth(1)
  await cell.click()
  await page.getByTestId('widget-edit').click()
  await expect(page.getByTestId('widget-dialog')).toBeVisible()
  await page.waitForTimeout(600)
  await page.screenshot({ path: join(dir, 'editor-widget-1920x1080.png') })
  await page.keyboard.press('Escape')
  await shoot(page, dir, 'en')
})
