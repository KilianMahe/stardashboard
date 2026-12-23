// Captures shared by both READMEs (only used with CAPTURE_DIR set).

import { expect, type Page } from '@playwright/test'
import { join } from 'node:path'

/** The widget gallery and the statistics page (simulated history of the demo), in both READMEs. */
export async function shoot(page: Page, dir: string, lang: 'en' | 'fr'): Promise<void> {
  const name = lang === 'en' ? { gallery: 'gallery', stats: 'statistics' } : { gallery: 'galerie', stats: 'statistiques' }
  await page.getByTestId('gallery-open').click()
  await expect(page.getByTestId('gallery-model').first()).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(dir, `${name.gallery}-1920x1080.png`) })
  await page.getByTestId('gallery-close').click()
  await page.goto('/#/stats')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: join(dir, `${name.stats}-1920x1080.png`) })
}

