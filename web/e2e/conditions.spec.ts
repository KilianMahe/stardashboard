// Conditions on the game's data: set in the widget's window, shown as a badge in the editor, and on
// the dashboard a widget whose conditions do not hold keeps its place, empty, with nothing to click.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 90_000 })

test('a condition on the data is set in the widget window, with what it gives now', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor')
  await expect(page.getByTestId('screen-list')).toBeVisible({ timeout: 120_000 })
  await page.getByRole('button', { name: 'Nouveau' }).click()
  await page.getByTitle('Ajouter : Valeur').click()
  const cell = page.getByTestId('canvas').locator('.cell[data-widget="readout"]')
  await cell.getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByRole('tab', { name: 'Conditions' }).click()
  const panel = page.getByTestId('widget-dialog-when')

  await panel.getByTestId('when-add').click()
  const rule = panel.getByTestId('when-rule').first()
  await rule.getByRole('combobox', { name: 'Donnée 1' }).selectOption('hunger')
  await rule.getByTestId('when-op').selectOption('above')
  await rule.getByTestId('when-value').fill('-1')
  await rule.getByTestId('when-value').blur()
  // The demo sends the hunger: met now.
  await expect(rule.getByTestId('when-status')).toHaveText('Remplie maintenant', { timeout: 30_000 })
  await expect(dialog.getByRole('tab', { name: /Conditions/ })).toContainText('1')

  // A second one, on a state: « all » or « at least one ».
  await panel.getByTestId('when-add').click()
  const second = panel.getByTestId('when-rule').nth(1)
  await second.getByRole('combobox', { name: 'Donnée 2' }).selectOption('gear')
  await expect(second.getByTestId('when-op')).toHaveValue('is')
  await expect(second.getByRole('checkbox', { name: 'DEPLOYED' })).toBeVisible()
  await expect(panel.getByTestId('when-mode')).toHaveValue('all')
  await panel.getByTestId('when-mode').selectOption('any')
  await page.getByTestId('widget-dialog-apply').click()

  // In the editor the widget stays drawn, with a badge that sums its conditions up.
  await expect(cell.getByTestId('when-badge')).toContainText('Faim > -1 ou')
  await expect(cell.locator('.readout')).toBeVisible()
})

test('on the dashboard a widget shows only while its conditions hold, and a hidden one has nothing to click', async ({ page, request, baseURL }) => {
  const screen = {
    schemaVersion: 1,
    id: 'on-foot',
    name: 'Conditions',
    view: 'on_foot',
    grid: { columns: 12, rows: 8 },
    widgets: [
      { type: 'readout', x: 0, y: 0, w: 3, h: 1, field: 'hunger', title: 'Toujours', when: [{ field: 'hunger', op: 'above', value: -1 }] },
      { type: 'readout', x: 3, y: 0, w: 3, h: 1, field: 'hunger', title: 'Jamais', when: [{ field: 'hunger', op: 'below', value: -1 }] },
      { type: 'switches', x: 6, y: 0, w: 3, h: 1, fields: ['lights'], when: [{ field: 'hunger', op: 'below', value: -1 }] },
      {
        type: 'readout',
        x: 0,
        y: 1,
        w: 3,
        h: 1,
        field: 'hunger',
        title: 'Une des deux',
        when: [
          { field: 'hunger', op: 'below', value: -1 },
          { field: 'hunger', op: 'above', value: -1 },
        ],
        whenMode: 'any',
      },
    ],
  }
  const saved = await request.put('/api/screens/on-foot', { data: screen, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    await page.setViewportSize({ width: 1600, height: 900 })
    await page.goto('/')
    await page.keyboard.press('1')
    const cells = page.locator('.screen > .cell')
    await expect(cells).toHaveCount(4)
    await expect(cells.nth(0)).toContainText('Toujours', { timeout: 30_000 })
    await expect(cells.nth(3)).toContainText('Une des deux')
    // Hidden: the place stays (same grid area), empty, nothing to click nor to reach with Tab.
    await expect(cells.nth(1)).toHaveAttribute('data-hidden', 'true')
    await expect(cells.nth(1)).not.toContainText('Jamais')
    await expect(cells.nth(2)).toHaveAttribute('data-hidden', 'true')
    await expect(cells.nth(2).locator('button, [tabindex]')).toHaveCount(0)
    await expect(page.locator('.screen').getByRole('button', { name: /LIGHTS|Feux/ })).toHaveCount(0)
  } finally {
    await request.delete('/api/screens/on-foot', { headers: { Origin: baseURL! } })
  }
})
