<script lang="ts">
  import type { Fields } from '../protocol'
  import { formatNumber, reading } from './reading'
  import { tapeTicks } from './scale'
  import { toneColor } from './tone'

  /** A vertical moving scale (speed, altitude) with the current value in a window. */
  interface Props {
    fields: Fields
    field: string
    label?: string
    /** Value units between two ticks, and how many ticks between labelled ones. */
    step?: number
    majorEvery?: number
    /** Value units shown above and below the center. */
    span?: number
    /** Side the ticks are on: a speed tape sits left of center, an altitude tape right. */
    side?: 'left' | 'right'
    height?: number
  }

  let { fields, field, label, step = 10, majorEvery = 5, span = 100, side = 'left', height = 240 }: Props = $props()

  const WIDTH = 86
  const r = $derived(reading(fields, field))
  const scale = $derived(height / 2 / span)
  const ticks = $derived(r.value === null ? [] : tapeTicks(r.value, span, step, majorEvery, scale))
  const mid = $derived(height / 2)
  const tickX = $derived(side === 'left' ? WIDTH - 2 : 2)
  const dir = $derived(side === 'left' ? -1 : 1)
</script>

<figure class="tape" data-side={side} title={r.def?.longLabel}>
  <figcaption>{label ?? r.def?.label ?? field}{#if r.unit}<small> {r.unit}</small>{/if}</figcaption>
  <svg viewBox="0 0 {WIDTH} {height}" width={WIDTH} {height} role="img" aria-label="{label ?? r.def?.longLabel ?? field} : {r.display} {r.unit}">
    <rect class="bg" x="0" y="0" width={WIDTH} {height} rx="4" />
    <g class="ticks">
      {#each ticks as tick (tick.value)}
        <line x1={tickX} x2={tickX + dir * (tick.major ? 14 : 7)} y1={mid - tick.offset} y2={mid - tick.offset} class={{ major: tick.major }} />
        {#if tick.major}
          <text x={tickX + dir * 18} y={mid - tick.offset} text-anchor={side === 'left' ? 'end' : 'start'} dominant-baseline="middle">
            {formatNumber(tick.value)}
          </text>
        {/if}
      {/each}
    </g>
    <g class="window" style:--tone={toneColor(r.severity)}>
      <rect x="4" y={mid - 15} width={WIDTH - 8} height="30" rx="3" />
      <text x={WIDTH / 2} y={mid} text-anchor="middle" dominant-baseline="central" class="sd-num">{r.display}</text>
    </g>
  </svg>
</figure>

<style>
  .tape {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    margin: 0;
  }

  figcaption {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-label);
  }

  small {
    color: var(--sd-dim);
  }

  .bg {
    fill: var(--sd-control);
    stroke: var(--sd-line);
    stroke-width: var(--sd-stroke, 1);
    rx: min(4px, var(--sd-radius-control, 4px));
  }

  .ticks line {
    stroke: var(--sd-muted);
    stroke-width: calc(1 * var(--sd-stroke, 1));
  }

  .ticks line.major {
    stroke: var(--sd-dim);
    stroke-width: calc(1.5 * var(--sd-stroke, 1));
  }

  .ticks text {
    font-family: var(--sd-font-num);
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    fill: var(--sd-dim);
  }

  .window rect {
    rx: min(3px, var(--sd-radius-control, 3px));
    fill: var(--sd-bg);
    stroke: var(--tone);
    stroke-width: calc(1.5 * var(--sd-stroke, 1));
  }

  .window text {
    font-size: calc(20px * var(--sd-font-scale, 1));
    fill: var(--sd-fg);
  }
</style>
