// Every default screen shows whole at the usual monitor and tablet sizes: nothing cut off, no text
// on top of another.
// With CAPTURE_DIR set, also saves a capture of each view at each size (docs/captures).

import { expect, type Page, test } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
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

// Back to the classic style after a test that chose another one.
test.afterEach(async ({ request, baseURL }) => {
  await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, language: null, appearance: {} } })
})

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
function problemsOf(page: Page, cells = '.screen > .cell'): Promise<string[]> {
  return page.evaluate((cells) => {
    const SLACK = 1.5
    const found = new Set<string>()
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const style = getComputedStyle(el)
      return style.visibility !== 'hidden' && style.opacity !== '0'
    }
    for (const cell of document.querySelectorAll<HTMLElement>(cells)) {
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
  }, cells)
}

// French, and German: the longest texts of the six languages; then the other styles (ticket 639),
// whose fonts are wider.
for (const { lang, locale, style } of [
  { lang: 'fr', locale: 'fr-FR', style: undefined },
  { lang: 'de', locale: 'de-DE', style: undefined },
  { lang: 'de', locale: 'de-DE', style: 'glace' },
  { lang: 'de', locale: 'de-DE', style: 'ambre' },
]) test(`default screens show whole at tablet and monitor sizes (${lang}${style ? `, ${style}` : ''})`, async ({ browser, page, baseURL, request }) => {
  test.setTimeout(400_000)
  if (style) {
    const set = await request.put('/api/settings', { headers: { Origin: baseURL! }, data: { port: 2950, lan: false, screens: {}, language: null, appearance: { style } } })
    expect(set.ok(), await set.text()).toBe(true)
  }
  test.info().annotations.push({ type: 'style', description: style ?? 'classic' })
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

test('the Session widget shows whole at tablet and monitor sizes', async ({ browser, page, request, baseURL }) => {
  test.setTimeout(180_000)
  const all = ['shard', 'localTime', 'universeTime', 'ping', 'fps', 'serverFps', 'vram', 'playSession', 'playTotal']
  const screen = {
    schemaVersion: 1,
    id: 'on-foot',
    name: 'Session',
    view: 'on_foot',
    grid: { columns: 12, rows: 8 },
    widgets: [
      { type: 'session', x: 0, y: 0, w: 12, h: 1, entries: all },
      { type: 'session', x: 0, y: 1, w: 4, h: 1 },
      { type: 'session', x: 4, y: 1, w: 3, h: 1, title: 'Session' },
      { type: 'session', x: 7, y: 1, w: 2, h: 1, entries: ['localTime'] },
      { type: 'session', x: 9, y: 1, w: 3, h: 2, title: 'Session', entries: all },
      { type: 'session', x: 0, y: 2, w: 3, h: 1, entries: all },
      { type: 'session', x: 3, y: 2, w: 2, h: 1, entries: ['playSession', 'playTotal'] },
      { type: 'readout', x: 5, y: 2, w: 2, h: 1, field: 'sd.play_total', more: [{ field: 'sd.play_session' }] },
    ],
  }
  const saved = await request.put('/api/screens/on-foot', { data: screen, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    // The demo sends the shard from its start: wait for it, the longest text.
    await page.goto('/')
    await expect(page.locator('[data-item="sd.shard"] .sd-num')).not.toHaveText('—', { timeout: 30_000 })
    const problems: string[] = []
    for (const size of SIZES) {
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1 })
      const tab = await context.newPage()
      await tab.goto('/')
      await tab.keyboard.press('1')
      await expect(tab.getByTestId('session-line')).toHaveCount(7)
      // The demo's play time, counted by the bridge (`0 h 00` at first).
      await expect(tab.locator('[data-item="playTotal"] .sd-num').first()).toHaveText(/^\d[\d\u202f ]* h \d\d$/)
      await expect(tab.locator('[data-item="shard"] .sd-num').first()).not.toHaveText('—')
      for (const what of await problemsOf(tab)) problems.push(`${size.name} : ${what}`)
      if (process.env.CAPTURE_DIR) await tab.screenshot({ path: join(process.env.CAPTURE_DIR, `session-${size.name}.png`) })
      await context.close()
    }
    expect(problems, 'session widgets cut off').toEqual([])
  } finally {
    await request.delete('/api/screens/on-foot', { headers: { Origin: baseURL! } })
  }
})

test('widgets with several data show whole at tablet and monitor sizes', async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000)
  const screen = {
    schemaVersion: 1,
    id: 'pilot',
    name: 'Plusieurs données',
    view: 'pilot',
    grid: { columns: 12, rows: 8 },
    widgets: [
      { type: 'readout', x: 0, y: 0, w: 4, h: 1, title: 'Vol', field: 'speed', more: [{ field: 'alt' }, { field: 'vsi' }] },
      { type: 'readout', x: 4, y: 0, w: 2, h: 3, title: 'Vol', field: 'speed', more: [{ field: 'alt' }, { field: 'heading' }], direction: 'vertical' },
      { type: 'bar', x: 6, y: 0, w: 3, h: 2, title: 'Défense', field: 'shields', more: [{ field: 'hull' }], direction: 'vertical' },
      { type: 'bar', x: 9, y: 0, w: 3, h: 2, title: 'Carburant', field: 'h2_fuel', more: [{ field: 'qt_fuel' }] },
      { type: 'ring', x: 0, y: 1, w: 4, h: 2, title: 'Défense', field: 'shields', more: [{ field: 'hull' }] },
      { type: 'curve', x: 6, y: 2, w: 6, h: 2, title: 'Vol', field: 'speed', more: [{ field: 'alt' }, { field: 'vsi' }] },
      { type: 'vitals', x: 0, y: 3, w: 2, h: 4, items: [{ field: 'health' }, { field: 'oxygen' }, { field: 'body_temp', min: 30, max: 42 }], direction: 'vertical' },
      { type: 'readout', x: 2, y: 3, w: 4, h: 1, title: 'Sans en-tête', hideHeader: true, field: 'speed', more: [{ field: 'alt' }] },
    ],
  }
  const saved = await request.put('/api/screens/pilot', { data: screen, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    const problems: string[] = []
    for (const size of SIZES) {
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1 })
      const tab = await context.newPage()
      await tab.goto('/')
      await tab.keyboard.press('2')
      await expect(tab.locator('.multi').first()).toBeVisible()
      await tab.waitForTimeout(600)
      for (const what of await problemsOf(tab)) problems.push(`${size.name} : ${what}`)
      if (process.env.CAPTURE_DIR) await tab.screenshot({ path: join(process.env.CAPTURE_DIR, `multi-${size.name}.png`) })
      await context.close()
    }
    expect(problems, 'widgets with several data cut off').toEqual([])
  } finally {
    await request.delete('/api/screens/pilot', { headers: { Origin: baseURL! } })
  }
})

