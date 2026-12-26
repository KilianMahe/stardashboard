<script lang="ts">
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import { fieldIcon, type IconName } from '../ui/icons'
  import { type ReadingOptions, reading } from './reading'
  import type { UnitMemory } from './units'
  import { toneColor } from './tone'

  /**
   * One vital sign: its name, an icon inside a ring gauge colored by severity, and the value with
   * its unit. Sizes follow the tile's width (container units), so it fits any grid cell.
   */
  interface Props extends ReadingOptions {
    fields: Fields
    field: string
    label?: string
    icon?: IconName | null
    /** Dial on the left, name and value on the right: for tiles one above the other. */
    row?: boolean
  }

  let { fields, field, label, icon = null, row = false, ...options }: Props = $props()

  const memory: UnitMemory = {}
  const r = $derived(reading(fields, field, { ...options, memory }))
  const glyph = $derived(icon ?? fieldIcon(field) ?? 'gauge')
  const RADIUS = 42
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const ARC = CIRCUMFERENCE * 0.75
  const filled = $derived(ARC * (r.ratio ?? 0))
  const color = $derived(r.present ? toneColor(r.severity) : 'var(--sd-muted)')
</script>

<figure
  class={{ vital: true, row }}
  data-severity={r.severity}
  role="meter"
  aria-label={label ?? r.def?.longLabel ?? field}
  aria-valuemin={r.min}
  aria-valuemax={r.max ?? undefined}
  aria-valuenow={r.value ?? undefined}
  title={r.def?.longLabel}
>
  {#if !row}<figcaption>{label ?? r.def?.label ?? field}</figcaption>{/if}
  <div class="dial" style:color>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={RADIUS} class="track" stroke-dasharray="{ARC} {CIRCUMFERENCE}" transform="rotate(135 50 50)" />
      {#if r.ratio !== null}
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          class="fill"
          stroke="currentColor"
          stroke-dasharray="{filled} {CIRCUMFERENCE}"
          transform="rotate(135 50 50)"
        />
      {/if}
    </svg>
    <span class="glyph"><Icon name={glyph} size="100%" stroke={1.6} /></span>
  </div>
  <div class="text">
    {#if row}<span class="caption">{label ?? r.def?.label ?? field}</span>{/if}
    <div class="reading">
      <span class="value sd-num">{r.display}</span>
      {#if r.unit && r.value !== null}<span class="unit">{r.unit}</span>{/if}
    </div>
  </div>
</figure>

<style>
  .text {
    display: contents;
  }

  /* One tile above the other: the size follows the tile's height. */
  .vital.row {
    container-type: size;
    flex-direction: row;
    justify-content: flex-start;
    gap: 10px;
    width: 100%;
  }

  .row .dial {
    width: auto;
    height: clamp(20px, 82cqh, 90px);
  }

  .row .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .row .caption {
    font-size: clamp(9px, 22cqh, 13px);
  }

  .row .value {
    font-size: clamp(12px, 38cqh, 26px);
  }

  .row .unit {
    font-size: clamp(9px, 20cqh, 14px);
  }

  .vital {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    height: 100%;
    margin: 0;
  }

  figcaption,
  .caption {
    max-width: 100%;
    font-size: clamp(10px, 9cqi, 13px);
    font-weight: 600;
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
    text-align: center;
    overflow-wrap: anywhere;
  }

  .dial {
    position: relative;
    width: clamp(40px, 52cqi, 120px);
    aspect-ratio: 1;
    flex: none;
  }

  /* The ring's look comes from the style: width and ends of its stroke, blocks (a mask). */
  svg {
    width: 100%;
    height: 100%;
    mask-image: var(--sd-ring-mask, none);
  }

  circle {
    fill: none;
    stroke-width: var(--sd-ring-w, 7);
    stroke-linecap: var(--sd-ring-cap, round);
  }

  .track {
    stroke: var(--sd-track);
  }

  .fill {
    filter: drop-shadow(0 0 calc(3px * var(--sd-glow, 1)) currentColor);
    transition: stroke-dasharray 0.15s linear;
  }

  .glyph {
    position: absolute;
    inset: 30%;
    display: flex;
  }

  .reading {
    display: flex;
    align-items: baseline;
    gap: 3px;
    line-height: 1.1;
  }

  .value {
    font-size: clamp(15px, 16cqi, 30px);
    color: var(--sd-fg);
    text-shadow: var(--sd-value-glow, none);
  }

  /* An alert is also told by a sign before the value (styles that set one). */
  [data-severity='warning'] .value::before {
    content: var(--sd-sign-warn, none);
    color: var(--sd-warn);
  }

  [data-severity='danger'] .value::before,
  [data-severity='critical'] .value::before {
    content: var(--sd-sign-danger, none);
    color: var(--sd-danger);
  }


  .unit {
    font-size: clamp(10px, 8cqi, 14px);
    color: var(--sd-dim);
  }

  [data-severity='critical'] .fill {
    animation: sd-pulse 1s infinite;
  }
</style>
