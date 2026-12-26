// Every style on every kind of widget (ticket 646): each one is redrawn, not only recolored, and
// a style cuts nothing that the classic style shows whole (its wider fonts). The widgets are those the editor adds, laid out by `#/dev/widgets`.

import { expect, type Page, test } from '@playwright/test'

const STYLES = ['glace', 'ambre'] as const
const WIDTHS = [1280, 1920]

test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, appearance: {} } })
})

async function chooseStyle(page: Page, baseURL: string, style: string | undefined): Promise<void> {
  const answer = await page.request.put('/api/settings', {
    headers: { Origin: baseURL },
    data: { port: 2950, lan: false, screens: {}, appearance: style ? { style } : {} },
  })
  expect(answer.ok(), await answer.text()).toBe(true)
  await page.goto('/#/dev/widgets')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-sd-style', style ?? 'classic')
  await expect(page.locator('[data-testid="every-widgets"] .screen > .cell').first()).toBeVisible()
  // Fonts and the first values in.
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)
}

/**
 * The shape of each widget, colors and fonts left out: corners, borders, cut corners, masks,
 * shadows and textures (their geometry), strokes and dashes, turns, marks before the text. The
 * panel's own frame and title do not count: the widget inside must be redrawn.
 */
function shapes(page: Page): Promise<{ type: string; shown: boolean; shape: string }[]> {
  return page.evaluate(() => {
    const COLOR = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklab|oklch|lab|lch|color)\([^()]*(?:\([^()]*\)[^()]*)*\)|\b(?:transparent|currentcolor)\b/gi
    const plain = (value: string) => value.replace(COLOR, 'C').replace(/\s+/g, ' ').trim()
    const PROPS = [
      'border-top-style',
      'border-top-width',
      'border-left-style',
      'border-left-width',
      'border-top-left-radius',
      'border-bottom-right-radius',
      'clip-path',
      'mask-image',
      'box-shadow',
      'background-image',
      'stroke-dasharray',
      'stroke-width',
      'stroke-linecap',
      'rotate',
      'text-shadow',
      'rx',
    ] as const
    return [...document.querySelectorAll<HTMLElement>('[data-testid="every-widgets"] .screen > .cell')].map((cell) => {
      const parts: string[] = []
      for (const el of cell.querySelectorAll<Element>('*')) {
        if (el.matches('.panel, .panel > header, .panel > header *')) continue
        const style = getComputedStyle(el)
        const before = getComputedStyle(el, '::before').content
        parts.push(PROPS.map((p) => plain(style.getPropertyValue(p))).join('|') + `|${before}`)
      }
      // A widget hidden for now (its conditions, no missile warning…) draws nothing to compare.
      const shown = cell.dataset.hidden === undefined && cell.textContent!.trim() !== ''
      return { type: cell.dataset.widget ?? '?', shown, shape: parts.join('\n') }
    })
  })
}

/** What is cut: a text past its own box, or an element past its cell. */
function cuts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    for (const cell of document.querySelectorAll<HTMLElement>('[data-testid="every-widgets"] .screen > .cell')) {
      const box = cell.getBoundingClientRect()
      for (const el of cell.querySelectorAll<HTMLElement>('*')) {
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden') continue
        const text = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '')
        if (text && el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(style.overflowX))
          found.push(`${cell.dataset.widget} : « ${el.textContent!.trim().slice(0, 24)} » coupé`)
        // Scrolling lists and the plot of a curve are allowed to hold more than they show.
        if (el.closest('[style*="overflow"], .plot') || /(auto|scroll)/.test(style.overflowY)) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const past = Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom)
        if (text && past > 2) found.push(`${cell.dataset.widget} : « ${el.textContent!.trim().slice(0, 24)} » dépasse de sa case`)
      }
    }
    return [...new Set(found)]
  })
}

test('every style redraws every kind of widget and cuts nothing', async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  const problems: string[] = []
  for (const width of WIDTHS) {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width, height: 1000 } })
    const page = await context.newPage()
    await chooseStyle(page, baseURL!, undefined)
    const classic = await shapes(page)
    const cutInClassic = new Set(await cuts(page))
    expect(classic.length).toBeGreaterThan(20)
    for (const style of STYLES) {
      await chooseStyle(page, baseURL!, style)
      const drawn = await shapes(page)
      expect(drawn.map((d) => d.type)).toEqual(classic.map((d) => d.type))
      drawn.forEach((d, i) => {
        if (d.shown && d.shape === classic[i]!.shape) problems.push(`${width} ${style} : ${d.type} n'est que recoloré`)
      })
      for (const what of await cuts(page)) if (!cutInClassic.has(what)) problems.push(`${width} ${style} : ${what}`)
    }
    await context.close()
  }
  expect(problems, 'widgets only recolored or cut').toEqual([])
})