test('a big amount in aUEC shows whole, with its separators', async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000)
  const screen = {
    schemaVersion: 1,
    id: 'on-foot',
    name: 'Argent',
    view: 'on_foot',
    grid: { columns: 12, rows: 8 },
    widgets: [
      { type: 'readout', x: 0, y: 0, w: 2, h: 1, title: 'Solde', field: 'uec' },
      { type: 'readout', x: 2, y: 0, w: 4, h: 1, title: 'Solde', field: 'uec', more: [{ field: 'health' }] },
      { type: 'readout', x: 6, y: 0, w: 2, h: 2, field: 'uec', more: [{ field: 'oxygen' }], direction: 'vertical' },
      { type: 'pilot', x: 8, y: 0, w: 3, h: 2 },
    ],
  }
  const saved = await request.put('/api/screens/on-foot', { data: screen, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    const problems: string[] = []
    for (const size of SIZES) {
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1 })
      const tab = await context.newPage()
      await tab.goto('/')
      await tab.keyboard.press('1')
      // 123 456 789, or 123 475 189 once the demo has paid its contract (after 270 s of its cycle).
      await expect(tab.getByText(/123\u202F4[57]\d\u202F\d{3}/).first()).toBeVisible()
      await tab.waitForTimeout(400)
      for (const what of await problemsOf(tab)) problems.push(`${size.name} : ${what}`)
      if (process.env.CAPTURE_DIR) await tab.screenshot({ path: join(process.env.CAPTURE_DIR, `auec-${size.name}.png`) })
      await context.close()
    }
    expect(problems, 'amounts cut off').toEqual([])
  } finally {
    await request.delete('/api/screens/on-foot', { headers: { Origin: baseURL! } })
  }
})

