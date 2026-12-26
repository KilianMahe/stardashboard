<script lang="ts">
  import { isOn } from '../catalog'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'

  /** Where the player is: system › body, local place, armistice zone, jurisdiction, CrimeStat. */
  let { fields }: { fields: Fields } = $props()

  const path = $derived(fields['sd.location_path']?.text ?? fields['location_system']?.text ?? '')
  const parents = $derived(path.split(' › ').slice(0, -1).join(' › ').toUpperCase())
  const place = $derived(fields['location']?.text ?? '—')
  const armistice = $derived(isOn(fields['armistice_zone']?.value))
  const jurisdiction = $derived(fields['jurisdiction']?.text)
  const crime = $derived(reading(fields, 'crime_stat', { high: { warning: 1, danger: 3, critical: 5 } }))
  const level = $derived(Math.max(0, Math.min(5, Math.round(crime.value ?? 0))))
</script>

<div class="location">
  {#if parents}<div class="parents">{parents}</div>{/if}
  <div class="place">{place}</div>
  <div class="tags">
    {#if armistice}<span class="tag ok">{t('widgets.location.armistice')}</span>{/if}
    {#if jurisdiction}<span class="tag">{t('widgets.location.jurisdiction', { name: jurisdiction.toUpperCase() })}</span>{/if}
  </div>
  <div class="crime" data-severity={crime.severity}>
    <span class="label">CRIMESTAT</span>
    <span class="pips" aria-hidden="true">
      {#each [1, 2, 3, 4, 5] as pip (pip)}<span class="pip" data-on={pip <= level}></span>{/each}
    </span>
    <span class="sd-num value">{crime.display}</span>
  </div>
</div>

<style>
  .location {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .parents {
    font-size: calc(12px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  .place {
    font-size: calc(20px * var(--sd-font-scale, 1));
    font-weight: 700;
    letter-spacing: calc(0.04em * var(--sd-tracking, 1));
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .tag {
    padding: 3px 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: min(3px, var(--sd-chip-radius, 3px));
    clip-path: var(--sd-chip-clip, none);
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
    color: var(--sd-label);
  }

  .tag.ok {
    border-color: var(--sd-ok);
    color: var(--sd-ok);
  }

  .crime {
    --tone: var(--sd-ok);

    display: flex;
    align-items: center;
    gap: 10px;
  }

  .crime[data-severity='warning'] {
    --tone: var(--sd-warn);
  }

  .crime[data-severity='danger'],
  .crime[data-severity='critical'] {
    --tone: var(--sd-danger);
  }

  .label {
    flex: 1;
    font-size: calc(13px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  .pips {
    display: flex;
    gap: 3px;
  }

  .pip {
    rotate: var(--sd-lamp-turn, 0deg);
    width: 14px;
    height: 8px;
    border-radius: 1px;
    background: var(--sd-track);
  }

  .pip[data-on='true'] {
    background: var(--tone);
  }

  .value {
    font-size: calc(18px * var(--sd-font-scale, 1));
    color: var(--tone);
  }
</style>
