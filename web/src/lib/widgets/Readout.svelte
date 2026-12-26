<script lang="ts">
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'
  import { type ReadingOptions, reading } from './reading'
  import type { UnitMemory } from './units'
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

  const memory: UnitMemory = {}
  const r = $derived(reading(fields, field, { ...options, memory }))
  /** About how wide the value is, in em (digits 0.62 em, the unit at half size): its text shrinks so
   * that a long value (720 000 000 km/h in quantum travel) stays whole on one line. */
  const ems = $derived(r.display.length * 0.62 + (r.unit && r.value !== null ? 0.2 + r.unit.length * 0.31 : 0))
</script>

<div class={{ readout: true, iconed: icon !== null }} data-size={size} data-severity={r.severity} data-present={r.present} title={r.def?.longLabel}>
  {#if icon}<span class="icon" style:color={toneColor(r.severity)}><Icon name={icon} size="100%" /></span>{/if}
  {#if label !== ''}<span class="label">{label ?? r.def?.label ?? field}</span>{/if}
  <span class="value" style:color={toneColor(r.severity, 'var(--sd-fg)')} style:--ems={Math.max(ems, 1).toFixed(2)}>
    <span class="sd-num">{r.display}</span>{#if r.unit && r.value !== null}<span class="unit">{r.unit}</span>{/if}
  </span>
</div>

<style>
  .readout {
    /* The style's line under the text (none in some styles). */
    background: var(--sd-edge, none);
    --icon: 0px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    container-type: inline-size;
  }

  .iconed {
    --icon: 38px;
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

  [data-size='lg'].iconed {
    --icon: 46px;
  }

  [data-size='lg'] .icon {
    width: 36px;
    height: 36px;
  }

  .label {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }

  /* The style's mark before the label (none in some styles). */
  .label::before {
    content: var(--sd-bullet, none);
    color: var(--sd-accent);
  }

  .value {
    display: flex;
    align-items: baseline;
    gap: 4px;
    font-size: clamp(11px, calc((100cqi - var(--icon)) / var(--ems)), 24px);
    line-height: 1.1;
    white-space: nowrap;
  }

  [data-size='sm'] .value {
    font-size: clamp(10px, calc((100cqi - var(--icon)) / var(--ems)), 18px);
  }

  [data-size='lg'] .value {
    font-size: clamp(12px, calc((100cqi - var(--icon)) / var(--ems)), 34px);
  }

  .value > .sd-num {
    text-shadow: var(--sd-value-glow, none);
  }

  /* An alert is also told by a sign before the value (styles that set one). */
  [data-severity='warning'] .value > .sd-num::before {
    content: var(--sd-sign-warn, none);
    color: var(--sd-warn);
  }

  [data-severity='danger'] .value > .sd-num::before,
  [data-severity='critical'] .value > .sd-num::before {
    content: var(--sd-sign-danger, none);
    color: var(--sd-danger);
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
