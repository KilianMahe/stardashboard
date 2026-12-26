<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { formatNumber, reading } from './reading'
  import { toneColor } from './tone'

  /** G-meter: current load as a bar from -range to +range, with the peak since the last reset. */
  interface Props {
    fields: Fields
    current?: string
    peak?: string
    range?: number
  }

  let { fields, current = 'g_current', peak = 'g_max', range = 10 }: Props = $props()

  const g = $derived(reading(fields, current, { high: { warning: 6, danger: 8, critical: 9.5 }, low: { warning: -3, danger: -5 } }))
  const gMax = $derived(reading(fields, peak))
  const clamp = (v: number) => Math.max(-range, Math.min(range, v))
  const pos = (v: number) => 50 + (clamp(v) / range) * 50
  const from = $derived(g.value === null ? 50 : Math.min(50, pos(g.value)))
  const to = $derived(g.value === null ? 50 : Math.max(50, pos(g.value)))
</script>

<div class="gmeter" title={t('widgets.gmeter.load')} role="meter" aria-label={t('widgets.gmeter.load')} aria-valuemin={-range} aria-valuemax={range} aria-valuenow={g.value ?? undefined}>
  <div class="head">
    <span class="label">G</span>
    <span class="value sd-num" style:color={toneColor(g.severity, 'var(--sd-fg)')}>{g.display}</span>
    <span class="peak">MAX <span class="sd-num">{gMax.display}</span></span>
  </div>
  <div class="track">
    <div class="fill" style:left="{from}%" style:width="{to - from}%" style:--fill={toneColor(g.severity)}></div>
    {#if gMax.value !== null}<div class="peak-mark" style:left="{pos(gMax.value)}%"></div>{/if}
    <div class="zero"></div>
  </div>
  <div class="scale"><span>{formatNumber(-range)}</span><span>0</span><span>+{formatNumber(range)}</span></div>
</div>

<style>
  .gmeter {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .label {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  .value {
    flex: 1;
    font-size: calc(22px * var(--sd-font-scale, 1));
  }

  .peak {
    font-size: calc(12px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
  }

  .track {
    position: relative;
    height: 10px;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-track);
  }

  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    background: var(--fill);
    mask-image: var(--sd-gauge-mask-x, none);
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--fill);
  }

  .zero,
  .peak-mark {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
  }

  .zero {
    left: calc(50% - 1px);
    background: var(--sd-dim);
  }

  .peak-mark {
    background: var(--sd-warn);
  }

  .scale {
    display: flex;
    justify-content: space-between;
    font-family: var(--sd-font-num);
    font-size: calc(11px * var(--sd-font-scale, 1));
    color: var(--sd-muted);
  }
</style>
