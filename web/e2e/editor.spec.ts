// The screen editor against the demo bridge: customise a default screen, add, move and delete
// widgets, save to the bridge (the test folder `e2e-screens`), export, import, and refuse a bad file.
// With CAPTURE_DIR set, also saves captures of the editor (docs/captures).

import { expect, type Locator, type Page, test } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** The test bridge's folder of screens (as in playwright.config.ts and e2e/setup.ts). */
const SCREENS_DIR = resolve(import.meta.dirname, '..', 'e2e-screens')

test.describe.configure({ mode: 'serial', timeout: 60_000 })

async function openEditor(page: Page): Promise<void> {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('footer')).toContainText('Projet indépendant et non officiel')
}

/** Selects a widget of the canvas and opens its settings window on a tab. */
async function openSettings(page: Page, cell: Locator, tab = 'Données'): Promise<Locator> {
  await cell.click()
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await expect(dialog).toBeVisible()
  if (tab !== 'Données') await dialog.getByRole('tab', { name: tab }).click()
  return dialog
}

/** With CAPTURE_DIR set: a capture of the page at 1920×1080. */
async function capture(page: Page, name: string): Promise<void> {
  const dir = process.env.CAPTURE_DIR
  if (!dir) return
  mkdirSync(dir, { recursive: true })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(dir, `${name}-1920x1080.png`) })
  await page.setViewportSize({ width: 1600, height: 900 })
}

/** The editor's screen list entry named `name`. */
function entry(page: Page, name: string) {
  return page.getByTestId('screen-list').getByRole('button', { name: new RegExp(`^${name}`) })
}

/** Number of widgets of the dashboard's pilot view. */
async function pilotCells(page: Page): Promise<number> {
  await page.goto('/#/')
  await page.keyboard.press('2')
  await expect(page.locator('.screen > .cell').first()).toBeVisible()
  return page.locator('.screen > .cell').count()
}

test('customise a default screen, save it to the bridge, then restore the default', async ({ page }) => {
  await openEditor(page)
  const before = await pilotCells(page)
  await page.goto('/#/editor')

  await entry(page, 'Pilote').click()
  await expect(page.getByText('Écran par défaut : une modification crée une copie personnelle')).toBeVisible()
  await page.getByRole('button', { name: 'Personnaliser' }).click()
  await expect(page.locator('.toolbar .status')).toHaveText('Modifié')

  // Delete the first widget, with the keyboard.
  const frames = page.getByTestId('canvas').getByRole('button', { name: /: déplacer$/ })
  const widgets = await frames.count()
  await frames.first().click()
  await page.keyboard.press('Delete')
  await expect(frames).toHaveCount(widgets - 1)
  await capture(page, 'editeur')
  // The settings window of a widget, with its preview at the widget's real proportions.
  await frames.nth(1).click()
  await page.getByTestId('canvas').getByTestId('widget-edit').click()
  await capture(page, 'editeur-widget')
  await page.getByTestId('widget-dialog-cancel').click()

  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.locator('.toolbar .status')).toHaveText('Enregistré')
  await expect(entry(page, 'Pilote \\(perso\\)')).toContainText('personnel')
  expect(existsSync(join(SCREENS_DIR, 'pilote-perso.json'))).toBe(true)

  // The copy replaces the default in its view, and survives a reload.
  // The player's screens arrive a moment after the defaults: waited for, not read at once.
  await expect.poll(() => pilotCells(page)).toBe(before - 1)
  await page.reload()
  await expect.poll(() => pilotCells(page)).toBe(before - 1)

  await page.goto('/#/editor')
  await entry(page, 'Pilote \\(perso\\)').click()
  await page.getByRole('button', { name: 'Supprimer' }).click()
  await expect(entry(page, 'Pilote \\(perso\\)')).toHaveCount(0)
  expect(existsSync(join(SCREENS_DIR, 'pilote-perso.json'))).toBe(false)
  await expect.poll(() => pilotCells(page)).toBe(before)
})

/** Drags with the mouse, in several steps, from the middle of `from` to the middle of `to`. */
async function dragOnto(page: Page, from: string, to: string): Promise<void> {
  const a = (await page.locator(from).boundingBox())!
  const b = (await page.locator(to).boundingBox())!
  const [x0, y0, x1, y1] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + b.height / 2]
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * i) / 10)
  await page.mouse.up()
}

