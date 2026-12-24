// The settings page against the demo bridge (settings in the test file `e2e-settings.json`): the
// screen chosen for a view shows in that view, a bad port is refused, and the demo takes no
// passphrase. The bridge is not restarted here. With CAPTURE_DIR set, also saves a capture of the page.

import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// The bridge keeps its settings in memory: put the defaults back, even after a failure, so that the
// other tests see the default screens.
test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {} } })
})

test('chooses the screen of a view and refuses a bad port', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const settings = page.getByTestId('settings')
  await expect(settings.getByLabel('Écran de la vue Pilote')).toBeVisible({ timeout: 120_000 })
  await expect(settings.getByRole('button', { name: 'Utiliser' })).toBeDisabled()
  if (process.env.CAPTURE_DIR) {
    mkdirSync(process.env.CAPTURE_DIR, { recursive: true })
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.screenshot({ path: join(process.env.CAPTURE_DIR, 'reglages-1920x1080.png') })
    await page.setViewportSize({ width: 1600, height: 900 })
  }

  await settings.getByLabel('Écran de la vue Pilote').selectOption({ label: 'Opérateur' })
  await settings.getByRole('button', { name: 'Enregistrer' }).click()
  // The test bridge runs on port 2950, not the default 2943: a restart is suggested.
  await expect(page.getByTestId('toasts')).toContainText(/Réglages enregistrés/)

  await page.goto('/#/')
  // The key is read once the screen is there: pressed earlier, it would be lost.
  await expect(page.locator('[data-screen]')).toBeVisible()
  await expect(async () => {
    await page.keyboard.press('2')
    await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', 'mining', { timeout: 1_000 })
  }).toPass({ timeout: 15_000 })

  await page.goto('/#/settings')
  await settings.getByLabel('Port du tableau de bord').fill('80')
  await expect(settings.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await settings.getByLabel('Écran de la vue Pilote').selectOption({ label: 'Automatique' })
  await settings.getByLabel('Port du tableau de bord').fill('2950')
  await settings.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByTestId('toasts')).toContainText('Réglages enregistrés.')
})

test('the links are edited in the settings and open in a new tab from the quick settings', async ({ page, request, baseURL }) => {
  const before = (await (await request.get('/api/settings')).json()) as { links: { name: string; url: string }[] }
  try {
    await page.goto('/#/settings')
    const links = page.getByRole('list', { name: 'Liens' })
    await expect(links.getByRole('textbox', { name: 'Nom du lien 1' })).toHaveValue(before.links[0].name)
    await page.getByRole('button', { name: 'Ajouter un lien' }).click()
    const last = before.links.length + 1
    await links.getByRole('textbox', { name: `Nom du lien ${last}` }).fill('Wiki')
    const address = links.getByRole('textbox', { name: `Adresse du lien ${last}` })
    await address.fill('http://starcitizen.tools/')
    await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    await address.fill('https://starcitizen.tools/')
    await links.getByRole('button', { name: `Monter le lien ${last}` }).click()
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(/^Réglages enregistrés/)).toBeVisible()

    await page.getByRole('button', { name: 'Paramètres' }).click()
    const wiki = page.getByRole('dialog', { name: 'Paramètres' }).getByRole('link', { name: 'Wiki' })
    await expect(wiki).toHaveAttribute('target', '_blank')
    await expect(wiki).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(wiki).toHaveAttribute('href', 'https://starcitizen.tools/')
  } finally {
    await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, links: before.links } })
  }
})