test('the default overlay shows whole on 16:9 and ultrawide game screens', async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000)
  const kilian = JSON.parse(readFileSync(new URL('../../schemas/overlay.default.json', import.meta.url), 'utf8'))
  // Every widget at once, whatever the demo is doing: same places, no context nor condition.
  for (const item of kilian.items) {
    item.show = []
    delete item.widget.when
  }
  const saved = await request.put('/api/overlay', { data: kilian, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    const problems: string[] = []
    for (const size of [
      { name: '1920x1080', width: 1920, height: 1080 },
      { name: '2560x1440', width: 2560, height: 1440 },
      { name: '3440x1440', width: 3440, height: 1440 },
    ]) {
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height } })
      const tab = await context.newPage()
      await tab.goto('/#/overlay')
      const items = tab.locator('[data-testid="overlay"] > .item')
      await expect(items).toHaveCount(kilian.items.length - 1) // the missile alert only shows when a missile comes
      await expect(tab.locator('[data-item="vram"]')).toContainText('Go')
      await tab.waitForTimeout(600)
      // The demo's long shard name and big balance (123 456 789 aUEC): nothing cut off.
      await expect(tab.locator('[data-item="shard"]')).toContainText('pub_euw1b_13456789_100')
      await expect(tab.locator('[data-widget="curve"]')).toContainText('123')
      for (const what of await problemsOf(tab, '[data-testid="overlay"] > .item')) problems.push(`${size.name} : ${what}`)
      // No widget over another. Kilian's fuel bars start one step (0.5 % of the height) above the end
      // of the shields bars: their frames meet there, the bars and texts do not.
      const step = size.height * 0.005 + 1
      const boxes = await items.evaluateAll((els) => els.map((el) => ({ type: (el as HTMLElement).dataset.widget, r: el.getBoundingClientRect().toJSON() as DOMRect })))
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!.r
          const b = boxes[j]!.r
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > step)
            problems.push(`${size.name} : ${boxes[i]!.type} sur ${boxes[j]!.type}`)
        }
      if (process.env.CAPTURE_DIR) await tab.screenshot({ path: join(process.env.CAPTURE_DIR, `overlay-${size.name}.png`) })
      await context.close()
    }
    expect(problems, 'default overlay cut off or overlapping').toEqual([])
  } finally {
    await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
  }
})

test('the play time shows whole in the overlay, in a Session widget and a value', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000)
  const overlay = {
    schemaVersion: 1,
    name: 'Temps de jeu',
    hideWhenDisconnected: false,
    items: [
      { widget: { type: 'session', x: 0, y: 0, w: 1, h: 1, entries: ['playSession', 'playTotal'] }, x: 0, y: 0, w: 12, h: 4, opacity: 0.6, background: false, show: [] },
      { widget: { type: 'readout', x: 0, y: 0, w: 1, h: 1, field: 'sd.play_total' }, x: 88, y: 0, w: 7, h: 8, opacity: 0.6, background: true, show: [] },
    ],
  }
  const saved = await request.put('/api/overlay', { data: overlay, headers: { Origin: baseURL! } })
  expect(saved.ok(), await saved.text()).toBe(true)
  try {
    const problems: string[] = []
    for (const size of [
      { name: '1920x1080', width: 1920, height: 1080 },
      { name: '2560x1440', width: 2560, height: 1440 },
      { name: '3440x1440', width: 3440, height: 1440 },
    ]) {
      const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height } })
      const tab = await context.newPage()
      await tab.goto('/#/overlay')
      await expect(tab.locator('[data-testid="overlay"] > .item')).toHaveCount(2)
      await expect(tab.locator('[data-item="playTotal"]')).toContainText(/\d h \d\d/, { timeout: 30_000 })
      await tab.waitForTimeout(400)
      for (const what of await problemsOf(tab, '[data-testid="overlay"] > .item')) problems.push(`${size.name} : ${what}`)
      await context.close()
    }
    expect(problems, 'play time cut off in the overlay').toEqual([])
  } finally {
    await request.delete('/api/overlay', { headers: { Origin: baseURL! } })
  }
})

