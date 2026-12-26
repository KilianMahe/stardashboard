<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import uPlot from 'uplot'
  import 'uplot/dist/uPlot.min.css'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
  import { appStyle } from '../styles/appearance.svelte'
  import { SlidingSeries } from './series'

  /** A curve of a field over the last seconds, sampled a few times a second (uPlot). */
  interface Props {
    fields: Fields
    field: string
    label?: string
    /** Seconds shown. */
    window?: number
    /** Samples a second. */
    rate?: number
    /** Fixed vertical range; automatic otherwise. */
    min?: number
    max?: number
    height?: number
    /** Theme color variable of the line. */
    color?: string
    /** More series on the same plot (3 at most), each in its color. */
    more?: readonly { field: string; label?: string; color?: 'accent' | 'ok' | 'warn' | 'danger' }[]
  }

  let {
    fields,
    field,
    label,
    window: seconds = 60,
    rate = 4,
    min,
    max,
    height = 120,
    color = '--sd-accent',
    more = [],
  }: Props = $props()

  const current = $derived(reading(fields, field))
  /** The unit after its number: the money's unit holds its own non-breaking space. */
  const spaced = (unit: string) => (unit.startsWith('\u00A0') ? unit : `\u00A0${unit}`)
  // The other series: their own color, or the next one of the palette.
  const PALETTE = ['--sd-ok', '--sd-warn', '--sd-danger', '--sd-accent'] as const
  const extra = $derived(
    more.map((item, i) => ({ ...item, colorVar: item.color ? `--sd-${item.color}` : PALETTE[i % PALETTE.length]!, reading: reading(fields, item.field) })),
  )
  let box: HTMLDivElement
  let plot: uPlot | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let resize: ResizeObserver | undefined
  // The window is fixed for the life of the widget: changing it means a new widget.
  // svelte-ignore state_referenced_locally
  const series = new SlidingSeries(seconds)
  // One more sliding series for each other field, fixed like the window (a change means a new widget).
  // svelte-ignore state_referenced_locally
  const others = more.map(() => new SlidingSeries(seconds))

  function cssVar(name: string): string {
    return getComputedStyle(box).getPropertyValue(name).trim() || '#39b6ff'
  }

  /** A number from a style variable, or `fallback` without one. */
  function cssNumber(name: string, fallback: number): number {
    const value = Number.parseFloat(getComputedStyle(box).getPropertyValue(name))
    return Number.isFinite(value) ? value : fallback
  }

  /** The dashes of the style's guide lines, for the grid; none: solid. */
  function dashes(): number[] {
    const value = getComputedStyle(box).getPropertyValue('--sd-dash').trim()
    const parts = value.split(/[\s,]+/).map(Number)
    return value !== '' && value !== 'none' && parts.every((n) => Number.isFinite(n) && n >= 0) ? parts : []
  }

  /** Draws the plot with the current colours and range; again when they change, keeping the samples. */
  function build(): void {
    plot?.destroy()
    const stroke = cssVar(color)
    const grid = cssVar('--sd-track')
    const text = cssVar('--sd-dim')
    const font = `11px ${cssVar('--sd-font-num')}`
    // The style's trace: its width, how much it fills under the line, steps or straight lines.
    const width = cssNumber('--sd-curve-w', 2)
    const filled = cssNumber('--sd-curve-fill', 100) / 100
    const alpha = Math.round(0x22 * filled)
    const paths = cssNumber('--sd-curve-steps', 0) === 1 ? uPlot.paths.stepped?.({ align: 1 }) : undefined
    plot = new uPlot(
      {
        width: box.clientWidth || 300,
        height: box.clientHeight || height,
        legend: { show: false },
        cursor: { show: false },
        scales: {
          x: { time: false },
          y: min !== undefined && max !== undefined ? { auto: false, range: [min, max] } : { auto: true },
        },
        axes: [
          { show: false },
          { stroke: text, font, size: 44, grid: { stroke: grid, width: 1, dash: dashes() }, ticks: { show: false } },
        ],
        series: [
          {},
          {
            stroke,
            width,
            paths,
            fill: /^#[0-9a-f]{6}$/i.test(stroke) && others.length === 0 && alpha > 0 ? `${stroke}${alpha.toString(16).padStart(2, '0')}` : undefined,
            spanGaps: false,
            points: { show: false },
          },
          ...extra.map((item) => ({ stroke: cssVar(item.colorVar), width, paths, spanGaps: false, points: { show: false } })),
        ],
      },
      [series.times, series.values, ...others.map((other) => other.values)],
      box,
    )
    if (series.times.length > 0) plot.setScale('x', { min: series.times[series.times.length - 1]! - seconds, max: series.times[series.times.length - 1]! })
  }

  onMount(() => {
    build()
    // The plot fills what its cell leaves; `height` is only the size before the first layout.
    resize = new ResizeObserver(() => plot?.setSize({ width: box.clientWidth, height: Math.max(40, box.clientHeight) }))
    resize.observe(box)
    timer = setInterval(sample, 1000 / rate)
    sample()
  })

  // A new colour or range from the settings shows at once, on the dashboard and in the preview.
  $effect(() => {
    // The style counts too: its colors and its trace.
    void [color, min, max, extra.map((item) => item.colorVar).join(), appStyle().id]
    untrack(() => {
      if (plot !== undefined) build()
    })
  })

  function sample(): void {
    if (plot === undefined) return
    const now = performance.now() / 1000
    series.push(now, current.value)
    others.forEach((other, i) => other.push(now, extra[i]?.reading.value ?? null))
    plot.setData([series.times, series.values, ...others.map((other) => other.values)], false)
    plot.setScale('x', { min: now - seconds, max: now })
  }

  onDestroy(() => {
    clearInterval(timer)
    resize?.disconnect()
    plot?.destroy()
  })