test('drags a full default screen: a widget with buttons swaps with its neighbour, in a personal copy', async ({ page }) => {
  await openEditor(page)
  await entry(page, 'Pilote').click()
  const cell = (type: string) => `[data-testid=canvas] .cell[data-widget="${type}"]`
  const area = (type: string) => page.locator(cell(type)).evaluate((el) => getComputedStyle(el).gridArea)
  // Flight mode: buttons and SVG icons; lamps: same size, to its right.
  expect(await area('flight')).toBe('6 / 7 / span 2 / span 3')
  await dragOnto(page, cell('flight'), cell('lamps'))
  await expect.poll(() => area('flight')).toBe('6 / 10 / span 2 / span 3')
  expect(await area('lamps')).toBe('6 / 7 / span 2 / span 3')
  await expect(page.locator('.toolbar input[type=text]')).toHaveValue('Pilote (perso)')
  await expect(page.locator('.toolbar .status')).toHaveText('Modifié')

  // Over two widgets: shown as refused, nothing moves.
  const before = await area('attitude')
  const a = (await page.locator(cell('attitude')).boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + (a.height * i) / 4)
  await expect(page.getByTestId('blocked')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByTestId('blocked')).toHaveCount(0)
  expect(await area('attitude')).toBe(before)
})

test('add a widget, drag it, export the screen and import it back', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  await expect(cell).toHaveCount(1)
  const area = () => cell.evaluate((el) => getComputedStyle(el).gridArea)
  const from = await area()

  // Drag by about two cells to the right and one down.
  const canvas = (await page.getByTestId('canvas').boundingBox())!
  const box = (await cell.boundingBox())!
  const [stepX, stepY] = [canvas.width / 12, canvas.height / 8]
  await page.mouse.move(box.x + 10, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(box.x + 10 + stepX, box.y + 10 + stepY / 2, { steps: 5 })
  // Mid-drag: the widget follows the pointer (a transform, its cells unchanged), an outline shows where it goes.
  await expect(cell).toHaveCSS('transform', /^matrix\(1, 0, 0, 1, [1-9]/)
  expect(await area()).toBe(from)
  await expect(page.getByTestId('target')).toBeVisible()
  await page.mouse.move(box.x + 10 + 2 * stepX, box.y + 10 + stepY, { steps: 5 })
  await page.mouse.up()
  await expect.poll(area).not.toBe(from)
  expect(await area()).toMatch(/^2 \/ 3 \//)

  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.locator('.toolbar .status')).toHaveText('Enregistré')

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter' }).click()])
  expect(download.suggestedFilename()).toBe('stardashboard-nouvel-ecran.json')
  const exported = readFileSync((await download.path())!, 'utf8')
  expect(JSON.parse(exported)).toMatchObject({ schemaVersion: 1, id: 'nouvel-ecran', widgets: [{ type: 'readout', x: 2, y: 1 }] })

  // Import the same file: it takes a new identifier and waits to be saved.
  await page.getByTestId('import').setInputFiles({ name: 'ecran.json', mimeType: 'application/json', buffer: Buffer.from(exported) })
  await expect(page.getByTestId('toasts')).toContainText('importé')
  await expect(page.getByTestId('toasts')).toContainText('nouvel-ecran-2')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.locator('.toolbar .status')).toHaveText('Enregistré')
  expect(existsSync(join(SCREENS_DIR, 'nouvel-ecran-2.json'))).toBe(true)

  for (let i = 0; i < 2; i++) {
    await entry(page, 'Nouvel écran').first().click()
    await page.getByRole('button', { name: 'Supprimer' }).click()
  }
  await expect(entry(page, 'Nouvel écran')).toHaveCount(0)
})

