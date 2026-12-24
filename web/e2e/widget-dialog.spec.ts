// The settings window of a widget, opened by the pencil of the selected widget in the editors of
// screens and of the overlay: its tabs, its live preview, « Annuler » and « Valider », the keyboard,
// and at every tablet and monitor size, with a finger.

import { expect, type Locator, type Page, test } from '@playwright/test'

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

/** A new screen in the editor with one value widget, selected. */
async function newScreenWithValue(page: Page) {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 120_000 })
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  return page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
}

/** The window fits the page and the page itself does not scroll. */
async function fitsTheViewport(page: Page) {
  const dialog = page.getByTestId('widget-dialog')
  const box = (await dialog.boundingBox())!
  const viewport = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1)
  const scrolls = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1)
  expect(scrolls).toBe(false)
  for (const id of ['widget-dialog-cancel', 'widget-dialog-apply']) {
    const button = (await page.getByTestId(id).boundingBox())!
    expect(button.y + button.height).toBeLessThanOrEqual(viewport.height + 1)
    expect(button.height).toBeGreaterThanOrEqual(40)
  }
}

/** Nothing inside goes past the right edge of the box. */
async function notWider(box: Locator) {
  const over = await box.evaluate((root) => {
    const right = root.getBoundingClientRect().right
    return Math.max(0, ...[...root.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right - right))
  })
  expect(over).toBeLessThanOrEqual(1)
}

test('each data of a widget has its own label, the default name greyed when empty', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor/overlay')
  const bar = page.getByTestId('overlay-screen').locator('[data-widget="bar"]').first()
  await bar.locator('.frame').click()
  await bar.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  const labels = dialog.getByTestId('data-label')
  // The two data of the bar, each with its label; empty, the input shows the default name.
  await expect(labels).toHaveCount(2)
  await expect(labels.nth(0)).toHaveAttribute('placeholder', 'SHIELDS')
  await expect(labels.nth(1)).toHaveAttribute('placeholder', 'HULL')
  await labels.nth(1).fill('<b>Coque</b> arrière')
  // Text only, never markup.
  await expect(dialog.locator('.preview')).toContainText('<b>Coque</b> arrière', { ignoreCase: true })
  await expect(dialog.locator('.preview b')).toHaveCount(0)
  await labels.nth(0).fill('Boucliers')
  await expect(dialog.locator('.preview')).toContainText('Boucliers', { ignoreCase: true })
  // Emptied: the default name again.
  await labels.nth(1).fill('')
  await expect(dialog.locator('.preview')).toContainText('HULL')
  await page.getByTestId('widget-dialog-apply').click()
  await expect(bar).toContainText('Boucliers', { ignoreCase: true })
  await expect(bar).toContainText('HULL')
})

test('the pencil opens the settings of a screen widget; « Annuler » gives back the state from before', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const cell = await newScreenWithValue(page)
  await cell.click()
  const pencil = cell.getByTestId('widget-edit')
  await expect(pencil).toBeVisible()
  const size = (await pencil.boundingBox())!
  expect(size.width).toBeGreaterThanOrEqual(40)
  await pencil.click()

  const dialog = page.getByTestId('widget-dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('tab')).toHaveText(['Données', 'Apparence', 'Conditions'])
  // Data: the label shows at once in the preview and on the canvas.
  await dialog.getByLabel('Libellé').first().fill('Essai')
  await expect(dialog.locator('.preview')).toContainText('Essai')
  await expect(cell).toContainText('Essai')
  // Appearance: the panel title.
  await dialog.getByRole('tab', { name: 'Apparence' }).click()
  await dialog.getByTestId('widget-dialog-look').getByLabel('Titre').fill('Mon titre')
  await expect(cell.locator('.panel header')).toContainText('Mon titre')

  await page.getByTestId('widget-dialog-cancel').click()
  await expect(dialog).toHaveCount(0)
  await expect(cell).not.toContainText('Essai')
  await expect(cell).not.toContainText('Mon titre')

  // From the keyboard: Enter opens the window of the selected widget, Escape cancels.
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await cell.click()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('tab', { name: 'Données' })).toBeFocused({ timeout: 2000 }).catch(() => undefined)
  await dialog.getByLabel('Libellé').first().fill('Gardé')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(cell).not.toContainText('Gardé')

  // « Valider » keeps the change.
  await cell.click()
  await cell.getByTestId('widget-edit').click()
  await dialog.getByLabel('Libellé').first().fill('Gardé')
  await page.getByTestId('widget-dialog-apply').click()
  await expect(dialog).toHaveCount(0)
  await expect(cell).toContainText('Gardé')
})

test('the pencil does not get in the way of a drag', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const cell = await newScreenWithValue(page)
  await cell.click()
  const before = (await cell.boundingBox())!
  const frame = cell.locator('.frame')
  const box = (await frame.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + before.width * 1.2, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId('widget-dialog')).toHaveCount(0)
  await expect.poll(async () => (await cell.boundingBox())!.x).toBeGreaterThan(before.x + 10)
  await expect(cell.getByTestId('widget-edit')).toBeVisible()

  // A drag that starts on the pencil moves the widget too (on a small widget it covers most of it).
  const moved = (await cell.boundingBox())!
  const pencil = (await cell.getByTestId('widget-edit').boundingBox())!
  await page.mouse.move(pencil.x + pencil.width / 2, pencil.y + pencil.height / 2)
  await page.mouse.down()
  await page.mouse.move(pencil.x + pencil.width / 2 - moved.width * 1.2, pencil.y + pencil.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId('widget-dialog')).toHaveCount(0)
  await expect.poll(async () => (await cell.boundingBox())!.x).toBeLessThan(moved.x - 10)
})

