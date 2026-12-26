// The styles of the dashboard and the overlay (ticket 639). Each one is a declaration in its own
// file; this list is the only other place that names it. The widgets read a style through CSS
// variables only (`styleVars`), so a style never needs code in a widget.

import { ambre } from './ambre'
import { classic } from './classic'
import { glace } from './glace'
import type { StyleDef, StyleLook } from './types'

export type { StyleDef } from './types'

/** Every style, the default one first. Add a new style here (and its file next to this one). */
export const STYLES: readonly StyleDef[] = [classic, glace, ambre]

export const DEFAULT_STYLE: StyleDef = classic

/** The style with this id; the default one for an unknown or missing id. */
export function findStyle(id: string | null | undefined): StyleDef {
  return STYLES.find((style) => style.id === id) ?? DEFAULT_STYLE
}

/** The id of a known style, or `undefined` (an unknown id shows as the default style). */
export function knownStyle(id: string | null | undefined): string | undefined {
  return STYLES.some((style) => style.id === id) ? (id ?? undefined) : undefined
}

/** The look of a style, with its lighter values in the overlay. */
export function lookOf(style: StyleDef, overlay = false): StyleLook {
  if (!overlay) return style
  const look = { ...style } as StyleLook
  for (const [key, value] of Object.entries(style.overlay) as [keyof StyleLook, unknown][]) {
    const base = style[key]
    ;(look as unknown as Record<string, unknown>)[key] =
      typeof base === 'object' && base !== null && typeof value === 'object' && value !== null ? { ...base, ...value } : value
  }
  return look
}

const COLOR_VARIABLES: Record<keyof StyleDef['colors'], string> = {
  accent: '--sd-accent',
  ok: '--sd-ok',
  warning: '--sd-warn',
  danger: '--sd-danger',
  critical: '--sd-critical',
  background: '--sd-bg',
  glow: '--sd-bg-glow',
  panel: '--sd-panel-top',
  panelBottom: '--sd-panel-bottom',
  line: '--sd-line',
  text: '--sd-fg',
  label: '--sd-label',
  dim: '--sd-dim',
  muted: '--sd-muted',
  nav: '--sd-nav',
  control: '--sd-control',
  controlActive: '--sd-control-active',
  track: '--sd-track',
}

const px = (n: number) => `${n}px`
const quoted = (sign: string) => (sign === '' ? 'none' : `"${sign} "`)

/** Cut corners, top left and bottom right, of `cut` pixels; 0: none. */
function clipOf(cut: number): string {
  return cut > 0 ? `polygon(${px(cut)} 0, 100% 0, 100% calc(100% - ${px(cut)}), calc(100% - ${px(cut)}) 100%, 0 100%, 0 ${px(cut)})` : 'none'
}

/** Blocks along a gauge: a mask that leaves gaps in its fill. */
function blocks(direction: string, block: number, gap: number): string {
  return block > 0 ? `repeating-linear-gradient(${direction}, #000 0 ${px(block)}, transparent ${px(block)} ${px(block + gap)})` : 'none'
}

/** Graduations across a gauge, every `step` % of its length. */
function ticks(direction: string, step: number): string {
  return step > 0 ? `repeating-linear-gradient(${direction}, transparent 0 calc(${step}% - 1px), rgb(0 0 0 / 60%) calc(${step}% - 1px) ${step}%)` : 'none'
}

/**
 * The CSS variables of a style, by name. Every value is plain CSS (no `var()`), so that a screen's
 * theme colors, set closer to the widgets, still apply under any style.
 */
export function styleVars(style: StyleDef, overlay = false): Record<string, string> {
  const look = lookOf(style, overlay)
  const vars: Record<string, string> = {}
  for (const [name, variable] of Object.entries(COLOR_VARIABLES) as [keyof StyleDef['colors'], string][]) vars[variable] = style.colors[name]
  const { frame, header, gauge } = look
  const cut = frame.cut
  Object.assign(vars, {
    '--sd-font': look.font.text,
    '--sd-font-num': look.font.numbers,
    '--sd-tracking': String(look.font.tracking),
    '--sd-font-scale': String(look.font.scale),
    '--sd-radius': px(frame.radius),
    '--sd-radius-control': px(frame.controlRadius),
    '--sd-cut': px(cut),
    '--sd-cut-clip': clipOf(cut),
    '--sd-panel-texture': frame.texture,
    '--sd-panel-shadow': frame.shadow,
    '--sd-head-band': header.band,
    '--sd-head-pad': header.padding,
    '--sd-head-mark': px(header.mark),
    '--sd-head-clip': header.slant > 0 ? `polygon(0 0, 100% 0, calc(100% - ${px(header.slant)}) 100%, 0 100%)` : 'none',
    '--sd-gauge-h': px(gauge.thickness),
    '--sd-gauge-radius': px(gauge.radius),
    '--sd-gauge-mask-x': blocks('90deg', gauge.block, gauge.gap),
    '--sd-gauge-mask-y': blocks('0deg', gauge.block, gauge.gap),
    '--sd-gauge-ticks-x': ticks('90deg', gauge.ticks),
    '--sd-gauge-ticks-y': ticks('0deg', gauge.ticks),
    '--sd-ring-w': String(gauge.ring),
    '--sd-ring-cap': gauge.ringCap,
    '--sd-ring-mask':
      gauge.ringBlock > 0 ? `repeating-conic-gradient(#000 0 ${gauge.ringBlock}deg, transparent ${gauge.ringBlock}deg ${gauge.ringBlock + gauge.ringGap}deg)` : 'none',
    '--sd-control-border': look.control.border,
    '--sd-control-clip': clipOf(look.control.cut),
    '--sd-active-fill': `${look.control.activeFill}%`,
    '--sd-active-texture': look.control.activeTexture,
    '--sd-active-bar': px(look.control.activeBar),
    '--sd-lamp-radius': look.lamp.radius,
    '--sd-lamp-turn': `${look.lamp.turn}deg`,
    '--sd-chip-radius': px(look.chip.radius),
    '--sd-chip-clip': clipOf(look.chip.cut),
    '--sd-stroke': String(look.lines.stroke),
    '--sd-dash': look.lines.dash,
    '--sd-curve-w': String(look.curve.width),
    '--sd-curve-fill': `${look.curve.fill}%`,
    '--sd-curve-steps': look.curve.steps ? '1' : '0',
    '--sd-bullet': quoted(look.bullet),
    '--sd-edge': look.edge,
    '--sd-glow': String(look.glow),
    '--sd-value-glow': look.valueGlow > 0 ? `0 0 ${px(look.valueGlow)} currentColor` : 'none',
    '--sd-rule': look.rule,
    '--sd-sign-warn': quoted(look.alertSigns.warning),
    '--sd-sign-danger': quoted(look.alertSigns.danger),
    '--sd-alert-fill': `${look.alert.fill}%`,
  })
  if (header.ink !== null) vars['--sd-head-ink'] = header.ink
  if (look.alert.ink !== null) vars['--sd-alert-ink'] = look.alert.ink
  return vars
}

/** The CSS declarations of a style, for a `style` attribute. */
export function styleCss(style: StyleDef, overlay = false): string {
  return Object.entries(styleVars(style, overlay))
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ')
}
