<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import { reading } from './reading'
  import ShieldFaces from './ShieldFaces.svelte'
  import { toneColor } from './tone'

  /** Shields by face and hull in one block: what protects the ship, side by side. */
  let { fields }: { fields: Fields } = $props()

  const hull = $derived(reading(fields, 'hull', { low: { warning: 60, danger: 30, critical: 15 } }))
  const tone = $derived(hull.present ? toneColor(hull.severity, 'var(--sd-accent)') : 'var(--sd-muted)')
</script>

<div class="defense">
  <ShieldFaces {fields} />
  <div class="hull" style:--tone={tone} role="meter" aria-label={t('widgets.defense.hull')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hull.value ?? undefined}>
    <span class="label"><Icon name="wrench" size={13} /> {t('widgets.defense.hull')}</span>
    <span class="value sd-num" data-field="hull">{hull.display}<small>{hull.present ? ' %' : ''}</small></span>
    <div class="track"><div class="fill" style:height="{(hull.ratio ?? 0) * 100}%"></div></div>
  </div>
</div>

<style>
  .defense {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    min-height: 0;
  }

  .defense > :global(*) {
    min-height: 0;
  }

  .hull {
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    justify-items: center;
    gap: 4px;
    min-width: 64px;
  }

  .label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
  }

  .value {
    font-size: calc(20px * var(--sd-font-scale, 1));
    color: var(--tone);
  }

  small {
    font-size: 0.55em;
    color: var(--sd-dim);
  }

  .track {
    position: relative;
    width: 14px;
    min-height: 20px;
    border-radius: min(3px, var(--sd-gauge-radius, 3px));
    background: var(--sd-track);
  }

  .fill {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    border-radius: min(3px, var(--sd-gauge-radius, 3px));
    background: var(--tone);
    mask-image: var(--sd-gauge-mask-x, none);
  }
</style>
