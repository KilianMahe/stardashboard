<script lang="ts">
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'
  import { formatNumber, reading } from './reading'

  /**
   * Speed and altitude in one compact block: speed and altitude large, radar altitude and vertical
   * speed under them, each with a short trend bar.
   */
  let { fields }: { fields: Fields } = $props()

  const RADAR_RANGE = 1_000_000

  const speed = $derived(reading(fields, 'speed'))
  const alt = $derived(reading(fields, 'alt'))
  const rawRadar = $derived(reading(fields, 'radar_alt'))
  /** In space the game reports the largest float as radar altitude: no ground in range. */
  const radar = $derived(rawRadar.value !== null && rawRadar.value > RADAR_RANGE ? { ...rawRadar, value: null, display: '—' } : rawRadar)
  const vsi = $derived(reading(fields, 'vsi'))

  /** Large numbers without decimals: they move too fast to read them. */
  const whole = (r: typeof speed) => (r.value === null ? r.display : formatNumber(r.value, 0))
  const climb = $derived(vsi.value === null ? 0 : Math.max(-1, Math.min(1, vsi.value / 50)))

  /**
   * Width of a value in em: tabular digits about 0.62 em, the unit at half size. The text shrinks
   * to fit its cell, so that 720 000 000 km/h in quantum travel stays whole.
   */
  const ems = (cell: Cell) => cell.value.length * 0.62 + (cell.value === '—' ? 0 : (cell.unit.length + 1) * 0.31) + (cell.id === 'vsi' ? 0.9 : 0)

  type Cell = { id: string; label: Key; icon: IconName; value: string; unit: string; main: boolean }
  const cells = $derived<Cell[]>([
    { id: 'speed', label: 'widgets.air.speed', icon: 'gauge', value: whole(speed), unit: speed.unit, main: true },
    { id: 'alt', label: 'widgets.air.alt', icon: 'mountain', value: whole(alt), unit: alt.unit, main: true },
    { id: 'radar_alt', label: 'widgets.air.radarAlt', icon: 'radar', value: radar.display, unit: radar.unit, main: false },
    { id: 'vsi', label: 'widgets.air.vsi', icon: 'move-vertical', value: vsi.display, unit: vsi.unit, main: false },
  ])
</script>

<div class="air">
  {#each cells as cell (cell.id)}
    <div class="cell" data-main={cell.main} data-field={cell.id}>
      <span class="label"><Icon name={cell.icon} size={14} /> {t(cell.label)}</span>
      <span class="value sd-num" style:--ems={ems(cell).toFixed(2)}>
        {#if cell.id === 'vsi' && vsi.value !== null}<span class="arrow" aria-hidden="true">{vsi.value > 0.5 ? '▲' : vsi.value < -0.5 ? '▼' : '■'}</span>{/if}
        {cell.value}<small>{cell.value === '—' ? '' : ` ${cell.unit}`}</small>
      </span>
      {#if cell.id === 'vsi'}
        <span class="trend" aria-hidden="true"><span style:left="{50 + Math.min(0, climb) * 50}%" style:width="{Math.abs(climb) * 50}%"></span></span>
      {/if}
    </div>
  {/each}
</div>

<style>
  .air {
    container-type: size;
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1.4fr 1fr;
    gap: 6px 14px;
    min-height: 0;
  }

  .cell {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    padding: 2px 8px;
    border-left: 2px solid var(--sd-line);
  }

  .cell[data-main='true'] {
    border-left-color: var(--sd-accent);
  }

  .label {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
    white-space: nowrap;
  }

  .value {
    overflow: hidden;
    /* Its height, but never wider than its cell (half the widget, less gap, padding and border). */
    font-size: clamp(11px, min(12cqh, calc((50cqi - 32px) / var(--ems, 4))), 26px);
    white-space: nowrap;
  }

  [data-main='true'] .value {
    font-size: clamp(12px, min(20cqh, calc((50cqi - 32px) / var(--ems, 4))), 40px);
    color: var(--sd-accent);
  }

  small {
    font-size: 0.5em;
    color: var(--sd-dim);
  }

  .arrow {
    margin-right: 4px;
    font-size: 0.6em;
    color: var(--sd-dim);
  }

  .trend {
    position: relative;
    height: 4px;
    margin-top: 3px;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-track);
  }

  .trend span {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-accent);
    mask-image: var(--sd-gauge-mask-x, none);
  }
</style>
