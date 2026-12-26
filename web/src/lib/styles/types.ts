// What a style is (ticket 639): every look of the dashboard and the overlay in one declaration.
// A style only sets values; the widgets read them as CSS variables (see `styleVars` and
// docs/styles.md). Adding a style: one file in this folder, listed in `index.ts`.

import type { Lang } from '../i18n/index.svelte'

/** Colors of a style: the theme colors a screen can change, and the surfaces the widgets use. */
export interface StylePalette {
  accent: string
  ok: string
  warning: string
  danger: string
  critical: string
  background: string
  glow: string
  panel: string
  panelBottom: string
  line: string
  text: string
  label: string
  dim: string
  muted: string
  nav: string
  control: string
  controlActive: string
  track: string
}

/** How the widgets of a style look. Lengths in CSS pixels at the dashboard's size. */
export interface StyleLook {
  /** Fonts: CSS font-family lists. Their files are imported by the style's module (OFL only). */
  font: {
    text: string
    numbers: string
    /** Letter spacing of the labels, as a factor of the default one (1). */
    tracking: number
    /** Size of the widgets' text, as a factor of the default one (1): a wider font is set smaller, so
     * that the texts still fit in their widgets. */
    scale: number
  }
  /** Frames of the widgets (panels). */
  frame: {
    /** Corner radius of the panels and of the controls. */
    radius: number
    controlRadius: number
    /** Size of the cut corners (top left and bottom right); 0: none. */
    cut: number
    /** Extra background layers drawn over the panel's color (a CSS background list), or `none`. */
    texture: string
    /** The panel's shadow (CSS `box-shadow`): a second line for a double frame, a light edge… */
    shadow: string
  }
  /** Title line of the panels. */
  header: {
    /** Its band (CSS background), or `none` for a title on the panel. */
    band: string
    /** Color of the title, its icon and its mark. `null`: the label color, the icon in the tone. */
    ink: string | null
    /** Padding of the title line (CSS). */
    padding: string
    /** Width of the mark before the title; 0: none. */
    mark: number
    /** Slanted end of the band, in pixels; 0: square. */
    slant: number
  }
  /** Bars and rings. */
  gauge: {
    /** Height of a horizontal bar (width of a vertical one: + 6). */
    thickness: number
    radius: number
    /** Blocks of the fill: size and gap of a block; 0: a solid fill. */
    block: number
    gap: number
    /** Graduations across the bar, in % of its length; 0: none. */
    ticks: number
    /** Width of a ring's stroke (on a 100 wide drawing) and its ends. */
    ring: number
    ringCap: 'round' | 'butt'
    /** Blocks of a ring: degrees of a block and of a gap; 0: a solid ring. */
    ringBlock: number
    ringGap: number
  }
  /** Buttons, switches, tabs and fields. */
  control: {
    /** Width and style of their border (CSS), drawn in the line color: `1px solid`, `3px double`… */
    border: string
    /** Size of their cut corners (top left and bottom right); 0: none. */
    cut: number
    /** How much of an active control its tone fills, in %: 0 keeps the control color, 100 is inverse
     * video (the text then takes the background color). */
    activeFill: number
    /** Extra background layers of an active control (CSS), or `none`. */
    activeTexture: string
    /** Height of the bar under an active control, in its tone; 0: none. */
    activeBar: number
  }
  /** Lamps and LEDs: their corners (CSS radius) and their turn (a square turned by 45° is a diamond). */
  lamp: { radius: string; turn: number }
  /** Chips and badges (states, tags): their corner radius and their cut corners. */
  chip: { radius: number; cut: number }
  /** Drawn lines (dials, tapes, silhouettes): stroke width as a factor of the default (1), and the
   * dashes of the guide lines (SVG `stroke-dasharray`), or `none`. */
  lines: { stroke: number; dash: string }
  /** Curves: line width in pixels, how much of the area under the line is filled (%), and whether
   * the line goes by steps (a terminal trace) rather than straight. */
  curve: { width: number; fill: number; steps: boolean }
  /** A line under blocks of text (values, list lines, names), as a CSS background layer drawn in
   * the text color (`currentColor`), or `none`. It takes no room. */
  edge: string
  /** A mark before labels and list lines ('▸', '>'…); '' : none. */
  bullet: string
  /** Glow of the fills and of the values, as a factor of the default glow (1); 0: none. */
  glow: number
  /** Glow around the values' text, in pixels; 0: none. */
  valueGlow: number
  /** Lines between rows: solid or dashed. */
  rule: 'solid' | 'dashed'
  /** A sign before a value in alert, so that the alert does not rest on color alone; '' : none. */
  alertSigns: { warning: string; danger: string }
  /** The missile alert: how much of its box the alert color fills (%), and its text color then. */
  alert: { fill: number; ink: string | null }
}

/** A style: its id, its name in each language, its colors and its look. */
export interface StyleDef extends StyleLook {
  /** Lowercase letters, digits and dashes, 32 at most: saved in the settings and the layouts. */
  id: string
  name: Record<Lang, string>
  /** One sentence on its look, in each language (the settings page). */
  description: Record<Lang, string>
  colors: StylePalette
  /** Lighter values for the overlay, drawn over the game: no texture, less glow… */
  overlay: Partial<{ [K in keyof StyleLook]: Partial<StyleLook[K]> | StyleLook[K] }>
}
