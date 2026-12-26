// The overlay editor: a whole overlay set up from the interface only, then seen on the overlay page.

import { expect, test, type Locator, type Page } from '@playwright/test'

/** Selects an overlay widget and opens its settings window on a tab (« Données », « Apparence » or « Conditions »). */
async function openSettings(page: Page, widget: Locator, tab = 'Données'): Promise<Locator> {
  await widget.locator('.frame').click()
  await widget.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await expect(dialog).toBeVisible()
  if (tab !== 'Données') await dialog.getByRole('tab', { name: tab }).click()
  return dialog
}

test.afterEach(async ({ request, baseURL }) => {
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

test('sets up an overlay from the interface only', async ({ page, context }) => {
  await page.goto('/#/editor')
  await page.getByRole('link', { name: 'Overlay en jeu' }).click()
  const editor = page.getByTestId('overlay-editor')
  const screen = page.getByTestId('overlay-screen')
  await expect(screen.locator('[data-widget="session"]')).toBeVisible()

  // Turn the overlay on. In the CI (Linux) the bridge has no overlay window and says why; on a
  // Windows PC the window would open over a running game, so this step only runs in the CI.
  const showOverlay = page.getByTestId('overlay-shown')
  if (process.env.CI) {
    await showOverlay.click()
    await expect(editor.getByRole('alert').filter({ hasText: 'Windows' })).toBeVisible()
  } else await expect(showOverlay).toBeEnabled()

  // Shortcuts: chosen on the keyboard.
  const toggleKey = page.getByTestId('overlay-key-toggle')
  await toggleKey.click()
  await page.keyboard.press('Control+Alt+O')
  await expect(toggleKey).toHaveText('Ctrl+Alt+O')

  // Remove a default widget, add a compass shown only while piloting.
  await (await openSettings(page, screen.locator('[data-widget="session"]'))).getByTestId('widget-delete').click()
  await expect(screen.locator('[data-widget="session"]')).toHaveCount(0)
  await page.getByTestId('overlay-context').selectOption('pilot')
  await editor.getByRole('button', { name: 'Compas' }).click()
  const compass = screen.locator('[data-widget="compass"]')
  await expect(compass).toBeVisible()

  // Drag it to the middle of the screen, make it larger and fainter.
  const area = (await screen.boundingBox())!
  const box = (await compass.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2, { steps: 8 })
  await page.mouse.up()
  const resize = page.getByTestId('overlay-resize')
  const corner = (await resize.boundingBox())!
  await page.mouse.move(corner.x + 5, corner.y + 5)
  await page.mouse.down()
  await page.mouse.move(corner.x + 5 + area.width * 0.05, corner.y + 5 + area.height * 0.05, { steps: 5 })
  await page.mouse.up()
  const dialog = await openSettings(page, compass, 'Apparence')
  const item = dialog.getByTestId('overlay-item')
  const left = Number(await item.getByLabel('Gauche (%)').inputValue())
  expect(left).toBeGreaterThan(35)
  await page.getByTestId('overlay-opacity').fill('0.6')
  await page.getByTestId('overlay-scale').fill('1.5')
  await expect(item.getByRole('checkbox', { name: 'Pilote' })).toBeChecked()
  // Every context ticked: shown whatever the demo is doing.
  for (const name of ['À pied', 'Équipage', 'Opérateur']) await item.getByRole('checkbox', { name }).check()
  await expect(item.getByText('Affiché seulement dans les contextes cochés.')).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Titre' }).fill('Cap')
  // The preview follows each setting at once: here the scale and the title.
  await expect(dialog.getByTestId('widget-preview')).toContainText('Cap')
  await page.getByTestId('widget-dialog-apply').click()

  // Save: the overlay page shows the new layout.
  await editor.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByTestId('overlay-status')).toHaveText('Enregistré')
  const overlay = await context.newPage()
  await overlay.goto('/#/overlay')
  const shown = overlay.getByTestId('overlay').locator('[data-widget="compass"]')
  await expect(shown).toBeVisible()
  await expect(shown).toHaveCSS('opacity', '0.6')
  await expect(shown).toContainText('Cap')
  await expect(overlay.getByTestId('overlay').locator('[data-widget="session"]')).toHaveCount(0)

  // Export, then back to the default overlay and import the file again.
  const download = page.waitForEvent('download')
  await editor.getByRole('button', { name: 'Exporter' }).click()
  const file = await (await download).path()
  page.once('dialog', (dialog) => dialog.accept())
  await editor.getByRole('button', { name: "Revenir à l'overlay par défaut" }).click()
  await expect(screen.locator('[data-widget="session"]')).toBeVisible()
  await page.getByTestId('overlay-import').setInputFiles(file)
  await expect(screen.locator('[data-widget="compass"]')).toBeVisible()
  await expect(screen.locator('[data-widget="session"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Raccourcis par défaut' }).click()
  await expect(toggleKey).toHaveText('Ctrl+Shift+F10')
})

test('the shortcuts are captured from the keyboard', async ({ page }) => {
  await page.goto('/#/editor/overlay')
  const toggle = page.getByTestId('overlay-key-toggle')
  await expect(toggle).toHaveText('Ctrl+Shift+F10')
  await toggle.click()
  await expect(toggle).toContainText('Appuyez')
  await page.keyboard.press('O')
  await expect(page.getByRole('alert').filter({ hasText: 'Ajoutez Ctrl' })).toBeVisible()
  await page.keyboard.press('Control+Shift+F11')
  await expect(page.getByRole('alert').filter({ hasText: "l'autre raccourci" })).toBeVisible()
  await page.keyboard.press('Control+Alt+O')
  await expect(toggle).toHaveText('Ctrl+Alt+O')
  await page.reload()
  await expect(page.getByTestId('overlay-key-toggle')).toHaveText('Ctrl+Alt+O')
  await page.getByRole('button', { name: 'Raccourcis par défaut' }).click()
  await expect(page.getByTestId('overlay-key-toggle')).toHaveText('Ctrl+Shift+F10')
})

test('in edit mode, the widgets move on the overlay itself and the layout is saved', async ({ page, request }) => {
  await page.goto('/#/overlay')
  const overlay = page.getByTestId('overlay')
  await expect(overlay).toBeVisible()
  // Shown in every context: the demo may change context while the test runs.
  const layout = {
    schemaVersion: 1,
    name: 'Essai',
    hideWhenDisconnected: false,
    items: [{ widget: { type: 'compass', x: 0, y: 0, w: 1, h: 1 }, x: 10, y: 10, w: 20, h: 15, opacity: 1, show: [] }],
  }
  await request.put('/api/overlay', { data: layout, headers: { Origin: new URL(page.url()).origin } })
  const compass = overlay.locator('[data-widget="compass"]')
  await expect(compass).toBeVisible({ timeout: 5000 })
  await page.evaluate(() => dispatchEvent(new CustomEvent('sd-overlay-edit', { detail: true })))
  await expect(page.getByTestId('overlay-editing')).toBeVisible()
  const box = (await compass.boundingBox())!
  const size = page.viewportSize()!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + size.width * 0.3, box.y + box.height / 2 + size.height * 0.2, { steps: 6 })
  await page.mouse.up()
  await page.evaluate(() => dispatchEvent(new CustomEvent('sd-overlay-edit', { detail: false })))
  await expect(page.getByTestId('overlay-editing')).toHaveCount(0)
  await expect
    .poll(async () => ((await (await request.get('/api/overlay')).json()) as { layout: { items: { x: number; y: number }[] } }).layout.items[0])
    .toEqual(expect.objectContaining({ x: 40, y: 30 }))
})