test('refuses a file with markup and says why', async ({ page }) => {
  await openEditor(page)
  const evil = {
    schemaVersion: 1,
    id: 'piege',
    name: '<img src=x onerror=alert(1)>',
    grid: { columns: 4, rows: 2 },
    widgets: [],
  }
  await page.getByTestId('import').setInputFiles({ name: 'piege.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(evil)) })
  const alert = page.locator('.messages')
  await expect(alert).toContainText('Import refusé : « piege.json » n’est pas un écran valide.')
  await expect(alert).toContainText('name : texte refusé')
  await expect(page.locator('img[src="x"]')).toHaveCount(0)

  await page.getByTestId('import').setInputFiles({ name: 'futur.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...evil, name: 'Futur', schemaVersion: 9 })) })
  await expect(alert).toContainText('version plus récente')
  expect(existsSync(join(SCREENS_DIR, 'piege.json'))).toBe(false)
})

test('the PC time and the shard can be chosen in a value widget', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  const select = (await openSettings(page, cell)).locator('select').filter({ has: page.locator('option[value="sd.local_time"]') })
  await expect(select.locator('option[value="sd.shard"]')).toHaveCount(1)
  await select.selectOption('sd.local_time')
  await expect(cell).toContainText(/\d\d:\d\d/)
})

test('the Session widget shows what the player ticks, in their order', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Session').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="session"]')
  await expect(cell.locator('[data-item]')).toHaveCount(5)
  const entries = (await openSettings(page, cell)).getByTestId('session-entries')
  await entries.getByLabel('Shard', { exact: true }).uncheck()
  await entries.getByLabel('Heure de l\'univers (UTC)', { exact: true }).check()
  await entries.getByRole('button', { name: 'Monter Heure de l\'univers (UTC)' }).click()
  const order = () => cell.locator('[data-item]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.item))
  await expect.poll(order).toEqual(['localTime', 'ping', 'fps', 'universeTime', 'serverFps'])
  // The last entry cannot be unticked: the widget always shows something.
  for (const name of ['Heure du PC', 'Ping', 'FPS du PC', 'Heure de l\'univers (UTC)']) await entries.getByLabel(name, { exact: true }).uncheck()
  await expect(entries.getByLabel('FPS serveur', { exact: true })).toBeDisabled()
  await expect.poll(order).toEqual(['serverFps'])
})

test('the header of a panel can be hidden from the properties', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  await expect(cell.locator('.panel header')).toHaveCount(1)
  await (await openSettings(page, cell, 'Apparence')).getByTestId('hide-header').check()
  await expect(cell.locator('.panel')).toHaveCount(1)
  await expect(cell.locator('.panel header')).toHaveCount(0)
})

test('a widget can show only during a quantum jump, with a badge in the editor', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  await expect(cell.getByTestId('when-badge')).toHaveCount(0)
  await (await openSettings(page, cell, 'Conditions')).getByTestId('widget-when').getByLabel('En quantum').check()
  await expect(cell.getByTestId('when-badge')).toHaveText(/En quantum/)
  // Still drawn in the editor, so it can be placed and set up.
  await expect(cell.locator('.readout')).toBeVisible()
})

test('a widget holds several data, side by side or one above the other', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  const dialog = await openSettings(page, cell)
  const data = dialog.getByTestId('more-data')
  await data.getByTestId('add-data').click()
  await data.getByTestId('add-data').click()
  await expect(data.getByTestId('data-row')).toHaveCount(3)
  await data.getByTestId('data-row').nth(1).locator('select').selectOption('sd.local_time')
  await expect(cell.locator('.readout')).toHaveCount(3)
  await expect(cell.locator('.multi')).toHaveAttribute('data-direction', 'horizontal')
  await dialog.getByLabel('Disposition des données').selectOption('vertical')
  await expect(cell.locator('.multi')).toHaveAttribute('data-direction', 'vertical')
  // Order and removal.
  await data.getByRole('button', { name: 'Monter la donnée 2' }).click()
  await expect(cell.locator('.readout').first()).toHaveAttribute('title', 'Heure du PC')
  await data.getByTestId('data-row').nth(2).getByRole('button', { name: 'Retirer' }).click()
  await expect(cell.locator('.readout')).toHaveCount(2)
})

test('the Session widget can show the game video memory', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Session').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="session"]')
  await expect(cell.locator('[data-item="vram"]')).toHaveCount(0)
  await (await openSettings(page, cell)).getByTestId('session-entries').getByLabel('Mémoire vidéo', { exact: true }).check()
  const vram = cell.locator('[data-item="vram"]')
  await expect(vram).toHaveText(/\d+,\d \/ 12 Go/)
  await expect(vram).toHaveAttribute('title', /jeu seul/)
})

test('data and actions are chosen by theme, and found by a search without accents', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const picker = (await openSettings(page, page.getByTestId('canvas').locator('.cell[data-widget="readout"]'))).locator('.picker').filter({ has: page.getByTestId('field-search') }).first()
  const select = picker.locator('select')
  await expect(select.locator('optgroup[label="Vol"] option[value="h2_fuel"]')).toHaveText(/Carburant hydrogène/)
  await picker.getByTestId('field-search').fill('hydrogene')
  await expect(select.locator('option[value="h2_fuel"]')).toHaveCount(1)
  await expect(select.locator('option[value="alt"]')).toHaveCount(0)
  await picker.getByTestId('field-search').fill('Quantum Fuel')
  await expect(select.locator('option[value="qt_fuel"]')).toHaveCount(1)
  await select.selectOption('qt_fuel')

  await page.getByTestId('widget-dialog-apply').click()
  await page.getByTitle('Ajouter : Boutons d’action').click()
  const actions = (await openSettings(page, page.getByTestId('canvas').locator('.cell[data-widget="actions"]'))).getByTestId('action-select').first()
  await expect(actions).toHaveValue('v_atc_request')
  await page.getByTestId('action-search').first().fill('train')
  await expect(actions.locator('option[value="v_toggle_landing_system"]')).toHaveCount(1)
  await expect(actions.locator('option[value="v_lights"]')).toHaveCount(0)
  await actions.selectOption('v_toggle_landing_system')
  await expect(actions).toHaveValue('v_toggle_landing_system')
})
