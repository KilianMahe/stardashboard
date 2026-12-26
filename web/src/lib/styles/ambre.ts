// Ambre: a monochrome amber terminal, square double frames, title bands in reverse video, graduated
// gauges and scan lines. Drawn for StarDashboard (CSS only); font Share Tech Mono (SIL OFL 1.1).

import '@fontsource/share-tech-mono/latin-400.css'
import type { StyleDef } from './types'

const background = '#110b04'
const panelBottom = '#191106'
const line = '#6a4a1c'

export const ambre: StyleDef = {
  id: 'ambre',
  name: { fr: 'Ambre', en: 'Amber', es: 'Ámbar', pt: 'Âmbar', de: 'Bernstein', it: 'Ambra' },
  description: {
    fr: 'Terminal ambre, cadres droits doublés, bandeaux inversés, jauges graduées.',
    en: 'Amber terminal, square double frames, reversed title bands, graduated gauges.',
    es: 'Terminal ámbar, marcos rectos dobles, bandas invertidas, indicadores graduados.',
    pt: 'Terminal âmbar, molduras retas duplas, faixas invertidas, medidores graduados.',
    de: 'Bernsteinterminal, gerade Doppelrahmen, invertierte Titelleisten, Anzeigen mit Skala.',
    it: 'Terminale ambra, cornici dritte doppie, barre invertite, indicatori graduati.',
  },
  colors: {
    accent: '#ffa940',
    ok: '#8be05a',
    warning: '#fff27a',
    danger: '#ff5a3c',
    critical: '#ff3366',
    background,
    glow: '#2a1a08',
    panel: '#22180a',
    panelBottom,
    line,
    text: '#ffdcaa',
    label: '#f0b56c',
    dim: '#d29b58',
    muted: '#a77f48',
    nav: 'rgb(17 11 4 / 88%)',
    control: '#1f1608',
    controlActive: '#3a2a10',
    track: '#3a2a12',
  },
  font: { text: "'Share Tech Mono', ui-monospace, monospace", numbers: "'Share Tech Mono', ui-monospace, monospace", tracking: 0.4, scale: 0.9 },
  frame: {
    radius: 0,
    controlRadius: 0,
    cut: 0,
    texture: 'repeating-linear-gradient(180deg, rgb(0 0 0 / 22%) 0 1px, transparent 1px 3px), radial-gradient(ellipse at 50% 35%, rgb(255 170 70 / 7%), transparent 70%)',
    shadow: `inset 0 0 0 2px ${panelBottom}, inset 0 0 0 3px ${line}`,
  },
  header: { band: '#ffd08a', ink: background, padding: '3px 10px', mark: 0, slant: 0 },
  gauge: { thickness: 7, radius: 0, block: 0, gap: 0, ticks: 10, ring: 6, ringCap: 'butt', ringBlock: 9, ringGap: 1.5 },
  control: { border: '3px double', cut: 0, activeFill: 100, activeTexture: 'none', activeBar: 0 },
  lamp: { radius: '0', turn: 0 },
  chip: { radius: 0, cut: 0 },
  lines: { stroke: 1.3, dash: '4 3' },
  curve: { width: 2, fill: 0, steps: true },
  // A dotted underline, as on a terminal.
  edge: 'repeating-linear-gradient(90deg, color-mix(in srgb, currentColor 40%, transparent) 0 4px, transparent 4px 7px) left bottom / 100% 1px no-repeat',
  bullet: '›',
  glow: 0.6,
  valueGlow: 6,
  rule: 'dashed',
  alertSigns: { warning: '▲', danger: '◆' },
  alert: { fill: 85, ink: background },
  overlay: { frame: { texture: 'none' }, glow: 0.4, valueGlow: 2 },
}
