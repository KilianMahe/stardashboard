// Makes `web/public/keep-awake.webm`: a 4 s, 16 × 16 px, silent, almost black video, recorded by
// Chromium from a canvas. Played muted and in a loop while the dashboard is in full screen, it keeps
// a tablet from sleeping where the Screen Wake Lock API is refused (a page in plain HTTP).
//
//   node tools/keep-awake/make-video.mjs      (Playwright is taken from web/node_modules)

import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(new URL('../../web/package.json', import.meta.url))('@playwright/test')
const out = fileURLToPath(new URL('../../web/public/keep-awake.webm', import.meta.url))
// The browser of the e2e tests: Edge on Windows, else Playwright's Chromium.
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {})
const page = await browser.newPage()
const bytes = await page.evaluate(async () => {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const context = canvas.getContext('2d')
  const stream = canvas.captureStream(10)
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 20_000 })
  const chunks = []
  recorder.ondataavailable = (event) => chunks.push(event.data)
  const done = new Promise((resolve) => (recorder.onstop = resolve))
  recorder.start()
  const started = performance.now()
  // A slowly changing shade, so that every frame is a new one.
  while (performance.now() - started < 4000) {
    const shade = Math.round(((performance.now() - started) / 4000) * 8)
    context.fillStyle = `rgb(${shade} ${shade} ${shade})`
    context.fillRect(0, 0, 16, 16)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  recorder.stop()
  await done
  return [...new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())]
})
await browser.close()
writeFileSync(out, Uint8Array.from(bytes))
console.log(`${out} : ${bytes.length} octets`)
