<script lang="ts">
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'
  import { type ReadingOptions, reading } from './reading'
  import { toneColor } from './tone'

  /** A labelled value with its unit, colored by severity. */
  interface Props extends ReadingOptions {
    fields: Fields
    field: string
    /** Label shown; the field's short label by default. */
    label?: string
    size?: 'sm' | 'md' | 'lg'
    /** Icon on the left of the value. An empty label hides the label. */
    icon?: IconName | null
  }

  let { fields, field, label, size = 'md', icon = null, ...options }: Props = $props()

  const r = $derived(reading(fields, field, options))
</script>

<div class={{ readout: true, iconed: icon !== null }} data-size={size} data-severity={r.severity} data-present={r.present} title={r.def?.longLabel}>
  {#if icon}<span class="icon" style:color={toneColor(r.severity)}><Icon name={icon} size="100%" /></span>{/if}
  {#if label !== ''}<span class="label">{label ?? r.def?.label ?? field}</span>{/if}
  <span class="value" style:color={toneColor(r.severity, 'var(--sd-fg)')}>
    <span class="sd-num">{r.display}</span>{#if r.unit && r.value !== null}<span class="unit">{r.unit}</span>{/if}
  </span>
</div>

<style>
  .readout {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .iconed {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    column-gap: 10px;
  }

  .iconed > :not(.icon) {
    grid-column: 2;
  }

  .icon {
    grid-row: 1 / span 2;
    display: flex;
    width: 28px;
    height: 28px;
  }

  [data-size='lg'] .icon {
    width: 36px;
    height: 36px;
  }

  .label {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: var(--sd-dim);
    text-transform: uppercase;
    white-space: nowrap;
  }

  .value {
    display: flex;
    align-items: baseline;
    gap: 4px;
    font-size: 24px;
    line-height: 1.1;
    white-space: nowrap;
  }

  [data-size='sm'] .value {
    font-size: 18px;
  }

  [data-size='lg'] .value {
    font-size: 34px;
  }

  .unit {
    font-size: 0.5em;
    color: var(--sd-dim);
  }

  [data-present='false'] .value {
    color: var(--sd-muted) !important;
  }

  [data-severity='critical'] .value {
    animation: sd-pulse 1s infinite;
  }
</style>
