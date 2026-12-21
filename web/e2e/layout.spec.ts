// Every default screen shows whole at the usual monitor and tablet sizes: nothing cut off, no text
// on top of another.
// With CAPTURE_DIR set, also saves a capture of each view at each size (docs/captures).

import { expect, type Page, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const SIZES = [
  // Tablets: a 1920 × 1200 screen at device pixel ratio 1.5 and 2, in full screen and with the
  // browser's address and status bars (about 80 px).
  { name: '960x600', width: 960, height: 600, scale: 2 },
  { name: '960x520', width: 960, height: 520, scale: 2 },
  { name: '1280x800', width: 1280, height: 800, scale: 1.5 },
  { name: '1280x720', width: 1280, height: 720, scale: 1.5 },
  { name: '1600x900', width: 1600, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1920x1200', width: 1920, height: 1200 },
  { name: '2560x1440', width: 2560, height: 1440 },
]

const VIEWS = [
  { key: '1', name: 'a-pied' },
  { key: '2', name: 'pilote' },
  { key: '3', name: 'equipage' },
  { key: '4', name: 'operateur' },
]

/**
 * What a widget does not show whole: an element cut by its cell or by a box that hides its
 * overflow (outside a scrolling list), or a text on top of another text.
 */
function problemsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SLACK = 1.5
    const found = new Set<string>()
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const style = getComputedStyle(el)
      return style.visibility !== 'hidden' && style.opacity !== '0'
    }
    for (const cell of document.querySelectorAll<HTMLElement>('.screen > .cell')) {
      const title = cell.querySelector('.panel header')?.textContent?.trim() || cell.dataset.widget
      // Boxes that cut their content: the cell, and every element inside that hides overflow.
      const clipOf = (el: Element): Element | null => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (p === cell) return cell
          const style = getComputedStyle(p)
          if (/(auto|scroll)/.test(style.overflowY + style.overflowX)) return null
          if (/(hidden|clip)/.test(style.overflowY + style.overflowX)) return p
        }
        return null
      }
      const texts: { el: Element; r: DOMRect }[] = []
      for (const el of cell.querySelectorAll('*')) {
        if (!visible(el) || el.closest('svg') !== null && el.tagName.toLowerCase() !== 'svg') continue
        const r = el.getBoundingClientRect()
        const clip = clipOf(el)
        if (clip) {
          const box = clip.getBoundingClientRect()
          const past = Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom)
          if (past > SLACK) {
            const what = (el.textContent ?? '').trim().slice(0, 24) || (el.getAttribute('class') ?? '').split(' ')[0] || el.tagName
            found.add(`${title} : « ${what} » coupé (${Math.round(past)} px)`)
          }
        }
        // Text cut by its own box (ellipsis or hidden overflow).
        if (el.children.length === 0 && (el.textContent ?? '').trim() && el instanceof HTMLElement) {
          if (el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(getComputedStyle(el).overflowX))
            found.add(`${title} : « ${el.textContent!.trim().slice(0, 24)} » tronqué`)
          texts.push({ el, r })
        }
      }
      for (let i = 0; i < texts.length; i++)
        for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i]!
          const b = texts[j]!
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue
          const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
          const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
          if (x > SLACK * 2 && y > SLACK * 2)
            found.add(`${title} : « ${a.el.textContent!.trim().slice(0, 16)} » sur « ${b.el.textContent!.trim().slice(0, 16)} »`)
        }
    }
    return [...found]
  })
}

