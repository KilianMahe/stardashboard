// No CIG content in the repository or the builds (Star Citizen developer terms): the web app ships
// no picture but its own favicon, and only fonts under the SIL Open Font License.

import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const web = new URL('../../', import.meta.url)

function files(dir: URL): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath.replace(/\\/g, '/').replace(/\/$/, '')}/${entry.name}`)
}

describe('assets', () => {
  it('ships no picture or font file of its own but the favicon', () => {
    const binary = /\.(png|jpe?g|gif|webp|avif|ico|bmp|ttf|otf|woff2?)$/i
    const found = [...files(new URL('public/', web)), ...files(new URL('src/', web))].filter((f) => binary.test(f) || /\.svg$/i.test(f))
    expect(found.map((f) => f.slice(f.lastIndexOf('/web/') + 5))).toEqual(['public/favicon.svg'])
  })

  it('uses only fonts under the SIL Open Font License', () => {
    const css = readFileSync(new URL('src/app.css', web), 'utf8')
    const fonts = [...new Set([...css.matchAll(/@import '(@fontsource\/[a-z-]+)\//g)].map((m) => m[1]))]
    expect(fonts.length).toBeGreaterThan(0)
    for (const font of fonts) {
      const pkg = JSON.parse(readFileSync(new URL(`node_modules/${font}/package.json`, web), 'utf8')) as { license: string }
      expect(pkg.license, font).toBe('OFL-1.1')
    }
    expect(css).not.toMatch(/url\(\s*['"]?https?:/)
  })
})