</script>

<figure class="curve">
  <figcaption>
    {#if extra.length === 0}
    <span class="label">{label ?? current.def?.label ?? field}</span>
    <span class="value sd-num">{current.display}{#if current.unit && current.value !== null}<small>{spaced(current.unit)}</small>{/if}</span>
    {:else}
    <span class="series">
      <span class="label" style:--line="var({color})">{label ?? current.def?.label ?? field}</span>
      <span class="value sd-num">{current.display}{#if current.unit && current.value !== null}<small>{spaced(current.unit)}</small>{/if}</span>
    </span>
    {#each extra as item, i (i)}
      <span class="series">
        <span class="label" style:--line="var({item.colorVar})">{item.label ?? item.reading.def?.label ?? item.field}</span>
        <span class="value sd-num">{item.reading.display}{#if item.reading.unit && item.reading.value !== null}<small>{spaced(item.reading.unit)}</small>{/if}</span>
      </span>
    {/each}
    {/if}
  </figcaption>
  <div class="plot" bind:this={box} role="img" aria-label={t('widgets.curve.aria', { label: label ?? current.def?.longLabel ?? field, seconds })}></div>
</figure>

<style>
  .curve {
    container-type: size;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    min-height: 0;
    margin: 0;
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 2px 12px;
  }

  .series {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  /* With several series, a mark of each line's color before its name. */
  figcaption:has(.series + .series) .label::before {
    content: '';
    display: inline-block;
    width: 10px;
    height: 2px;
    margin-right: 5px;
    vertical-align: middle;
    background: var(--line);
  }

  .label {
    min-width: 0;
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
    overflow-wrap: anywhere;
  }

  .value {
    font-size: calc(18px * var(--sd-font-scale, 1));
  }

  small {
    font-size: 0.65em;
    color: var(--sd-dim);
  }

  .plot {
    position: relative;
    clip-path: var(--sd-control-clip, none);
    background-image: var(--sd-panel-texture, none);
    flex: 1;
    min-width: 0;
    min-height: 40px;
    overflow: hidden;
  }

  .plot :global(.uplot) {
    position: absolute;
    inset: 0;
  }

  .value {
    white-space: nowrap;
  }

  /* Too low for a plot: only the value, whole and centered. */
  @container (max-height: 70px) {
    .plot {
      display: none;
    }

    figcaption {
      flex: 1;
      flex-wrap: nowrap;
      justify-content: center;
      align-items: center;
      min-width: 0;
    }

    .label {
      display: none;
    }

    .value {
      font-size: clamp(9px, min(70cqh, 10.5cqw), 18px);
    }
  }
</style>
