<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import uPlot from 'uplot'
  import 'uplot/dist/uPlot.min.css'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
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
  }: Props = $props()

  const current = $derived(reading(fields, field))
  let box: HTMLDivElement
  let plot: uPlot | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let resize: ResizeObserver | undefined
  // The window is fixed for the life of the widget: changing it means a new widget.
  // svelte-ignore state_referenced_locally
  const series = new SlidingSeries(seconds)

  function cssVar(name: string): string {
    return getComputedStyle(box).getPropertyValue(name).trim() || '#39b6ff'
  }

  onMount(() => {
    const stroke = cssVar(color)
    const grid = cssVar('--sd-track')
    const text = cssVar('--sd-dim')
    const font = `11px ${cssVar('--sd-font-num')}`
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
          { stroke: text, font, size: 44, grid: { stroke: grid, width: 1 }, ticks: { show: false } },
        ],
        series: [{}, { stroke, width: 2, fill: /^#[0-9a-f]{6}$/i.test(stroke) ? `${stroke}22` : undefined, spanGaps: false, points: { show: false } }],
      },
      [[], []],
      box,
    )
    // The plot fills what its cell leaves; `height` is only the size before the first layout.
    resize = new ResizeObserver(() => plot?.setSize({ width: box.clientWidth, height: Math.max(40, box.clientHeight) }))
    resize.observe(box)
    timer = setInterval(sample, 1000 / rate)
  })

  function sample(): void {
    if (plot === undefined) return
    const now = performance.now() / 1000
    series.push(now, current.value)
    plot.setData([series.times, series.values], false)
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
    <span class="label">{label ?? current.def?.label ?? field}</span>
    <span class="value sd-num">{current.display}{#if current.unit && current.value !== null}<small> {current.unit}</small>{/if}</span>
  </figcaption>
  <div class="plot" bind:this={box} role="img" aria-label={t('widgets.curve.aria', { label: label ?? current.def?.longLabel ?? field, seconds })}></div>
</figure>

<style>
  .curve {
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
    justify-content: space-between;
    align-items: baseline;
  }

  .label {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: var(--sd-dim);
  }

  .value {
    font-size: 18px;
  }

  small {
    font-size: 0.65em;
    color: var(--sd-dim);
  }

  .plot {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 40px;
    overflow: hidden;
  }

  .plot :global(.uplot) {
    position: absolute;
    inset: 0;
  }
</style>
