<script lang="ts">
  import type { Fields } from '../protocol'
  import { type ReadingOptions, reading } from './reading'
  import type { UnitMemory } from './units'
  import { toneColor } from './tone'

  /** A 270° ring gauge with the value in the middle, as on the mockups. */
  interface Props extends ReadingOptions {
    fields: Fields
    field: string
    label?: string
    /** Diameter in pixels. */
    size?: number
  }

  let { fields, field, label, size = 100, ...options }: Props = $props()

  const memory: UnitMemory = {}
  const r = $derived(reading(fields, field, { ...options, memory }))
  const RADIUS = 40
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const ARC = CIRCUMFERENCE * 0.75
  const filled = $derived(ARC * (r.ratio ?? 0))
  const color = $derived(toneColor(r.severity))
</script>

<figure
  class="ring"
  data-severity={r.severity}
  role="meter"
  aria-label={label ?? r.def?.longLabel ?? field}
  aria-valuemin={r.min}
  aria-valuemax={r.max ?? undefined}
  aria-valuenow={r.value ?? undefined}
  title={r.def?.longLabel}
>
  <div class="dial" style:width="{size}px" style:height="{size}px">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        class="track"
        stroke-dasharray="{ARC} {CIRCUMFERENCE}"
        transform="rotate(135 50 50)"
      />
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        class="fill"
        stroke={color}
        style:filter="drop-shadow(0 0 4px {color})"
        stroke-dasharray="{filled} {CIRCUMFERENCE}"
        transform="rotate(135 50 50)"
      />
    </svg>
    <div class="center">
      <span class="value sd-num" style:font-size="{size * 0.24}px">{r.display}</span>
      {#if r.unit && r.value !== null}<span class="unit">{r.unit}</span>{/if}
    </div>
  </div>
  <figcaption>{label ?? r.def?.label ?? field}</figcaption>
</figure>

<style>
  .ring {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    margin: 0;
  }

  .dial {
    position: relative;
    flex: none;
  }

  svg {
    width: 100%;
    height: 100%;
  }

  circle {
    fill: none;
    stroke-width: 7;
    stroke-linecap: round;
  }

  .track {
    stroke: var(--sd-track);
  }

  .fill {
    transition: stroke-dasharray 0.15s linear;
  }

  .center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }

  .unit {
    font-size: 12px;
    color: var(--sd-dim);
  }

  figcaption {
    max-width: 100%;
    text-align: center;
    overflow-wrap: anywhere;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: var(--sd-label);
    text-transform: uppercase;
  }

  [data-severity='critical'] .fill {
    animation: sd-pulse 1s infinite;
  }
</style>
