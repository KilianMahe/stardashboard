// Glace: cool glass screens, cyan lines, cut corners and gauges in blocks. Drawn for StarDashboard
// (CSS only); font Oxanium (SIL OFL 1.1).

import '@fontsource/oxanium/latin-400.css'
import '@fontsource/oxanium/latin-500.css'
import '@fontsource/oxanium/latin-600.css'
import '@fontsource/oxanium/latin-700.css'
import type { StyleDef } from './types'

export const glace: StyleDef = {
  id: 'glace',
  name: { fr: 'Glace', en: 'Ice', es: 'Hielo', pt: 'Gelo', de: 'Eis', it: 'Ghiaccio' },
  description: {
    fr: 'Écrans de verre gris-bleu, traits cyan, angles coupés, jauges en blocs.',
    en: 'Blue-grey glass screens, cyan lines, cut corners, gauges in blocks.',
    es: 'Pantallas de vidrio gris azulado, trazos cian, esquinas cortadas, indicadores por bloques.',
    pt: 'Ecrãs de vidro cinza-azulado, traços ciano, cantos cortados, medidores em blocos.',
    de: 'Blaugraue Glasanzeigen, cyanfarbene Linien, abgeschrägte Ecken, Anzeigen in Blöcken.',
    it: 'Schermi di vetro grigio-blu, linee ciano, angoli tagliati, indicatori a blocchi.',
  },
  colors: {
    accent: '#6fe3f0',
    ok: '#62dc8a',
    warning: '#ecdf5c',
    danger: '#ff6f6f',
    critical: '#ff3b5c',
    background: '#061015',
    glow: '#0e2730',
    panel: '#10222a',
    panelBottom: '#0a181e',
    line: '#2a5560',
    text: '#e6fbff',
    label: '#bdeef4',
    dim: '#8cc6cf',
    muted: '#6aa3ab',
    nav: 'rgb(6 16 21 / 85%)',
    control: '#0c1d24',
    controlActive: '#12343e',
    track: '#17343d',
  },
  font: { text: "'Oxanium', 'Saira Condensed', sans-serif", numbers: "'Oxanium', 'Rajdhani', sans-serif", tracking: 0.4, scale: 0.9 },
  frame: {
    radius: 2,
    controlRadius: 3,
    cut: 12,
    texture: 'linear-gradient(160deg, rgb(200 245 255 / 5%) 0%, transparent 38%)',
    shadow: 'inset 0 1px 0 rgb(160 240 255 / 10%)',
  },
  header: {
    band: 'repeating-linear-gradient(135deg, rgb(111 227 240 / 14%) 0 2px, transparent 2px 7px)',
    ink: null,
    padding: '5px 24px 5px 14px',
    mark: 3,
    slant: 16,
  },
  gauge: { thickness: 9, radius: 1, block: 6, gap: 2, ticks: 0, ring: 8, ringCap: 'butt', ringBlock: 8, ringGap: 3 },
  control: {
    border: '1px solid',
    cut: 6,
    activeFill: 0,
    activeTexture: 'repeating-linear-gradient(135deg, rgb(111 227 240 / 22%) 0 2px, transparent 2px 6px)',
    activeBar: 0,
  },
  lamp: { radius: '1px', turn: 45 },
  chip: { radius: 1, cut: 5 },
  lines: { stroke: 0.8, dash: '2 3' },
  curve: { width: 1.5, fill: 60, steps: false },
  // A fading line under the text, from its left.
  edge: 'linear-gradient(90deg, color-mix(in srgb, currentColor 45%, transparent), transparent 75%) left bottom / 100% 1px no-repeat',
  bullet: '▸',
  glow: 0.8,
  valueGlow: 0,
  rule: 'solid',
  alertSigns: { warning: '▲', danger: '◆' },
  alert: { fill: 22, ink: null },
  overlay: { frame: { texture: 'none' }, glow: 0.5 },
}
