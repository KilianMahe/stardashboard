<script lang="ts">
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'
  import { reading } from './reading'
  import { toneColor } from './tone'

  /**
   * Hydrogen and quantum fuel, two vertical gauges side by side, in percent, with the warning line.
   * A missing field shows a dash; an empty tank shows 0 %.
   */
  let { fields }: { fields: Fields } = $props()

  const TANKS: { field: string; label: string; icon: IconName }[] = [
    { field: 'h2_fuel', label: 'Hydrogène', icon: 'fuel' },
    { field: 'qt_fuel', label: 'Quantique', icon: 'orbit' },
  ]

  const tanks = $derived(
    TANKS.map((tank) => {
      const r = reading(fields, tank.field, { min: 0, max: 100 })
      const warn = r.def?.low?.warning ?? null
      return { ...tank, r, warn, color: r.present ? toneColor(r.severity, 'var(--sd-accent)') : 'var(--sd-muted)' }
    }),
  )
</script>

<div class="fuel">
  {#each tanks as tank (tank.field)}
    <div
      class="tank"
      role="meter"
      aria-label={tank.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={tank.r.value ?? undefined}
      data-severity={tank.r.severity}
      style:--fill={tank.color}
    >
      <div class="tube">
        <div class="level" style:height="{(tank.r.ratio ?? 0) * 100}%"></div>
        {#if tank.warn !== null}<div class="warn" style:bottom="{tank.warn}%" title="Alerte à {tank.warn} %"></div>{/if}
      </div>
      <div class="info">
        <span class="icon"><Icon name={tank.icon} size={18} /></span>
        <span class="value sd-num">{tank.r.display}<small>{tank.r.present ? '%' : ''}</small></span>
        <span class="label">{tank.label}</span>
      </div>
    </div>
  {/each}
</div>

<style>
  .fuel {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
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
    border-radius: 3px;
    background: var(--sd-track);
    overflow: hidden;
  }

  .level {
    position: absolute;
    inset: auto 0 0;
    background: var(--fill);
    box-shadow: 0 0 6px var(--fill);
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

  .label {
    overflow: hidden;
    font-size: 11px;
    letter-spacing: 0.1em;
    color: var(--sd-label);
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>