test('the Session widget is offered and set up in the overlay editor too', async ({ page }) => {
  await page.goto('/#/editor/overlay')
  const editor = page.getByTestId('overlay-editor')
  await editor.getByRole('button', { name: 'Session', exact: true }).click()
  // The default layout already holds one: the new one is the last.
  const session = page.getByTestId('overlay-screen').locator('[data-widget="session"]').last()
  await expect(session.locator('[data-item]')).toHaveCount(5)
  await openSettings(page, session)
  await page.getByTestId('session-entries').getByLabel('Heure du PC', { exact: true }).uncheck()
  await expect(session.locator('[data-item]')).toHaveCount(4)
  await expect(session.locator('[data-item="localTime"]')).toHaveCount(0)
})

test('an overlay widget can show only during a quantum jump', async ({ page, request }) => {
  await page.goto('/#/editor/overlay')
  const screen = page.getByTestId('overlay-screen')
  const dialog = await openSettings(page, screen.locator('[data-widget="session"]'), 'Conditions')
  const when = dialog.getByTestId('widget-when')
  // The contexts are chosen above, for the item: here only the quantum jump and the atmosphere.
  await expect(when.getByRole('checkbox')).toHaveCount(2)
  await expect(when.getByLabel('En atmosphère')).toBeVisible()
  await when.getByLabel('En quantum').check()
  await expect(screen.locator('[data-widget="session"]').getByTestId('when-badge')).toBeVisible()
  // The preview stays drawn and says when the widget shows.
  await expect(dialog.getByTestId('widget-preview-status')).toContainText('En quantum')
  await page.getByTestId('widget-dialog-apply').click()
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByTestId('overlay-status')).toContainText('Enregistré')
  const saved = await (await request.get('/api/overlay')).json()
  expect(saved.layout.items.find((i: { widget: { type: string } }) => i.widget.type === 'session').widget.when).toEqual(['quantum'])
})

