// The ready-made widgets: a window of models by theme, with a search, a live preview and a short
// description, in the screen editor and in the overlay editor (without the models with buttons).
// An added model is a normal, editable widget.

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

test.afterEach(async ({ request, baseURL }) => {
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

async function newScreen(page: Page) {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 120_000 })
  await page.getByRole('button', { name: 'Nouveau' }).click()
}

test('a model is found by theme and search, and added as a normal widget with its conditions', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await newScreen(page)
  await page.getByTestId('gallery-open').click()
  const gallery = page.getByTestId('gallery')
  await expect(gallery).toBeVisible()
  const models = gallery.getByTestId('gallery-model')
  expect(await models.count()).toBeGreaterThanOrEqual(20)
  // Alerts only, then a search without accents nor case.
  await gallery.getByTestId('gallery-alerts').click()
  await expect(models.filter({ hasText: 'Vitesse et altitude' })).toHaveCount(0)
  await gallery.getByTestId('gallery-search').fill('BOUCLIERS faibles')
  await expect(models).toHaveCount(1)
  const shields = models.first()
  await expect(shields).toContainText('sous 30 %')
  await shields.getByTestId('gallery-add').click()
  await gallery.getByTestId('gallery-close').click()
  await expect(gallery).toHaveCount(0)

  // A normal widget: selected, with its pencil, its badge and its conditions in the window.
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  await expect(cell).toHaveCount(1)
  await expect(cell.getByTestId('when-badge')).toContainText('< 30')
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByRole('tab', { name: /Conditions/ }).click()
  const rule = dialog.getByTestId('when-rule')
  await expect(rule).toHaveCount(1)
  await expect(rule.getByTestId('when-value')).toHaveValue('30')
  await page.getByTestId('widget-dialog-apply').click()
})

test('the overlay editor offers the models without buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor/overlay')
  await expect(page.getByTestId('overlay-screen')).toBeVisible({ timeout: 120_000 })
  const before = await page.getByTestId('overlay-screen').locator('[data-widget]').count()
  await page.getByTestId('gallery-open').click()
  const gallery = page.getByTestId('gallery')
  await expect(gallery.locator('[data-model="atc"]')).toHaveCount(0)
  await expect(gallery.locator('[data-model="landingSwitches"]')).toHaveCount(0)
  await gallery.locator('[data-model="hungerLow"]').getByTestId('gallery-add').click()
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  await expect(page.getByTestId('overlay-screen').locator('[data-widget]')).toHaveCount(before + 1)
  await expect(page.getByTestId('overlay-screen').locator('[data-widget="bar"]').last()).toContainText('Faim')
})

for (const size of SIZES) {
  test(`the models window fits and works with a finger at ${size.name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1, hasTouch: true })
    const page = await context.newPage()
    await newScreen(page)
    await page.getByTestId('gallery-open').tap()
    const gallery = page.getByTestId('gallery')
    const box = (await gallery.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(size.width + 1)
    expect(box.y + box.height).toBeLessThanOrEqual(size.height + 1)
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1)).toBe(false)
    const close = (await page.getByTestId('gallery-close').boundingBox())!
    expect(close.height).toBeGreaterThanOrEqual(40)
    expect(close.y + close.height).toBeLessThanOrEqual(size.height + 1)
    const add = gallery.locator('[data-model="vitals"]').getByTestId('gallery-add')
    await add.scrollIntoViewIfNeeded()
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(40)
    await add.tap()
    await page.getByTestId('gallery-close').tap()
    await expect(page.getByTestId('canvas').locator('.cell[data-widget="vitals"]')).toHaveCount(1)
    await context.close()
  })
}

test('the altitude in atmosphere model shows only in an atmosphere, a condition the pencil can change', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor/overlay')
  await expect(page.getByTestId('overlay-screen')).toBeVisible({ timeout: 120_000 })
  await page.getByTestId('gallery-open').click()
  const gallery = page.getByTestId('gallery')
  const model = gallery.locator('[data-model="altitudeAtmosphere"]')
  await expect(model).toContainText('Altitude en atmosphère')
  await model.getByTestId('gallery-add').click()
  await page.keyboard.press('Escape')
  const cell = page.getByTestId('overlay-screen').locator('[data-widget="readout"]').last()
  await expect(cell.getByTestId('when-badge')).toContainText('En atmosphère')
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByRole('tab', { name: /Conditions/ }).click()
  const atmosphere = dialog.getByTestId('widget-when').getByRole('checkbox', { name: 'En atmosphère' })
  await expect(atmosphere).toBeChecked()
  await atmosphere.uncheck()
  await page.getByTestId('widget-dialog-apply').click()
  await expect(cell.getByTestId('when-badge')).toHaveCount(0)
})
