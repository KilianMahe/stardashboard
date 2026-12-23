// The menu of the top bar: every page is a click away, the page shown is marked, and Escape closes it.

import { expect, test } from '@playwright/test'

test('the top bar menu leads to every page', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu' })
  for (const [label, hash, marker] of [
    ['Éditeur', '#/editor', page.getByTestId('screen-list')],
    ['Réglages', '#/settings', page.getByRole('heading', { name: 'Réglages' })],
    ['Statistiques', '#/stats', page.getByRole('heading', { name: 'Statistiques du temps de jeu' })],
    ['Champs', '#/debug', page.getByRole('heading', { name: 'Champs de télémétrie' })],
    ['Tableau de bord', '#/', page.getByRole('navigation', { name: 'Vues' })],
  ] as const) {
    await menu.click()
    await page.getByRole('menuitem', { name: label }).click()
    await expect(page).toHaveURL(new RegExp(`${hash.replace('/', '\\/')}$`))
    await expect(marker).toBeVisible()
    await expect(page.getByRole('menu')).toBeHidden()
  }
  await menu.click()
  await expect(page.getByRole('menuitem', { name: /Tableau de bord/ })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(page.locator('footer')).toContainText('Projet indépendant et non officiel')
})

test('the quick settings open the local network switch, with a warning before applying it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Paramètres' }).click()
  const panel = page.getByRole('dialog', { name: 'Paramètres' })
  const lan = panel.getByRole('switch', { name: 'Réseau local' })
  await expect(lan).toBeEnabled()
  await expect(lan).not.toBeChecked()
  await lan.check()
  await expect(panel).toContainText('réseau de confiance')
  await expect(panel.getByRole('button', { name: 'Ouvrir et redémarrer le pont' })).toBeVisible()
  // Not applied here: the bridge under test is not restarted.
  await panel.getByRole('button', { name: 'Annuler' }).click()
  await expect(lan).not.toBeChecked()
  await panel.getByRole('link', { name: 'Tous les réglages' }).click()
  await expect(page).toHaveURL(/#\/settings$/)
  await expect(page.getByRole('dialog', { name: 'Paramètres' })).toBeHidden()
})

test('with the local network open, the quick settings show the address for a tablet', async ({ page }) => {
  // The bridge under test is not open to the network: its answer is replaced here.
  await page.route('**/api/settings', async (route) => {
    const response = await route.fetch()
    const settings = await response.json()
    await route.fulfill({ response, json: { ...settings, lan: true, addresses: ['http://192.168.1.20:2943/'] } })
  })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Paramètres' }).click()
  const panel = page.getByRole('dialog', { name: 'Paramètres' })
  await expect(panel.getByRole('switch', { name: 'Réseau local' })).toBeChecked()
  await expect(panel.getByTestId('tablet-address')).toContainText('http://192.168.1.20:2943/')
  await expect(panel.getByRole('img', { name: /QR code/ })).toBeVisible()
  const dir = process.env.CAPTURE_DIR
  if (dir) await page.screenshot({ path: `${dir}/parametres-1920x1080.png`, clip: { x: 1280, y: 0, width: 640, height: 420 } })
})

test('in full screen, the screen is kept on, and released on leaving', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Plein écran' }).click()
  await expect(page.getByTestId('keep-awake')).toBeVisible()
  // Served from localhost: the browser's wake lock, else the muted video.
  await expect(page.getByTestId('keep-awake')).toHaveAttribute('data-mode', /wake-lock|video/)
  await page.keyboard.press('f')
  await expect(page.getByTestId('keep-awake')).toBeHidden()
  await expect(page.locator('video[data-keep-awake]')).toHaveCount(0)
})

test('the keep-awake video is served and plays muted', async ({ page }) => {
  await page.goto('/')
  const plays = await page.evaluate(async () => {
    const video = document.createElement('video')
    video.src = '/keep-awake.webm'
    video.muted = true
    video.loop = true
    document.body.append(video)
    await video.play()
    await new Promise((resolve) => setTimeout(resolve, 500))
    const ok = !video.paused && video.currentTime > 0
    video.remove()
    return ok
  })
  expect(plays).toBe(true)
})

test('without a wake lock (a tablet in http://), a moving video covers the window behind the dashboard', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => undefined }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Plein écran' }).click()
  await expect(page.getByTestId('keep-awake')).toHaveAttribute('data-mode', 'video')
  const video = await page.evaluate(async () => {
    const element = document.querySelector<HTMLVideoElement>('video[data-keep-awake]')!
    const before = element.currentTime
    await new Promise((resolve) => setTimeout(resolve, 600))
    const r = element.getBoundingClientRect()
    return { moved: element.currentTime > before, muted: element.muted, width: r.width / innerWidth, height: r.height / innerHeight, opacity: Number(getComputedStyle(element).opacity) }
  })
  expect(video).toEqual({ moved: true, muted: true, width: 1, height: 1, opacity: 0.02 })
  await page.keyboard.press('f')
  await expect(page.locator('video[data-keep-awake]')).toHaveCount(0)
})

test('the StarDash logo leads back to the dashboard from every page, on its last screen', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('2')
  const pilot = page.locator('[aria-current="page"]', { hasText: 'Pilote' })
  await expect(pilot).toBeVisible()
  const logo = page.getByRole('link', { name: 'StarDash : retour au tableau de bord' })
  for (const hash of ['#/editor', '#/editor/overlay', '#/settings', '#/debug', '#/dev/widgets']) {
    await page.goto(`/${hash}`)
    await logo.click()
    await expect(page).toHaveURL(/#\/$/)
    await expect(pilot).toBeVisible()
  }
  // From the keyboard too.
  await page.goto('/#/settings')
  await logo.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/$/)
  // A touch target of 44 px (before the page zoom that fits the window).
  expect(await logo.evaluate((e) => getComputedStyle(e).minHeight)).toBe('44px')
})

test('the logo asks before losing unsaved changes of an editor', async ({ page }) => {
  await page.goto('/#/editor/overlay')
  await page.getByTestId('overlay-background').uncheck()
  await expect(page.getByTestId('overlay-status')).toContainText('Modifié')
  const logo = page.getByTestId('home-link')
  await logo.click()
  const ask = page.getByTestId('leave-confirm')
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Rester' }).click()
  await expect(page).toHaveURL(/#\/editor\/overlay$/)
  await expect(page.getByTestId('overlay-status')).toContainText('Modifié')
  await logo.click()
  await ask.getByRole('button', { name: 'Quitter sans enregistrer' }).click()
  await expect(page).toHaveURL(/#\/$/)
  // Nothing changed: no question.
  await page.goto('/#/editor')
  await logo.click()
  await expect(page).toHaveURL(/#\/$/)
})

test('the overlay window has no link back', async ({ page }) => {
  await page.goto('/#/overlay')
  await expect(page.getByTestId('home-link')).toHaveCount(0)
})
