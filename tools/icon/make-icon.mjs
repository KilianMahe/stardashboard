// Draws the application icon (bridge/crates/sd-bridge/assets/icon.ico): the dashboard's own logo,
// two nested hexagons, on a dark rounded square. Drawn here, from geometry: no image of the game.
// Run again after changing the drawing: `node tools/icon/make-icon.mjs`.

import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BACKGROUND = [0x05, 0x0b, 0x16]
const ACCENT = [0x39, 0xb6, 0xff]
const OUTER = [[12, 2], [20, 7], [20, 17], [12, 22], [4, 17], [4, 7]]
const INNER = [[12, 7], [16, 9.5], [16, 14.5], [12, 17], [8, 14.5], [8, 9.5]]
const SIZES = [16, 24, 32, 48, 64, 256]

/** Distance from (x, y) to the segment a-b. */
function segment(x, y, [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

function outline(x, y, points) {
  return Math.min(...points.map((p, i) => segment(x, y, p, points[(i + 1) % points.length])))
}

/** Coverage of one sample point: background square, then the two hexagon outlines. */
function sample(x, y, size) {
  // The 24-unit logo in a square of 24 units with rounded corners (radius 5).
  const r = 5
  const cx = Math.min(Math.max(x, r), 24 - r)
  const cy = Math.min(Math.max(y, r), 24 - r)
  const inside = Math.hypot(x - cx, y - cy) <= r && x >= 0 && x <= 24 && y >= 0 && y <= 24
  if (!inside) return null
  // Thicker lines when small, to stay readable.
  const width = size <= 16 ? 2.4 : size <= 32 ? 2 : 1.7
  const line = Math.min(outline(x, y, OUTER), outline(x, y, INNER)) <= width / 2
  return line ? ACCENT : BACKGROUND
}

function image(size) {
  const n = 4 // 4 × 4 samples per pixel
  const rgba = Buffer.alloc(size * size * 4)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let [r, g, b, a] = [0, 0, 0, 0]
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = ((px + (sx + 0.5) / n) / size) * 24
          const y = ((py + (sy + 0.5) / n) / size) * 24
          const colour = sample(x, y, size)
          if (!colour) continue
          r += colour[0]
          g += colour[1]
          b += colour[2]
          a += 1
        }
      }
      const at = (py * size + px) * 4
      if (a > 0) rgba.set([Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round((a / (n * n)) * 255)], at)
    }
  }
  return rgba
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes) {
  let c = 0xffffffff
  for (const byte of bytes) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

function png(size, rgba) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8) // 8 bits, RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const images = SIZES.map((size) => png(size, image(size)))
const dir = Buffer.alloc(6 + 16 * images.length)
dir.writeUInt16LE(0, 0)
dir.writeUInt16LE(1, 2) // icon
dir.writeUInt16LE(images.length, 4)
let offset = dir.length
images.forEach((data, i) => {
  const at = 6 + 16 * i
  const size = SIZES[i]
  dir.writeUInt8(size >= 256 ? 0 : size, at)
  dir.writeUInt8(size >= 256 ? 0 : size, at + 1)
  dir.writeUInt16LE(1, at + 4) // planes
  dir.writeUInt16LE(32, at + 6) // bits per pixel
  dir.writeUInt32LE(data.length, at + 8)
  dir.writeUInt32LE(offset, at + 12)
  offset += data.length
})
const out = new URL('../../bridge/crates/sd-bridge/assets/icon.ico', import.meta.url)
writeFileSync(out, Buffer.concat([dir, ...images]))
writeFileSync(new URL('../../docs/captures/icone-256.png', import.meta.url), images.at(-1))
console.log(`icon.ico: ${SIZES.join(', ')} px`)
