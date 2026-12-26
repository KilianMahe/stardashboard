<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
  import { compassTicks, headingLabel, wrapHeading } from './scale'

  /** A horizontal heading strip with the current heading in a window. */
  interface Props {
    fields: Fields
    field?: string
    width?: number
    /** Degrees shown on each side of the center. */
    span?: number
  }

  let { fields, field = 'heading', width: initial = 360, span = 60 }: Props = $props()
  // The strip takes the width of its cell; its height scales down to fit when the cell is low.
  // svelte-ignore state_referenced_locally
  let width = $state(initial)

  const HEIGHT = 56 // also the max-height of the svg, in the style
  const r = $derived(reading(fields, field))
  const heading = $derived(r.value === null ? null : wrapHeading(r.value))
  const scale = $derived(width / 2 / span)
  const ticks = $derived(heading === null ? [] : compassTicks(heading, span, 5, 6, scale))
  const mid = $derived(width / 2)
</script>

<figure class="compass" title={r.def?.longLabel} bind:clientWidth={width}>
  <svg viewBox="0 0 {width} {HEIGHT}" preserveAspectRatio="xMidYMid meet" role="img" aria-label={t('widgets.compass.aria', { heading: heading === null ? '—' : Math.round(heading) })}>
    <rect class="bg" x="0" y="0" {width} height={HEIGHT} rx="4" />
    {#each ticks as tick (tick.offset)}
      <line x1={mid + tick.offset} x2={mid + tick.offset} y1={HEIGHT} y2={HEIGHT - (tick.major ? 14 : 7)} class={{ major: tick.major }} />
      {#if tick.major}
        <text x={mid + tick.offset} y={HEIGHT - 20} text-anchor="middle" class={{ cardinal: headingLabel(tick.value).length < 3 }}>
          {headingLabel(tick.value)}
        </text>
      {/if}
    {/each}
    <g class="window">
      <rect x={mid - 30} y="3" width="60" height="24" rx="3" />
      <text x={mid} y="15" text-anchor="middle" dominant-baseline="central" class="sd-num">
        {heading === null ? '—' : String(Math.round(heading) % 360).padStart(3, '0')}°
      </text>
    </g>
  </svg>
</figure>

<style>
  .compass {
    flex: 1;
    display: flex;
    align-items: center;
    min-width: 0;
    min-height: 0;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
    max-height: 56px;
  }

  .bg {
    fill: var(--sd-control);
    stroke: var(--sd-line);
    stroke-width: var(--sd-stroke, 1);
    rx: min(4px, var(--sd-radius-control, 4px));
  }

  line {
    stroke: var(--sd-muted);
  }

  line.major {
    stroke: var(--sd-dim);
    stroke-width: calc(1.5 * var(--sd-stroke, 1));
  }

  text {
    font-family: var(--sd-font-num);
    font-size: calc(11px * var(--sd-font-scale, 1));
    font-weight: 600;
    fill: var(--sd-dim);
  }

  text.cardinal {
    font-size: calc(13px * var(--sd-font-scale, 1));
    fill: var(--sd-accent);
  }

  .window rect {
    rx: min(3px, var(--sd-radius-control, 3px));
    fill: var(--sd-bg);
    stroke: var(--sd-accent);
    stroke-width: calc(1.5 * var(--sd-stroke, 1));
  }

  .window text {
    font-size: calc(17px * var(--sd-font-scale, 1));
    fill: var(--sd-fg);
  }
</style>