test('the widgets can lose their background, all of them or one by one', async ({ page, request, baseURL }) => {
  await page.goto('/#/editor/overlay')
  const screen = page.getByTestId('overlay-screen')
  // The default layout has no frames but the missile alert's, set widget by widget.
  await expect(screen.locator('.panel[data-bare="false"]')).toHaveCount(1)
  await expect(screen.locator('[data-widget="missile"] .panel')).toHaveAttribute('data-bare', 'false')
  const session = screen.locator('[data-widget="session"]')
  // Like the general setting (shown), then without frames for all, then shown for this one.
  await (await openSettings(page, session, 'Apparence')).getByTestId('overlay-item-background').selectOption('inherit')
  await page.getByTestId('widget-dialog-apply').click()
  await expect(session.locator('.panel')).toHaveAttribute('data-bare', 'false')
  await page.getByTestId('overlay-background').uncheck()
  await expect(session.locator('.panel')).toHaveAttribute('data-bare', 'true')
  await (await openSettings(page, session, 'Apparence')).getByTestId('overlay-item-background').selectOption('shown')
  await page.getByTestId('widget-dialog-apply').click()
  await expect(session.locator('.panel')).toHaveAttribute('data-bare', 'false')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByTestId('overlay-status')).toContainText('Enregistré')
  const saved = (await (await request.get('/api/overlay')).json()).layout
  expect(saved.background).toBe(false)
  expect(saved.items.find((i: { widget: { type: string } }) => i.widget.type === 'session').background).toBe(true)
  // The overlay draws them so, the text with its light shadow. Every widget in every context, so
  // that some show whatever the demo is doing.
  const everywhere = { ...saved, items: saved.items.map((i: object) => ({ ...i, show: [] })) }
  expect((await request.put('/api/overlay', { data: everywhere, headers: { Origin: baseURL! } })).ok()).toBe(true)
  await page.goto('/#/overlay')
  const bare = page.locator('.panel[data-bare="true"]').first()
  await expect(bare).toBeVisible()
  expect(await bare.evaluate((e) => [getComputedStyle(e).backgroundImage, getComputedStyle(e).borderTopColor, getComputedStyle(e).textShadow])).toEqual([
    'none',
    'rgba(0, 0, 0, 0)',
    expect.stringContaining('rgba(0, 0, 0'),
  ])
})

test('the incoming missile widget is placed in the editors, with what it waits for', async ({ page }) => {
  await page.goto('/#/editor')
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Missile entrant').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="missile"]')
  await expect(cell.getByTestId('missile-warning')).toContainText('Missile entrant')
  await expect(cell.getByTestId('when-badge')).toContainText('Pendant une alerte missile')

  await page.getByRole('link', { name: 'Overlay en jeu' }).click()
  const editor = page.getByTestId('overlay-editor')
  await editor.getByRole('button', { name: 'Missile entrant' }).click()
  // The default layout has one already: the new one comes last.
  const item = page.getByTestId('overlay-screen').locator('[data-widget="missile"]')
  await expect(item).toHaveCount(2)
  await expect(item.last().getByTestId('missile-warning')).toBeVisible()
  await expect(item.last().getByTestId('when-badge')).toContainText('Pendant une alerte missile')
})