// French, and German: the longest texts of the six languages.
for (const { lang, locale } of [
  { lang: 'fr', locale: 'fr-FR' },
  { lang: 'de', locale: 'de-DE' },
]) test(`default screens show whole at tablet and monitor sizes (${lang})`, async ({ browser, page, baseURL }) => {
  test.setTimeout(400_000)
  // Captures of the documentation: in French only.
  const captures = lang === 'fr' ? process.env.CAPTURE_DIR : undefined
  if (captures) mkdirSync(captures, { recursive: true })
  // The demo flies from 90 s on: wait for the ship's weapons so every view has its data.
  await page.goto('/')
  await page.keyboard.press('2')
  await expect(page.getByText('Canon laser A')).toBeVisible({ timeout: 150_000 })

  const problems: string[] = []
  for (const size of SIZES) {
    // A page of its own for each size: the device pixel ratio is set with the page.
    const context = await browser.newContext({
      baseURL,
      locale,
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale ?? 1,
    })
    const tab = await context.newPage()
    await tab.goto('/')
    await expect(tab.locator('.screen > .cell').first()).toBeVisible()
    await expect(tab.locator('html')).toHaveAttribute('lang', lang)
    for (const view of VIEWS) {
      await tab.keyboard.press(view.key)
      await tab.waitForTimeout(600)
      for (const what of await problemsOf(tab)) problems.push(`${size.name} ${view.name} : ${what}`)
      for (const what of await topBarProblems(tab)) problems.push(`${size.name} ${view.name} : ${what}`)
      // Everything in the window: no scrolling, in either direction.
      const scroll = await tab.evaluate(() => {
        const doc = document.scrollingElement ?? document.documentElement
        return { width: doc.scrollWidth - innerWidth, height: doc.scrollHeight - innerHeight }
      })
      if (scroll.width > 0 || scroll.height > 0)
        problems.push(`${size.name} ${view.name} : the page scrolls (${scroll.width} × ${scroll.height} px more)`)
      if (captures) await tab.screenshot({ path: join(captures, `${view.name}-${size.name}.png`), fullPage: true })
    }
    await context.close()
  }
  expect(problems, 'widgets cut off or page scrolling').toEqual([])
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

/**
 * The top bar: the shard name whole (never cut nor shortened), the player context whole, and
 * nothing past the bar.
 */
function topBarProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    const bar = document.querySelector<HTMLElement>('.topbar')
    if (!bar) return ['no top bar']
    const box = bar.getBoundingClientRect()
    for (const child of bar.children) {
      const r = child.getBoundingClientRect()
      if (r.width > 0 && (r.right > box.right + 1 || r.left < box.left - 1))
        found.push(`top bar: ${child.className.split(' ')[0]} past the bar`)
    }
    const shard = bar.querySelector<HTMLElement>('[data-item="sd.shard"] .sd-num')
    if (!shard) found.push('top bar: no shard')
    else {
      if (shard.scrollWidth > shard.clientWidth + 1 || getComputedStyle(shard).textOverflow === 'ellipsis')
        found.push(`top bar: shard « ${shard.textContent} » cut`)
      const strip = shard.closest('.strip')!
      if (strip.scrollWidth > strip.clientWidth + 1) found.push('top bar: server strip cut')
    }
    const context = bar.querySelector<HTMLElement>('.context')
    if (context && context.scrollWidth > context.clientWidth + 1)
      found.push(`top bar: context « ${context.textContent?.trim()} » cut (${context.scrollWidth - context.clientWidth} px)`)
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

test('the dashboard speaks the six languages, chosen in the settings', async ({ browser, baseURL, request }) => {
  const captures = process.env.CAPTURE_DIR
  if (captures) mkdirSync(captures, { recursive: true })
  const headers = { Origin: baseURL! }
  const settings = {
    fr: 'Réglages',
    en: 'Settings',
    es: 'Ajustes',
    pt: 'Definições',
    de: 'Einstellungen',
    it: 'Impostazioni',
  }
  try {
    for (const [lang, word] of Object.entries(settings)) {
      expect((await request.put('/api/settings/language', { headers, data: { language: lang } })).ok()).toBe(true)
      // A browser in another language: the language of the settings wins.
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: 1920, height: 1080 } })
      const tab = await context.newPage()
      await tab.goto('/')
      await expect(tab.locator('html')).toHaveAttribute('lang', lang)
      await tab.keyboard.press('2')
      await tab.getByRole('button', { name: /^(Menu|Menú|Menü)$/ }).click()
      await expect(tab.getByRole('menuitem', { name: new RegExp(`^${word}`) })).toBeVisible()
      await tab.keyboard.press('Escape')
      if (captures) await tab.screenshot({ path: join(captures, `langue-${lang}.png`) })
      await context.close()
    }
  } finally {
    await request.put('/api/settings/language', { headers, data: { language: null } })
  }
})
