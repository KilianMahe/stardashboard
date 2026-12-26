// The styles of the app (ticket 639): chosen in the settings with a preview, taken by every page at
// once and kept by the bridge; the overlay follows the app's style or has its own.

import { expect, type Page, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test.describe.configure({ mode: 'serial' })

test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, appearance: {} } })
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

const rootVar = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)

test('the settings choose the style of the whole app, with a preview of each', async ({ page }) => {
  await page.goto('/#/settings')
  const picker = page.getByTestId('style-picker')
  await expect(picker.locator('.choice')).toHaveCount(3)
  // Classic by default: the look of app.css.
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'classic')
  await expect(picker.getByRole('radio', { name: 'Classique' })).toBeChecked()
  // Each preview is drawn in its own style.
  await expect(picker.locator('[data-style="ambre"] .preview')).toHaveCSS('font-family', /Share Tech Mono/)
  await expect(picker.locator('[data-style="glace"] .preview .panel')).toHaveCSS('clip-path', /polygon/)

  await picker.getByRole('radio', { name: 'Ambre' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'ambre')
  expect(await rootVar(page, '--sd-accent')).toBe('#ffa940')
  await expect(page.locator('body')).toHaveCSS('font-family', /Share Tech Mono/)

  // Kept by the bridge: the home page takes it at once after a reload.
  await page.goto('/')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'ambre')
  await expect(page.locator('.screen .panel').first()).toHaveCSS('box-shadow', /inset/)
  const header = page.locator('.screen .panel header').first()
  await expect(header).toHaveCSS('background-color', 'rgb(255, 208, 138)')

  await page.goto('/#/settings')
  await page.getByTestId('style-picker').getByRole('radio', { name: 'Classique' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'classic')
  expect(await rootVar(page, '--sd-accent')).toBe('#39b6ff')
})

test('a screen keeps its own theme colors under any style', async ({ page, request, baseURL }) => {
  const answer = await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, appearance: { style: 'glace' } } })
  expect(answer.ok()).toBe(true)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'glace')
  // A theme color set on the screen element wins over the style's.
  const screen = page.locator('.screen[data-screen]')
  await screen.evaluate((el) => el.style.setProperty('--sd-panel-top', '#ff0000'))
  expect(await screen.locator('.panel').first().evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('rgb(255, 0, 0)')
})

test('the overlay takes the style of the app, or its own', async ({ page, request, baseURL }) => {
  const origin = { Origin: baseURL! }
  await request.put('/api/settings', { headers: origin, data: { port: 2950, lan: false, screens: {}, appearance: { style: 'glace' } } })
  await page.goto('/#/overlay')
  const overlay = page.getByTestId('overlay')
  await expect(overlay).toHaveAttribute('data-style', 'glace', { timeout: 5000 })
  // The lighter version: no texture over the frames.
  expect(await overlay.evaluate((el) => getComputedStyle(el).getPropertyValue('--sd-panel-texture').trim())).toBe('none')

  // The editor gives the overlay a style of its own, saved with its layout.
  const editor = await page.context().newPage()
  await editor.goto('/#/editor/overlay')
  await editor.getByTestId('overlay-style').selectOption('ambre')
  await expect(editor.getByTestId('overlay-screen')).toHaveCSS('font-family', /Share Tech Mono/)
  await editor.getByRole('button', { name: 'Enregistrer' }).first().click()
  await expect(overlay).toHaveAttribute('data-style', 'ambre', { timeout: 6000 })
  const saved = await (await request.get('/api/overlay')).json()
  expect(saved.layout.style).toBe('ambre')

  // Back to "as the app": the app's style again.
  await editor.getByTestId('overlay-style').selectOption('')
  await editor.getByRole('button', { name: 'Enregistrer' }).first().click()
  await expect(overlay).toHaveAttribute('data-style', 'glace', { timeout: 6000 })
  await editor.close()
})

test('an unknown style shows as the classic one, and a bad id is refused', async ({ page, request, baseURL }) => {
  const origin = { Origin: baseURL! }
  const later = await request.put('/api/settings', { headers: origin, data: { port: 2950, lan: false, screens: {}, appearance: { style: 'from-a-later-version' } } })
  expect(later.ok()).toBe(true)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'classic')
  const bad = await request.put('/api/settings', { headers: origin, data: { port: 2950, lan: false, screens: {}, appearance: { style: '<b>' } } })
  expect(bad.status()).toBe(400)
})

test('a screen can have its own style; the top bar and the other screens keep the app style', async ({ page, request, baseURL }) => {
  const screen = JSON.parse(readFileSync(new URL('../../screens/on-foot.json', import.meta.url), 'utf8'))
  const saved = await request.put('/api/screens/on-foot', { data: { ...screen, style: 'ambre', theme: { accent: '#ff00ff' } }, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    await page.goto('/')
    await page.keyboard.press('1')
    const view = page.locator('.screen[data-screen="on-foot"]')
    await expect(view).toHaveAttribute('data-style', 'ambre')
    await expect(view.locator('.panel').first()).toHaveCSS('font-family', /Share Tech Mono/)
    // The screen's theme colors win over its style's.
    expect(await view.evaluate((el) => getComputedStyle(el).getPropertyValue('--sd-accent').trim())).toBe('#ff00ff')
    await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'classic')
    await page.keyboard.press('2')
    await expect(page.locator('.screen[data-screen="pilot"]')).not.toHaveAttribute('data-style', /./)

    // In the editor: the same choice, drawn on the canvas.
    await page.goto('/#/editor')
    await page.getByTestId('screen-theme').locator('summary').click()
    const select = page.getByTestId('screen-style')
    await select.selectOption('glace')
    await expect(page.getByTestId('canvas')).toHaveCSS('font-family', /Oxanium/)
  } finally {
    await request.delete('/api/screens/on-foot', { headers: { Origin: baseURL! } })
  }
})

test("the style can follow the ship's manufacturer, from the player's own list", async ({ page }) => {
  test.setTimeout(200_000)
  await page.goto('/#/settings')
  const makers = page.getByTestId('maker-styles')
  // Off and empty by default: no manufacturer name is shipped.
  await expect(makers.getByTestId('maker-styles-on')).not.toBeChecked()
  await expect(makers.getByTestId('maker-style')).toHaveCount(0)
  await expect(page.getByTestId('style-order')).toContainText('Ordre de priorité')

  // The current ship's manufacturer is offered; the style follows it once in the ship.
  await makers.getByTestId('maker-use-current').click()
  await expect(makers.getByTestId('maker-name')).toHaveValue('Chantier Démo')
  await makers.getByTestId('maker-style-choice').selectOption('ambre')
  await makers.getByTestId('maker-add').click()
  await expect(makers.getByTestId('maker-style')).toHaveCount(1)
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'classic')
  await makers.getByTestId('maker-styles-on').check()
  // The demo boards its ship after 45 s and takes off at 60 s.
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', 'ambre', { timeout: 150_000 })
  await expect(makers.getByTestId('maker-use-current')).toHaveCount(0)

  // Kept by the bridge, and the overlay follows it too.
  await page.goto('/#/overlay')
  await page.reload()
  await expect(page.getByTestId('overlay')).toHaveAttribute('data-style', 'ambre', { timeout: 6000 })
})