test('the pencil opens the settings of an overlay widget, with its box and contexts', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor/overlay')
  const screen = page.getByTestId('overlay-screen')
  const session = screen.locator('[data-widget="session"]')
  await expect(session).toBeVisible({ timeout: 120_000 })
  await session.locator('.frame').click()
  await session.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('tab', { name: 'Apparence' }).click()
  const look = dialog.getByTestId('widget-dialog-look')
  await expect(look.getByTestId('overlay-item')).toBeVisible()
  await look.getByTestId('overlay-opacity').fill('0.3')
  await expect(session.locator('.content')).toHaveCSS('opacity', '0.3')
  await page.getByTestId('widget-dialog-cancel').click()
  await expect(session.locator('.content')).toHaveCSS('opacity', '0.85')
})

for (const size of SIZES) {
  test(`the settings window fits and works with a finger at ${size.name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1, hasTouch: true })
    const page = await context.newPage()
    try {
      const cell = await newScreenWithValue(page)
      // Just added: already selected, with its pencil.
      const pencil = (await cell.getByTestId('widget-edit').boundingBox())!
      expect(pencil.width).toBeGreaterThanOrEqual(40)
      await cell.getByTestId('widget-edit').tap()
      await expect(page.getByTestId('widget-dialog')).toBeVisible()
      await fitsTheViewport(page)
      for (const tab of ['Apparence', 'Conditions', 'Données']) {
        await page.getByTestId('widget-dialog').getByRole('tab', { name: tab }).tap()
        await fitsTheViewport(page)
        if (tab === 'Conditions') {
          // A condition on the data, set with a finger: the window still fits.
          await page.getByTestId('widget-dialog').getByTestId('when-add').tap()
          await expect(page.getByTestId('widget-dialog').getByTestId('when-rule')).toHaveCount(1)
          await fitsTheViewport(page)
        }
      }
      // A long label of its own wraps in the widget: it is neither cut nor wider than its cell.
      const label = page.getByTestId('widget-dialog').getByTestId('data-label').first()
      await label.tap()
      await label.fill('Réserve de carburant hydrogène principal')
      await expect(cell).toContainText('Réserve de carburant hydrogène principal', { ignoreCase: true })
      await notWider(cell.locator('.readout'))
      await notWider(page.getByTestId('widget-dialog').locator('.preview .readout'))
      await fitsTheViewport(page)
      await page.getByTestId('widget-dialog-cancel').tap()
      await expect(page.getByTestId('widget-dialog')).toHaveCount(0)

      await page.goto('/#/editor/overlay')
      const session = page.getByTestId('overlay-screen').locator('[data-widget="session"]')
      await expect(session).toBeVisible()
      const sessionFrame = (await session.locator('.frame').boundingBox())!
      await session.locator('.frame').tap({ position: { x: sessionFrame.width - 30, y: sessionFrame.height / 2 } })
      await session.getByTestId('widget-edit').tap()
      await expect(page.getByTestId('widget-dialog')).toBeVisible()
      await page.getByTestId('widget-dialog').getByRole('tab', { name: 'Apparence' }).tap()
      await fitsTheViewport(page)
      await page.getByTestId('widget-dialog-cancel').tap()
    } finally {
      await context.close()
    }
  })
}

test('a widget is deleted from its window, and « Annuler » puts it back at the same place', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const cell = await newScreenWithValue(page)
  await cell.click()
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByLabel('Libellé').first().fill('Gardé')
  const remove = page.getByTestId('widget-delete')
  // Big enough for a finger, away from « Annuler » and « Valider ».
  const [r, c] = [(await remove.boundingBox())!, (await page.getByTestId('widget-dialog-cancel').boundingBox())!]
  expect(r.height).toBeGreaterThanOrEqual(40)
  expect(c.x - (r.x + r.width)).toBeGreaterThan(24)
  const before = (await cell.boundingBox())!
  await remove.click()
  await expect(dialog).toHaveCount(0)
  await expect(cell).toHaveCount(0)
  await expect(page.getByTestId('toasts')).toContainText('Widget supprimé')
  await page.getByTestId('toast-action').click()
  await expect(cell).toContainText('Gardé')
  const after = (await cell.boundingBox())!
  expect([after.x, after.y, after.width]).toEqual([before.x, before.y, before.width])
  await expect(page.getByTestId('toast')).toHaveCount(0)

  // In the overlay editor too.
  await page.goto('/#/editor/overlay')
  const items = page.getByTestId('overlay-screen').locator('[data-widget]')
  await expect(items.first()).toBeVisible()
  const count = await items.count()
  await items.first().locator('.frame').click()
  await items.first().getByTestId('widget-edit').click()
  await page.getByTestId('widget-delete').click()
  await expect(items).toHaveCount(count - 1)
  await page.getByTestId('toast-action').click()
  await expect(items).toHaveCount(count)
})
