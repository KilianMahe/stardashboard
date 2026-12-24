// The preview of the settings window (ticket 509): every setting of every widget changes it at
// once, in the screen editor and in the overlay editor. Each setting is tried on a fresh window
// (« Annuler », then the pencil again), so that one setting never hides another.

import { expect, test, type Page } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 600_000 })

test.afterEach(async ({ request, baseURL }) => {
  await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
})

interface Probe {
  /** Where the pencil of the selected widget is. */
  scope: string
  /** Controls that place the widget without changing it: its position. */
  skip: string
}

/**
 * In the page: for each control of the « Données » and « Apparence » tabs, changes it and looks
 * whether the preview (the widget's box and the line below it) changed. Returns the controls that
 * changed nothing.
 */
async function probe(page: Page, args: Probe): Promise<string[]> {
  return page.evaluate(async ({ scope, skip }) => {
    // A curve takes a sample every quarter of a second: a little longer where there is one.
    const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, document.querySelector('#widget-panel') && document.querySelector('[data-testid="widget-preview"] canvas') ? 600 : 30)))
    const q = <T extends Element>(s: string) => document.querySelector<T>(s)
    async function open(tab: string) {
      q<HTMLButtonElement>(`${scope} [data-testid="widget-edit"]`)!.click()
      await tick()
      q<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click()
      await tick()
    }
    async function cancel() {
      q<HTMLButtonElement>('[data-testid="widget-dialog-cancel"]')!.click()
      await tick()
    }
    // The markup, the drawings of the curves (canvas) and the line below.
    const snap = () => {
      const box = q('[data-testid="widget-preview"]')!
      const drawings = [...box.querySelectorAll('canvas')].map((c) => c.toDataURL()).join()
      return box.outerHTML + drawings + q('[data-testid="widget-preview-status"]')!.textContent
    }
    const skipped = () => new Set(document.querySelectorAll(skip))
    const controls = () =>
      [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('#widget-panel input, #widget-panel select')].filter(
        (el) => !el.disabled && el.type !== 'search' && !(el.dataset.testid ?? '').includes('search') && !skipped().has(el),
      )
    function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }
    function tries(el: HTMLInputElement | HTMLSelectElement): (() => void)[] {
      if (el instanceof HTMLSelectElement) {
        return [...el.options]
          .map((o) => o.value)
          .filter((v) => v !== el.value)
          .slice(0, 3)
          .map((v) => () => setValue(el, v))
      }
      if (el.type === 'checkbox' || el.type === 'radio') return [() => el.click()]
      if (el.type === 'color') return [() => setValue(el, '#ff00aa')]
      if (el.type === 'number' || el.type === 'range') {
        const step = Number(el.step) || 1
        const value = Number(el.value) || 0
        // Around the example value (42 of 100) too: a threshold shows once the value crosses it.
        // A huge one too: the quantum distance, in metres, is in the billions.
        return [value + step, value - step, value + 5 * step, 50, 100, -50, 1e12].map((v) => () => setValue(el, String(v)))
      }
      return [() => setValue(el, 'Zz 9')]
    }
    function name(el: Element): string {
      const label = el.closest('label')?.textContent?.trim().replace(/\s+/g, ' ')
      const legend = el.closest('fieldset')?.querySelector('legend')?.textContent?.trim()
      return `${legend ?? ''} › ${label || el.getAttribute('aria-label') || el.getAttribute('data-testid') || el.tagName}`
    }

    const silent: string[] = []
    for (const tab of ['data', 'look']) {
      await open(tab)
      const count = controls().length
      await cancel()
      for (let i = 0; i < count; i++) {
        let changed = false
        let label = ''
        for (let attempt = 0; !changed; attempt++) {
          await open(tab)
          const el = controls()[i]
          if (!el) {
            await cancel()
            break
          }
          label = `${tab}: ${name(el)}`
          const attempts = tries(el)
          if (attempt >= attempts.length) {
            await cancel()
            break
          }
          const before = snap()
          attempts[attempt]!()
          await tick()
          changed = snap() !== before
          await cancel()
        }
        if (!changed && label) silent.push(label)
      }
    }
    return silent
  }, args)
}

test('every setting of every screen widget shows in the preview at once', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto('/#/editor')
  await page.getByRole('button', { name: 'Nouveau' }).click()
  const add = page.locator('button[title^="Ajouter : "]')
  const types = await add.count()
  expect(types).toBeGreaterThan(30)
  const silent: string[] = []
  for (let i = 0; i < types; i++) {
    await add.nth(i).click()
    const cell = page.getByTestId('canvas').locator('.cell[data-widget]')
    await expect(cell).toHaveCount(1)
    const type = await cell.getAttribute('data-widget')
    await cell.click()
    for (const line of await probe(page, { scope: '[data-testid="canvas"]', skip: '.place label:nth-of-type(-n+2) input' })) silent.push(`${type} ${line}`)
    // Removed from its window, which the delete button closes.
    await cell.getByTestId('widget-edit').click()
    await page.getByTestId('widget-delete').click()
    await expect(cell).toHaveCount(0)
  }
  expect(silent).toEqual([])
})

test('every setting of the overlay widgets shows in the preview, the scale included', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/editor/overlay')
  const items = page.getByTestId('overlay-screen').locator('[data-widget]')
  await expect(items.first()).toBeVisible()
  const count = await items.count()
  const silent: string[] = []
  for (let i = 0; i < count; i++) {
    const item = items.nth(i)
    const type = await item.getAttribute('data-widget')
    await item.locator('.frame').click()
    for (const line of await probe(page, { scope: '[data-testid="overlay-screen"]', skip: '.overlay-item .box label:nth-of-type(-n+2) input, [data-testid="data-format"] details input' })) silent.push(`${type} ${line}`)
  }
  // The unit steps below the one shown change nothing until the value goes down to them: their
  // limits are tested in units.test.ts.
  expect(silent).toEqual([])

  // The scale Kilian tried: the content grows in the preview, in the same box.
  await items.first().locator('.frame').click()
  await items.first().getByTestId('widget-edit').click()
  const dialog = page.getByTestId('widget-dialog')
  await dialog.getByRole('tab', { name: 'Apparence' }).click()
  const zoom = () => dialog.getByTestId('widget-preview').locator('.zoom').evaluate((e) => getComputedStyle(e).zoom)
  const before = await zoom()
  await dialog.getByTestId('overlay-scale').evaluate((el: HTMLInputElement) => {
    el.value = '2'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect.poll(zoom).not.toBe(before)
})
