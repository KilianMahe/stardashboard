// Writes the third-party notices of the Windows build: every package compiled into sd-bridge.exe
// (Rust crates, the CIG SDK excepted: its LICENSE and NOTICE ship beside it) and every package
// bundled into the web interface, with its licence text.
//
//   node tools/release/notices.mjs <output.md>

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const out = process.argv[2]
if (!out) {
  console.error('usage: node tools/release/notices.mjs <output.md>')
  process.exit(2)
}

const run = (cmd, args, cwd) =>
  execFileSync(process.platform === 'win32' && cmd === 'pnpm' ? 'pnpm.cmd' : cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' && cmd === 'pnpm' })

/** Licence and notice files of a package folder; a LICENSES/ folder (REUSE layout) gives all its files. */
function licenceTexts(dir) {
  if (!existsSync(dir)) return []
  const read = (path, name) => ({ name, text: readFileSync(path, 'utf8').trim() })
  return readdirSync(dir)
    .filter((name) => /^(licen[cs]e|copying|notice)/i.test(name))
    .sort()
    .flatMap((name) => {
      const path = join(dir, name)
      if (!statSync(path).isDirectory()) return [read(path, name)]
      return readdirSync(path)
        .filter((file) => statSync(join(path, file)).isFile())
        .sort()
        .map((file) => read(join(path, file), `${name}/${file}`))
    })
}

// Rust: the normal (not dev, not build) dependency graph of sd-bridge for Windows.
const meta = JSON.parse(
  run('cargo', ['metadata', '--format-version', '1', '--locked', '--filter-platform', 'x86_64-pc-windows-msvc'], join(root, 'bridge')),
)
const byId = new Map(meta.packages.map((p) => [p.id, p]))
const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]))
const start = meta.packages.find((p) => p.name === 'sd-bridge').id
const seen = new Set()
const queue = [start]
while (queue.length) {
  const id = queue.pop()
  if (seen.has(id)) continue
  seen.add(id)
  for (const dep of nodes.get(id)?.deps ?? []) {
    if (dep.dep_kinds.some((k) => k.kind === null)) queue.push(dep.pkg)
  }
}
const crates = [...seen]
  .map((id) => byId.get(id))
  .filter((p) => p.source !== null) // workspace and vendored SDK crates are not third-party here
  .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))

// Web: production packages bundled by Vite.
const web = JSON.parse(run('pnpm', ['licenses', 'list', '--prod', '--json'], join(root, 'web')))
const packages = Object.values(web)
  .flat()
  .map((p) => ({ name: p.name, version: (p.versions ?? [p.version]).join(', '), license: p.license, dir: (p.paths ?? [p.path])[0] }))
  .sort((a, b) => a.name.localeCompare(b.name))

let md = `# Composants tiers / Third-party notices

StarDashboard ${JSON.parse(readFileSync(join(root, 'web/package.json'), 'utf8')).version} contient les composants suivants,
chacun sous sa propre licence. Le SDK Star Citizen de CIG a ses propres fichiers dans
\`licences/starcitizen-sdk/\`.

## Pont (Rust) : ${crates.length} crates

`
const section = (title, license, texts) => {
  md += `### ${title}\n\nLicence : ${license || 'non précisée'}\n\n`
  for (const { name, text } of texts) md += `<details><summary>${name}</summary>\n\n\`\`\`\n${text}\n\`\`\`\n\n</details>\n\n`
}
for (const c of crates) section(`${c.name} ${c.version}`, c.license, licenceTexts(dirname(c.manifest_path)))
md += `## Interface web : ${packages.length} paquets\n\n`
for (const p of packages) section(`${p.name} ${p.version}`, p.license, licenceTexts(p.dir))

writeFileSync(out, md)
console.log(`${out} : ${crates.length} crates, ${packages.length} paquets web`)
