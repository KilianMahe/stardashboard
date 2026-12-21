// The in-game overlay page: transparent, the player's layout of real widgets, read only, loaded
// again when the editor saves a new layout, each widget shown in its contexts.

import { expect, test, type APIRequestContext } from '@playwright/test'

const item = (type: string, show: string[], x = 10) => ({
  widget: { type, x: 0, y: 0, w: 1, h: 1, title: type },
  x,
  y: 10,
  w: 20,
  h: 15,
  opacity: 0.5,
  show,
})

async function saveLayout(request: APIRequestContext, origin: string, items: object[]) {
  const layout = { schemaVersion: 1, name: 'Essai', hideWhenDisconnected: false, items }
  const saved = await request.put('/api/overlay', { data: layout, headers: { Origin: origin } })
  expect(saved.status()).toBe(200)
}

test.afterEach(async ({ request, baseURL }) => {
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

test('the overlay page is transparent and holds widgets without buttons', async ({ page }) => {
  await page.goto('/#/overlay')
  const overlay = page.getByTestId('overlay')
  await expect(overlay).toBeVisible()
  await expect(overlay.getByRole('button')).toHaveCount(0)
  // No top bar, no footer: only the widgets over the game.
  await expect(page.locator('footer')).toHaveCount(0)
  const background = await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundImage])
  expect(background).toEqual(['rgba(0, 0, 0, 0)', 'none'])
})

test('the overlay follows a layout saved on the bridge', async ({ page, request, baseURL }) => {
  await page.goto('/#/overlay')
  const overlay = page.getByTestId('overlay')
  await expect(overlay).toBeVisible()
  await saveLayout(request, baseURL!, [item('compass', [])])
  const compass = overlay.locator('[data-widget="compass"]')
  await expect(compass).toBeVisible({ timeout: 5000 })
  await expect(compass).toHaveCSS('opacity', '0.5')
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
  await expect(compass).toHaveCount(0, { timeout: 5000 })
})

test('each widget shows only in its contexts', async ({ page, request, baseURL }) => {
  await page.goto('/#/overlay')
  const overlay = page.getByTestId('overlay')
  // The context the demo is in now (it walks through all of them).
  await expect(overlay).toHaveAttribute('data-view', /^(on_foot|pilot|crew|mining)$/)
  const view = (await overlay.getAttribute('data-view'))!
  const other = view === 'pilot' ? 'mining' : 'pilot'
  await saveLayout(request, baseURL!, [item('compass', [view]), item('gmeter', [other], 50)])
  // What shows matches the context of the moment, even if the demo moves on meanwhile.
  await expect
    .poll(
      () =>
        overlay.evaluate((el) => {
          const shown = [...el.querySelectorAll<HTMLElement>(':scope > .item')].map((i) => i.dataset.widget)
          return `${(el as HTMLElement).dataset.view}:${shown.join(',')}`
        }),
      { timeout: 5000 },
    )
    .toMatch(new RegExp(`^(${view}:compass|${other}:gmeter|(?!${view}:|${other}:)\\w*:)$`))
})

test('the FPS measure is a button of the editor, checked by the bridge', async ({ page, request, baseURL }) => {
  await page.goto('/#/editor/overlay')
  await expect(page.getByTestId('overlay-bench')).toBeVisible()
  const idle = await (await request.get('/api/overlay/bench')).json()
  expect(idle).toMatchObject({ running: false, cycles: 0 })
  const tooShort = await request.post('/api/overlay/bench', { data: { phaseSeconds: 5 }, headers: { Origin: baseURL! } })
  expect(tooShort.status()).toBe(400)
  const elsewhere = await request.post('/api/overlay/bench', { data: { phaseSeconds: 30 }, headers: { Origin: 'https://example.com' } })
  expect(elsewhere.status()).toBe(403)
})

test('a widget without a title, or with its header hidden, has no empty title line', async ({ page, request, baseURL }) => {
  await saveLayout(request, baseURL!, [
    { widget: { type: 'bar', x: 0, y: 0, w: 1, h: 1, field: 'shields' }, x: 5, y: 5, w: 20, h: 10, opacity: 1, show: [] },
    { widget: { type: 'bar', x: 0, y: 0, w: 1, h: 1, field: 'hull', title: 'Coque', hideHeader: true }, x: 5, y: 20, w: 20, h: 10, opacity: 1, show: [] },
    { widget: { type: 'bar', x: 0, y: 0, w: 1, h: 1, field: 'h2_fuel', title: 'Carburant' }, x: 5, y: 35, w: 20, h: 10, opacity: 1, show: [] },
  ])
  await page.goto('/#/overlay')
  const items = page.locator('[data-widget="bar"]')
  await expect(items).toHaveCount(3)
  await expect(items.nth(0).locator('header')).toHaveCount(0)
  await expect(items.nth(1).locator('header')).toHaveCount(0)
  await expect(items.nth(2).locator('header')).toHaveCount(1)
})
