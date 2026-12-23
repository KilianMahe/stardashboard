// Short messages over the page (ticket 511): saving in the overlay editor and the screen editor
// shows « Enregistré » over the page, and neither the grid nor the buttons move, at every tablet
// and monitor size.

import { expect, test, type Locator, type Page } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test.afterEach(async ({ request, baseURL }) => {
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

const SIZES = [
  { width: 960, height: 600 },
  { width: 960, height: 520 },
  { width: 1280, height: 800 },
  { width: 1280, height: 720 },
  { width: 1600, height: 900 },
  { width: 1920, height: 1080 },
  { width: 1920, height: 1200 },
  { width: 2560, height: 1440 },
]

async function boxes(locators: Locator[]): Promise<string> {
  const all = await Promise.all(locators.map(async (l) => (await l.boundingBox()) ?? { x: -1, y: -1, width: 0, height: 0 }))
  return JSON.stringify(all.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]))
}

/** Changes something, saves, and checks that `fixed` stay in place before, during and after. */
async function saveWithoutMoving(page: Page, change: () => Promise<void>, fixed: Locator[]) {
  await change()
  const before = await boxes(fixed)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByTestId('toast').filter({ hasText: /enregistré/ })).toBeVisible()
  expect(await boxes(fixed)).toBe(before)
  // The message goes away by itself.
  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 8000 })
  expect(await boxes(fixed)).toBe(before)
}

for (const size of SIZES) {
  test(`saving shows a message over the page, nothing moves (${size.width}x${size.height})`, async ({ page }) => {
    await page.setViewportSize(size)
    page.on('dialog', (dialog) => void dialog.accept())

    // The overlay editor, where Kilian saw everything move.
    await page.goto('/#/editor/overlay')
    const screen = page.getByTestId('overlay-screen')
    await expect(screen.locator('[data-widget]').first()).toBeVisible()
    const buttons = [page.getByRole('button', { name: 'Enregistrer' }), page.getByRole('button', { name: 'Annuler', exact: true })]
    await saveWithoutMoving(
      page,
      async () => {
        await screen.locator('[data-widget]').first().locator('.frame').click()
        await page.keyboard.press('ArrowRight')
      },
      [screen, ...buttons],
    )

    // The screen editor.
    await page.goto('/#/editor')
    await expect(page.getByTestId('screen-list')).toBeVisible()
    await page.getByRole('button', { name: 'Nouveau' }).click()
    const canvas = page.getByTestId('canvas')
    await saveWithoutMoving(page, () => page.getByTitle('Ajouter : Valeur').click(), [canvas, ...buttons])
    await page.getByRole('button', { name: 'Supprimer', exact: true }).first().click()
  })
}
