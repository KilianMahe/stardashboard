<script lang="ts">
  import type { Fields } from '../protocol'
  import { type ReadingOptions, reading } from './reading'
  import type { UnitMemory } from './units'
  import { toneColor } from './tone'

  /** A bar gauge: horizontal with its value, or vertical. Needs a range (field or `max`). */
  interface Props extends ReadingOptions {
    fields: Fields
    field: string
    label?: string
    orientation?: 'horizontal' | 'vertical'
  }

  let { fields, field, label, orientation = 'horizontal', ...options }: Props = $props()

  const memory: UnitMemory = {}
  const r = $derived(reading(fields, field, { ...options, memory }))
  const percent = $derived((r.ratio ?? 0) * 100)
</script>

<div
  class="bar"
  data-orientation={orientation}
  data-severity={r.severity}
  role="meter"
  aria-label={label ?? r.def?.longLabel ?? field}
  aria-valuemin={r.min}
  aria-valuemax={r.max ?? undefined}
  aria-valuenow={r.value ?? undefined}
  title={r.def?.longLabel}
>
  <div class="head">
    <span class="label">{label ?? r.def?.label ?? field}</span>
    <span class="value sd-num">{r.display}{#if r.unit && r.value !== null}<small>{r.unit}</small>{/if}</span>
  </div>
  <div class="track">
    <div
      class="fill"
      style:--fill={toneColor(r.severity)}
      style:width={orientation === 'horizontal' ? `${percent}%` : undefined}
      style:height={orientation === 'vertical' ? `${percent}%` : undefined}
    ></div>
  </div>
</div>

<style>
  .bar {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .label {
    min-width: 0;
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }

  .value {
    font-size: calc(16px * var(--sd-font-scale, 1));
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

  small {
    margin-left: 2px;
    font-size: 0.65em;
    color: var(--sd-dim);
  }

  .track {
    position: relative;
    height: var(--sd-gauge-h, 8px);
    overflow: hidden;
    border-radius: var(--sd-gauge-radius, 2px);
    background: var(--sd-track);
  }

  /* Graduations across the bar (styles that set them), over the fill. */
  .track::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--sd-gauge-ticks-x, none);
    pointer-events: none;
  }

  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--fill);
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--fill);
    mask-image: var(--sd-gauge-mask-x, none);
    transition: width 0.15s linear, height 0.15s linear;
  }

  [data-orientation='vertical'] {
    flex-direction: column-reverse;
    align-items: center;
    height: 100%;
  }

  [data-orientation='vertical'] .head {
    flex-direction: column;
    align-items: center;
    gap: 0;
  }

  [data-orientation='vertical'] .track {
    flex: 1;
    width: calc(var(--sd-gauge-h, 8px) + 6px);
    height: auto;
    min-height: 60px;
  }

  [data-orientation='vertical'] .track::after {
    background: var(--sd-gauge-ticks-y, none);
  }

  [data-orientation='vertical'] .fill {
    inset: auto 0 0 0;
    mask-image: var(--sd-gauge-mask-y, none);
    mask-position: bottom;
  }
</style>
