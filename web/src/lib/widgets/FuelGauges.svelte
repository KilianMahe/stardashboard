<script lang="ts">
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'
  import { formatNumber, reading } from './reading'
  import { toneColor } from './tone'

  /**
   * Hydrogen and quantum fuel and the boost reserve, vertical gauges side by side, in percent, with
   * the warning line. A missing field shows a dash; an empty tank shows 0 %. The boost says whether it
   * is ready, recharging, engaged or critical.
   */
  let { fields }: { fields: Fields } = $props()

  const TANKS: { field: string; label: Key; icon: IconName }[] = [
    { field: 'h2_fuel', label: 'widgets.fuel.hydrogen', icon: 'fuel' },
    { field: 'qt_fuel', label: 'widgets.quantum', icon: 'orbit' },
  ]

  const tanks = $derived(
    TANKS.map((tank) => {
      const r = reading(fields, tank.field, { min: 0, max: 100 })
      const warn = r.def?.low?.warning ?? null
      const color = r.present ? toneColor(r.severity, 'var(--sd-accent)') : 'var(--sd-muted)'
      const { ratio, value, display, present, severity } = r
      return { ...tank, label: t(tank.label), ratio, value, display, present, severity, warn, color, state: null as string | null }
    }),
  )

  /** The boost reserve: the game gives it from 0 to 1, the catalog shows it in % (ticket 510). */
  const boost = $derived.by(() => {
    const r = reading(fields, 'boost_reserves', { min: 0, max: 100 })
    const engaged = fields.boost_engaged?.value === true
    const critical = fields.boost_critical?.value === true
    const percent = r.value === null ? null : Math.round(r.value)
    const state = !r.present
      ? null
      : t(critical ? 'widgets.fuel.state.critical' : engaged ? 'widgets.fuel.state.active' : (percent ?? 0) < 100 ? 'widgets.fuel.state.recharging' : 'widgets.fuel.state.ready')
    const color = !r.present ? 'var(--sd-muted)' : critical ? 'var(--sd-danger)' : engaged ? 'var(--sd-ok)' : 'var(--sd-accent)'
    return {
      field: 'boost_reserves',
      label: t('widgets.fuel.boost'),
      icon: 'zap' as IconName,
      ratio: r.ratio,
      value: percent,
      display: percent === null ? '—' : formatNumber(percent),
      present: r.present,
      severity: critical ? ('danger' as const) : r.severity,
      warn: null as number | null,
      color,
      state,
    }
  })

  const gauges = $derived([...tanks, boost])
</script>

<div class="fuel">
  {#each gauges as tank (tank.field)}
    <div
      class="tank"
      role="meter"
      aria-label={tank.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={tank.value ?? undefined}
      data-severity={tank.severity}
      style:--fill={tank.color}
    >
      <div class="tube">
        <div class="level" style:height="{(tank.ratio ?? 0) * 100}%"></div>
        {#if tank.warn !== null}<div class="warn" style:bottom="{tank.warn}%" title={t('widgets.fuel.warnAt', { value: tank.warn })}></div>{/if}
      </div>
      <div class="info">
        <span class="icon"><Icon name={tank.icon} size={18} /></span>
        <span class="value sd-num">{tank.display}<small>{tank.present ? '%' : ''}</small></span>
        <span class="label">{tank.label}</span>
        {#if tank.state}<span class="state" data-testid="boost-state">{tank.state}</span>{/if}
      </div>
    </div>
  {/each}
</div>

<style>
  .fuel {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    min-height: 0;
  }

  .tank {
    display: flex;
    gap: 8px;
    min-height: 0;
  }

  .tube {
    position: relative;
    flex: none;
    width: 16px;
    border: 1px solid var(--sd-line);
    border-radius: min(3px, var(--sd-gauge-radius, 3px) * 1.5);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-track);
    overflow: hidden;
  }

  /* Graduations across the tube (styles that set them), over the level. */
  .tube::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--sd-gauge-ticks-y, none);
    pointer-events: none;
  }

  .level {
    position: absolute;
    inset: auto 0 0;
    background: var(--fill);
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--fill);
    mask-image: var(--sd-gauge-mask-y, none);
    mask-position: bottom;
    transition: height 0.3s;
  }

  .warn {
    position: absolute;
    left: -1px;
    right: -1px;
    border-top: 2px dashed var(--sd-warn);
  }

  .info {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 2px;
    min-width: 0;
  }

  .icon {
    display: flex;
    color: var(--fill);
  }

  .value {
    font-size: clamp(18px, 2.2vw, 28px);
    color: var(--fill);
  }

  small {
    font-size: 0.55em;
    color: var(--sd-dim);
  }

  .state {
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
    color: var(--fill);
    text-transform: uppercase;
  }

  .label {
    overflow: hidden;
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>
