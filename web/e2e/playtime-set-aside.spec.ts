// The play time file could not be read and was set aside (ticket 634): the warning shows on the
// statistics page and next to the hours in the settings, no longer in the Session panel.

import { expect, test } from '@playwright/test'

test('the set aside play time file is told on the statistics and settings pages', async ({ page }) => {
  await page.route('**/api/playtime', async (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    const answer = await route.fetch()
    const body = await answer.json()
    await route.fulfill({ response: answer, json: { ...body, setAside: 'playtime.broken-1.json' } })
  })
  await page.setViewportSize({ width: 1600, height: 900 })
  const text = /illisible : il a été mis de côté \(playtime\.broken-1\.json\)/
  await page.goto('/#/stats')
  await expect(page.getByTestId('stats').getByTestId('playtime-set-aside')).toHaveText(text)
  await page.goto('/#/settings')
  await expect(page.getByTestId('settings-playtime').getByTestId('playtime-set-aside')).toHaveText(text)
  // Not in the Session panel any more.
  await page.goto('/#/')
  await page.keyboard.press('s')
  await expect(page.getByTestId('session-dialog')).toBeVisible()
  await expect(page.getByTestId('session-dialog').getByTestId('playtime-set-aside')).toHaveCount(0)
})
