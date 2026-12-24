// The display format of a data (ticket 621): automatic unit, fixed unit and decimals, the steps of
// the automatic unit, the unit thresholds are typed in, and the quantum gauges that empty from the
// start of the jump. At every tablet and monitor size, the window still fits.

import { expect, type Page, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 90_000 })

const SIZES = [
  { name: '960x600', width: 960, height: 600, scale: 2 },
  { name: '960x520', width: 960, height: 520, scale: 2 },
  { name: '1280x800', width: 1280, height: 800, scale: 1.5 },
  { name: '1280x720', width: 1280, height: 720, scale: 1.5 },
  { name: '1600x900', width: 1600, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1920x1200', width: 1920, height: 1200 },
  { name: '2560x1440', width: 2560, height: 1440 },
]

const plain = (text: string | null) => (text ?? '').replace(/\s/g, ' ')

/** A new screen with one widget of `title`, its settings window open on the data `field`. */
async function openWith(page: Page, title: string, field: string) {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 120_000 })
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle(`Ajouter : ${title}`).click()
  const cell = page.getByTestId('canvas').locator('.cell').last()
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByTestId('data-row').first().locator('select').first().selectOption(field)
  return { cell, dialog }
}

test('the quantum distance follows its value, or a fixed unit with its decimals', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const { cell, dialog } = await openWith(page, 'Valeur', 'qt_dist')
  const preview = dialog.locator('.preview')
  const format = dialog.getByTestId('data-format')
  const unit = format.locator('select')
  // Automatic by default: the example jump is 3.2 billion metres.
  await expect(unit).toHaveValue('auto')
  await expect.poll(async () => plain(await preview.textContent())).toContain('3,20Gm')
  await unit.selectOption('Mm')
  await expect.poll(async () => plain(await preview.textContent())).toContain('3 200,0Mm')
  await format.getByLabel('Décimales').fill('0')
  await format.getByLabel('Décimales').blur()
  await expect.poll(async () => plain(await preview.textContent())).toContain('3 200Mm')
  // Back to automatic, Gm only from 5 Gm: still in Mm.
  await format.getByLabel('Décimales').fill('')
  await format.getByLabel('Décimales').blur()
  await unit.selectOption('auto')
  await format.getByText('Seuils de passage').click()
  await format.getByLabel('Gm à partir de').fill('5')
  await format.getByLabel('Gm à partir de').blur()
  await expect.poll(async () => plain(await preview.textContent())).toContain('3 200,0Mm')
  // Thresholds stay in the field's own unit, and say so.
  await expect(dialog.getByTestId('limits-unit')).toContainText('en m')
  await page.getByTestId('widget-dialog-apply').click()
  // On the canvas, live data: no jump under way, a dash.
  await expect.poll(async () => plain(await cell.textContent())).toContain('—')
})

test('the quantum gauges fill from the start of the jump; others ask for a maximum', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const { dialog } = await openWith(page, 'Jauge barre', 'qt_eta')
  const bar = dialog.locator('.preview .bar').first()
  // A third of the time left (95 s out of 285 s), shown in minutes.
  await expect(bar).toHaveAttribute('aria-valuemax', '285')
  await expect.poll(async () => plain(await bar.textContent())).toContain('1 min 35')
  const fill = await bar.locator('.fill').evaluate((el) => el.style.width)
  expect(parseFloat(fill)).toBeCloseTo(33.3, 0)
  await expect(dialog.getByTestId('needs-max')).toHaveCount(0)
  // The speed has no maximum from the game: the window says to type one.
  await dialog.getByTestId('data-row').first().locator('select').first().selectOption('speed')
  await expect(dialog.getByTestId('needs-max')).toBeVisible()
  await dialog.getByLabel('Maximum').fill('1000')
  await dialog.getByLabel('Maximum').blur()
  await expect(dialog.getByTestId('needs-max')).toHaveCount(0)
})

for (const size of SIZES) {
  test(`the format settings fit at ${size.name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1, hasTouch: true })
    const page = await context.newPage()
    try {
      const { dialog } = await openWith(page, 'Valeur', 'qt_eta')
      const format = dialog.getByTestId('data-format')
      await format.getByText('Seuils de passage').tap()
      await expect(format.getByLabel('min à partir de')).toBeVisible()
      const box = (await dialog.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(size.width + 1)
      expect(box.y + box.height).toBeLessThanOrEqual(size.height + 1)
      // Nothing of the settings goes past the window.
      const over = await dialog.evaluate((root) => {
        const right = root.getBoundingClientRect().right
        return Math.max(0, ...[...root.querySelectorAll('select, input, summary')].map((el) => el.getBoundingClientRect().right - right))
      })
      expect(over).toBeLessThanOrEqual(1)
      await expect.poll(async () => plain(await dialog.locator('.preview').textContent())).toContain('1 min 35')
    } finally {
      await context.close()
    }
  })
}
