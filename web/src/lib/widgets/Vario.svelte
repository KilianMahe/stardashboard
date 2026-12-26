<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'

  /**
   * Vertical speed: a needle on a half dial, climb up and descent down. The telemetry has no
   * pitch nor roll, so this stands in for an artificial horizon.
   */
  interface Props {
    fields: Fields
    field?: string
    /** Full scale, in the field's unit (m/s). */
    range?: number
    size?: number
  }

  let { fields, field = 'vsi', range = 50, size = 120 }: Props = $props()

  const r = $derived(reading(fields, field))
  /** Needle angle: 0 is level (pointing left), ±90° at full scale. */
  const angle = $derived(r.value === null ? 0 : (Math.max(-range, Math.min(range, r.value)) / range) * 90)
  const marks = [-1, -0.5, 0, 0.5, 1]
</script>

<figure class="vario" title={r.def?.longLabel}>
  <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={t('widgets.vario.aria', { value: r.display, unit: r.unit })}>
    <path class="dial" d="M 50 8 A 42 42 0 0 0 50 92" />
    {#each marks as mark (mark)}
      <line
        x1="8"
        y1="50"
        x2="16"
        y2="50"
        transform="rotate({mark * 90} 50 50)"
        class={{ level: mark === 0 }}
      />
    {/each}
    <line class="needle" x1="50" y1="50" x2="12" y2="50" transform="rotate({angle} 50 50)" />
    <circle cx="50" cy="50" r="3" class="hub" />
    <text x="62" y="46" class="sd-num value">{r.display}</text>
    <text x="62" y="62" class="unit">{r.unit}</text>
  </svg>
  <figcaption>VARIO</figcaption>
</figure>

<style>
  .vario {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    margin: 0;
  }

  .dial {
    fill: none;
    stroke: var(--sd-track);
    stroke-width: calc(6 * var(--sd-stroke, 1));
    stroke-dasharray: var(--sd-dash, none);
  }

  line {
    stroke: var(--sd-dim);
    stroke-width: calc(1.5 * var(--sd-stroke, 1));
  }

  line.level {
    stroke: var(--sd-accent);
  }

  .needle {
    stroke: var(--sd-accent);
    stroke-width: calc(2.5 * var(--sd-stroke, 1));
    stroke-linecap: var(--sd-ring-cap, round);
    transition: transform 0.15s linear;
  }

  .hub {
    fill: var(--sd-accent);
  }

  .value {
    font-size: calc(16px * var(--sd-font-scale, 1));
    fill: var(--sd-fg);
  }

  .unit {
    font-size: calc(9px * var(--sd-font-scale, 1));
    fill: var(--sd-dim);
  }

  figcaption {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-label);
  }
</style>