test('the statistics page shows whole, without scrolling, at tablet and monitor sizes', async ({ browser, baseURL }) => {
  test.setTimeout(180_000)
  const problems: string[] = []
  for (const size of SIZES) {
    const context = await browser.newContext({ baseURL, locale: 'fr-FR', viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale ?? 1 })
    const tab = await context.newPage()
    await tab.goto('/#/stats')
    // The demo's made-up history: a calendar of the last 12 months.
    await expect(tab.getByTestId('stats-calendar')).toBeVisible({ timeout: 30_000 })
    await expect(tab.locator('rect[data-state="play"]').first()).toBeAttached()
    await expect(tab.getByTestId('stats')).toContainText('Les heures saisies à la main')
    for (const name of ['Calendrier', 'Jour et heure', 'Par mois']) {
      await tab.getByRole('tab', { name }).click()
      const scroll = await tab.evaluate(() => {
        const doc = document.documentElement
        return Math.max(doc.scrollWidth - innerWidth, doc.scrollHeight - innerHeight)
      })
      if (scroll > 1) problems.push(`${size.name} ${name} : défilement de ${scroll} px`)
      for (const what of await problemsOf(tab, '.figures > div, .stats .bar, .stats .panel')) problems.push(`${size.name} ${name} : ${what}`)
      if (process.env.CAPTURE_DIR) await tab.screenshot({ path: join(process.env.CAPTURE_DIR, `stats-${name}-${size.name}.png`) })
    }
    await context.close()
  }
  expect(problems, 'statistics page cut off or scrolling').toEqual([])
})

test('the statistics say the details of a day, from the pointer or the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/#/stats')
  const calendar = page.getByTestId('stats-calendar')
  await expect(calendar).toBeVisible({ timeout: 30_000 })
  const pointed = page.getByTestId('stats-pointed')
  await page.locator('rect[data-state="play"]').last().hover()
  await expect(pointed).toContainText(/\d+ h \d\d en jeu, \d+ session/)
  await calendar.focus()
  await page.keyboard.press('End')
  await expect(pointed).toContainText(/:/)
  await page.keyboard.press('ArrowLeft')
  await expect(pointed).toContainText(/:/)
  await page.getByRole('tab', { name: 'Jour et heure' }).click()
  await page.getByTestId('stats-hours').focus()
  await page.keyboard.press('ArrowRight')
  await expect(pointed).toContainText(/lundi, de 0 h à 1 h : .* au total/)
  await page.getByRole('tab', { name: 'Par mois' }).click()
  await page.getByTestId('stats-months').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(pointed).toContainText(/ : \d+ h \d\d/)
  // A year chosen from the list.
  await page.getByRole('tab', { name: 'Calendrier' }).click()
  await page.getByLabel('Période').selectOption({ index: 1 })
  await expect(page.locator('rect[data-key$="-01-01"]')).toHaveCount(1)
})

test('speed and altitude stay whole in quantum travel, in German', async ({ browser, baseURL }) => {
  // The demo travels at 2 × 10⁸ m/s from 170 s to 210 s of its 6 min loop: 720 000 000 km/h.
  test.setTimeout(480_000)
  const context = await browser.newContext({ baseURL, locale: 'de-DE', viewport: { width: 1920, height: 1080 } })
  const tab = await context.newPage()
  await tab.goto('/')
  await tab.keyboard.press('2')
  const speed = tab.locator('[data-widget="airdata"] [data-field="speed"] .value')
  await expect(speed).toContainText('720.000.000', { timeout: 420_000 })
  const problems: string[] = []
  for (const size of SIZES.filter((s) => !s.scale)) {
    await tab.setViewportSize({ width: size.width, height: size.height })
    await tab.waitForTimeout(300)
    await expect(speed).toContainText('720.000.000')
    for (const what of await problemsOf(tab)) if (what.includes('Geschwindigkeit')) problems.push(`${size.name} : ${what}`)
  }
  await context.close()
  expect(problems, 'speed cut off in quantum travel').toEqual([])
})
