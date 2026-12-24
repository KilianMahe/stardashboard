// What the top bar strip and the Session panel show (ticket 622): chosen with the pencil of the strip,
// of the panel or in the settings, kept by the bridge; nothing cut at any tablet or monitor size.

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

const ALL = ['shard', 'localTime', 'universeTime', 'ping', 'fps', 'serverFps', 'vram', 'playSession', 'playTotal']

test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, session: {} } })
})

async function setDisplay(page: Page, session: object) {
  const answer = await page.request.put('/api/settings', { headers: { Origin: new URL(page.url()).origin }, data: { port: 2950, lan: false, screens: {}, session } })
  expect(answer.ok(), await answer.text()).toBe(true)
}

test('the strip pencil chooses the values of the strip and of the panel', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')
  const strip = page.getByTestId('server-strip')
  await expect(strip.locator('.item')).toHaveCount(5)
  // The pencil shows over the strip's corner with the mouse on it, and takes no room.
  await strip.hover()
  const pencil = page.getByTestId('strip-edit')
  await expect(pencil).toBeVisible()
  const box = (await strip.boundingBox())!
  const corner = (await pencil.boundingBox())!
  expect(corner.x + corner.width / 2).toBeGreaterThan(box.x + box.width - 12)
  expect(corner.y + corner.height / 2).toBeLessThan(box.y + 12)
  await pencil.click()

  const editor = page.getByTestId('session-display')
  await expect(editor).toBeVisible()
  const stripList = editor.getByTestId('strip-entries')
  await stripList.locator('[data-entry="shard"] input').uncheck()
  await stripList.locator('[data-entry="playTotal"] input').check()
  await stripList.getByRole('button', { name: /Monter.*total/i }).click()
  await editor.getByTestId('panel-entries').locator('[data-entry="vram"] input').check()
  // The play time history is no longer a block of the panel.
  await expect(editor.getByTestId('panel-blocks').getByLabel('Historique du temps de jeu')).toHaveCount(0)
  // The connection block cannot be hidden.
  await expect(editor.getByTestId('panel-blocks').getByLabel('Télémétrie')).toBeDisabled()
  await page.getByTestId('session-display-save').click()
  await expect(page.getByTestId('toasts')).toContainText('Infos de session enregistrées')

  // The strip follows at once, in the chosen order.
  await page.keyboard.press('Escape')
  await expect(strip.locator('.item')).toHaveCount(5)
  const ids = await strip.locator('.item').evaluateAll((items) => items.map((i) => i.getAttribute('data-item')))
  expect(ids).toEqual(['sd.universe_time', 'ping', 'fps', 'sd.play_total', 'server_fps'])
  // The panel: the chosen values first, no history.
  await strip.click()
  const dialog = page.getByTestId('session-dialog')
  await expect(dialog).toContainText('Mes infos')
  await expect(dialog).not.toContainText('Sessions de jeu')

  // Kept by the bridge: another page (the tablet) shows the same.
  const other = await page.context().newPage()
  await other.goto('/')
  await expect(other.getByTestId('server-strip').locator('.item')).toHaveCount(5)
  await expect(other.getByTestId('server-strip').locator('[data-item="sd.shard"]')).toHaveCount(0)
  await other.close()
})

test('the settings page chooses them too; all unchecked keeps the bar usable', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/settings')
  const section = page.getByTestId('settings-session')
  for (const entry of ['shard', 'universeTime', 'ping', 'fps', 'serverFps']) {
    await section.getByTestId('strip-entries').locator(`[data-entry="${entry}"] input`).uncheck()
  }
  const strip = page.getByTestId('server-strip')
  await expect(strip.locator('.item')).toHaveCount(0)
  // Logo, menu and connection stay; the empty strip still opens the panel.
  await expect(page.getByTestId('home-link')).toBeVisible()
  await expect(page.locator('.badge.connection')).toBeVisible()
  await strip.click()
  await expect(page.getByTestId('session-dialog')).toBeVisible()
})

for (const size of SIZES) {
  test(`all the values in the strip: nothing cut at ${size.name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1 })
    const page = await context.newPage()
    try {
      await page.goto('/')
      await setDisplay(page, { strip: ALL })
      await page.reload()
      const strip = page.getByTestId('server-strip')
      await expect(strip.locator('.item').first()).toBeVisible()
      await page.waitForTimeout(500)
      const shown = await strip.locator('.item').count()
      const more = await page.getByTestId('strip-more').count()
      // Every value of the setting is either shown whole or counted in « +N ».
      if (shown < ALL.length) await expect(page.getByTestId('strip-more')).toHaveText(`+${ALL.length - shown}`)
      else expect(more).toBe(0)
      const box = (await strip.boundingBox())!
      for (const item of await strip.locator('.item, [data-testid="strip-more"]').all()) {
        const b = (await item.boundingBox())!
        expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1)
      }
      // The connection badge is not covered.
      const badge = (await page.locator('.badge.connection').boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(badge.x + 1)
      await expect(page.getByTestId('home-link')).toBeVisible()
    } finally {
      await context.close()
    }
  })
}
