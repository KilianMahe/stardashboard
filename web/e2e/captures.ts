// Captures shared by both READMEs (only used with CAPTURE_DIR set).

import { expect, type Page } from '@playwright/test'
import { join } from 'node:path'

const SETTINGS = { port: 2950, lan: false, screens: {} }

/** The widget gallery, the statistics page (simulated history of the demo) and the pilot view in
 * each style, in both READMEs. */
export async function shoot(page: Page, dir: string, lang: 'en' | 'fr'): Promise<void> {
  const name =
    lang === 'en'
      ? { gallery: 'gallery', stats: 'statistics', pilot: 'pilot', glace: 'ice', ambre: 'amber' }
      : { gallery: 'galerie', stats: 'statistiques', pilot: 'pilote', glace: 'glace', ambre: 'ambre' }
  await page.getByTestId('gallery-open').click()
  await expect(page.getByTestId('gallery-model').first()).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(dir, `${name.gallery}-1920x1080.png`) })
  await page.getByTestId('gallery-close').click()
  await page.goto('/#/stats')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: join(dir, `${name.stats}-1920x1080.png`) })
  const origin = new URL(page.url()).origin
  try {
    for (const style of ['glace', 'ambre'] as const) {
      const answer = await page.request.put('/api/settings', { headers: { Origin: origin }, data: { ...SETTINGS, appearance: { style } } })
      expect(answer.ok()).toBe(true)
      await page.goto('/')
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-sd-style', style)
      await page.keyboard.press('2')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: join(dir, `${name.pilot}-${name[style]}-1920x1080.png`) })
    }
  } finally {
    await page.request.put('/api/settings', { headers: { Origin: origin }, data: { ...SETTINGS, appearance: {} } })
  }
}