test('the hours already played are typed in the settings, and each reset says what it erases', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const play = page.getByTestId('settings-playtime')
  await expect(play).toBeVisible({ timeout: 120_000 })
  // The demo never writes the play time, and has no game logs to read.
  await expect(play).toContainText('Mode démo')
  await expect(play.getByRole('button', { name: /journaux du jeu/ })).toHaveCount(0)
  // The demo has a made-up history (about 560 h) and 120 h typed.
  const total = play.locator('.totals span').nth(1).locator('b')
  const hours = async () => Number((await total.textContent())!.replace(/[^\d h]/g, '').split(' h')[0]!.replace(/\s/g, ''))
  await expect(total).toHaveText(/^\d[\d\u202f ]* h \d\d$/)
  const before = await hours()
  expect(before).toBeGreaterThan(400)
  await play.getByLabel('Heures déjà jouées').fill('-2')
  await expect(play.getByRole('button', { name: 'Appliquer les heures' })).toBeDisabled()
  await play.getByLabel('Heures déjà jouées').fill('120,5')
  await play.getByRole('button', { name: 'Appliquer les heures' }).click()
  await expect(page.getByTestId('toasts')).toContainText('Heures déjà jouées enregistrées.')
  expect(await hours()).toBeGreaterThanOrEqual(before)
  const typed = await hours()

  // Nothing is erased before the confirmation; cancel keeps everything.
  await play.getByRole('button', { name: 'Remettre le total à zéro…' }).click()
  const confirm = play.getByRole('alertdialog')
  await expect(confirm).toContainText('seules les parties jouées à partir de maintenant seront ajoutées')
  await confirm.getByRole('button', { name: 'Annuler' }).click()
  await expect(confirm).toHaveCount(0)
  expect(await hours()).toBe(typed)
  await play.getByRole('button', { name: 'Effacer l’historique…' }).or(play.getByRole('button', { name: "Effacer l'historique…" })).click()
  await expect(play.getByRole('alertdialog')).toContainText('La liste des sessions passées est effacée')
  await play.getByRole('alertdialog').getByRole('button', { name: 'Confirmer l’effacement' }).or(play.getByRole('alertdialog').getByRole('button', { name: "Confirmer l'effacement" })).click()
  await expect(page.getByTestId('toasts')).toContainText('Historique des sessions effacé.')
  expect(await hours()).toBe(typed)
  await play.getByRole('button', { name: 'Remettre le total à zéro…' }).click()
  await play.getByRole('alertdialog').getByRole('button', { name: "Confirmer l'effacement" }).click()
  await expect(page.getByTestId('toasts')).toContainText('Temps total remis à zéro.')
  await expect(play.getByLabel('Heures déjà jouées')).toHaveValue('0')
  expect(await hours()).toBe(0)

  // The history is no longer in the Session panel (S key).
  await page.goto('/#/')
  await page.keyboard.press('s')
  await expect(page.getByTestId('session-dialog')).toBeVisible()
  await expect(page.getByTestId('session-dialog')).not.toContainText('Sessions de jeu')
})

test('all the data of the player is exported in one file, without the passphrase', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const data = page.getByTestId('settings-data')
  await expect(data).toContainText("La passphrase n'est jamais dans le fichier")
  const download = page.waitForEvent('download')
  await data.getByRole('button', { name: 'Exporter mes données' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^stardashboard-data-\d{4}-\d\d-\d\d\.json$/)
  const text = await readFile((await file.path())!, 'utf8')
  expect(text).not.toMatch(/passphrase/i)
  const json = JSON.parse(text)
  expect(json).toMatchObject({ format: 'stardashboard-export', schemaVersion: 1 })
  expect(json.settings).toHaveProperty('screens')
  expect(json.playTime.sessions.length).toBeGreaterThan(0)
  await expect(page.getByTestId('toasts')).toContainText('Données exportées dans stardashboard-data-')
})

test('a file of the export is imported after a preview, and the import can be undone', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const data = page.getByTestId('settings-data')
  const download = page.waitForEvent('download')
  await data.getByRole('button', { name: 'Exporter mes données' }).click()
  const json = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  json.screens.push({ schemaVersion: 1, id: 'e2e-import', name: 'Écran importé', view: 'pilot', grid: { columns: 12, rows: 8 }, widgets: [] })
  json.futureField = true

  // A newer file: refused, nothing shown to confirm.
  await page.getByTestId('import-file').setInputFiles({ name: 'newer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...json, schemaVersion: 9 })) })
  await expect(page.getByTestId('toasts')).toContainText('version plus récente')
  await expect(page.getByTestId('import-preview')).toHaveCount(0)

  await page.getByTestId('import-file').setInputFiles({ name: 'mine.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) })
  const preview = page.getByTestId('import-preview')
  await expect(preview).toContainText('ajoutés : Écran importé')
  await expect(preview).toContainText('Jamais importés : port, réseau local et passphrase')
  await expect(preview).toContainText('Champs inconnus ignorés : futureField')
  await expect(preview).toContainText('importer deux fois le même fichier ne change rien')
  await preview.getByTestId('import-confirm').click()
  await expect(page.getByTestId('toasts')).toContainText('Données importées')
  const screens = await (await page.request.get('/api/screens')).json()
  expect(JSON.stringify(screens)).toContain('e2e-import')

  await data.getByRole('button', { name: 'Annuler le dernier import' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Annuler le dernier import' }).click()
  await expect(page.getByTestId('toasts')).toContainText('Import annulé')
  const after = await (await page.request.get('/api/screens')).json()
  expect(JSON.stringify(after)).not.toContain('e2e-import')
})
