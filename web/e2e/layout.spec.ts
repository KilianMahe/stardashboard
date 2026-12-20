// Every default screen fits its cells at the usual monitor sizes: no widget cut off.
// With CAPTURE_DIR set, also saves a capture of each view at each size (docs/captures).

import { expect, type Page, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const SIZES = [
  { name: '1600x900', width: 1600, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
]

const VIEWS = [
  { key: '1', name: 'a-pied' },
  { key: '2', name: 'pilote' },
  { key: '3', name: 'equipage' },
  { key: '4', name: 'operateur' },
]

/** What does not fit in its cell: elements past their cell's box, outside a scrolling list. */
function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SLACK = 1.5
    const found = new Set<string>()
    const scrolls = (el: Element) => {
      for (let p = el.parentElement; p && !p.classList.contains('cell'); p = p.parentElement) {
        const style = getComputedStyle(p)
        if (/(auto|scroll)/.test(style.overflowY + style.overflowX)) return true
      }
      return false
    }
    for (const cell of document.querySelectorAll<HTMLElement>('.screen > .cell')) {
      const box = cell.getBoundingClientRect()
      const title = cell.querySelector('.panel header')?.textContent?.trim() || cell.dataset.widget
      for (const el of cell.querySelectorAll('*')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const past = Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom)
        if (past > SLACK && !scrolls(el)) found.add(`${title} (${Math.round(past)} px)`)
      }
    }
    return [...found]
  })
}

test('default screens fit at 1600×900, 1920×1080 and 2560×1440', async ({ page }) => {
  const captures = process.env.CAPTURE_DIR
  if (captures) mkdirSync(captures, { recursive: true })
  await page.setViewportSize(SIZES[1])
  await page.goto('/')
  // The demo flies from 90 s on: wait for the ship's weapons so every view has its data.
  await page.keyboard.press('2')
  await expect(page.getByText('Canon laser A')).toBeVisible({ timeout: 150_000 })

  const problems: string[] = []
  for (const size of SIZES) {
    await page.setViewportSize(size)
    for (const view of VIEWS) {
      await page.keyboard.press(view.key)
      await page.waitForTimeout(600)
      for (const what of await overflowing(page)) problems.push(`${size.name} ${view.name}: ${what}`)
      if (captures) await page.screenshot({ path: join(captures, `${view.name}-${size.name}.png`) })
    }
  }
  expect(problems, 'widgets cut off').toEqual([])
})

/** In each ship header sample: parts past the sample, parts on top of each other, wrapped lines. */
function shipHeaderProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SLACK = 1.5
    const found: string[] = []
    for (const sample of document.querySelectorAll<HTMLElement>('.sample')) {
      const id = sample.dataset.sample
      const box = sample.getBoundingClientRect()
      const parts = [...sample.querySelectorAll<HTMLElement>('.icon, .maker, .name, .kind, .chips li, .mode')]
      for (const part of parts) {
        const r = part.getBoundingClientRect()
        const past = Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom)
        if (past > SLACK) found.push(`${id}: ${part.className} past the header (${Math.round(past)} px)`)
        // One line of text: a wrapped name or chip is about twice its line height.
        const line = Number.parseFloat(getComputedStyle(part).lineHeight) || Number.parseFloat(getComputedStyle(part).fontSize) * 1.3
        if (!part.classList.contains('icon') && !part.classList.contains('mode') && r.height > line * 1.6)
          found.push(`${id}: "${part.textContent?.trim()}" wraps`)
      }
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++) {
          const a = parts[i]!.getBoundingClientRect()
          const b = parts[j]!.getBoundingClientRect()
          const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (x > SLACK && y > SLACK) found.push(`${id}: ${parts[i]!.className} over ${parts[j]!.className}`)
        }
    }
    return found
  })
}

test('the ship header keeps long names readable at 1600×900, 1920×1080 and 2560×1440', async ({ page }) => {
  await page.goto('/#/dev/ship')
  await expect(page.locator('.sample').first()).toBeVisible()
  const problems: string[] = []
  for (const size of SIZES) {
    await page.setViewportSize(size)
    await page.waitForTimeout(300)
    for (const what of await shipHeaderProblems(page)) problems.push(`${size.name} ${what}`)
  }
  expect(problems, 'ship header overlaps').toEqual([])
})
