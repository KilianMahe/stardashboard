<script lang="ts">
  import { text } from '../catalog'
  import { t } from '../i18n/index.svelte'
  import type { Fields, WeaponEntry } from '../protocol'
  import { reading } from './reading'

  /** Weapons ready / total, active preset and countermeasure charges. Read-only: the launch
   * buttons are action widgets. */
  let { fields }: { fields: Fields } = $props()

  const ready = $derived(reading(fields, 'wpn_ready_count'))
  const total = $derived(reading(fields, 'wpn_total_count'))
  const decoys = $derived(reading(fields, 'wpn_decoys', { low: { warning: 3, danger: 1, critical: 0 } }))
  const noise = $derived(reading(fields, 'wpn_noise', { low: { warning: 1, danger: 0 } }))
  const preset = $derived(fields['wpn_preset_name'] ? text(fields['wpn_preset_name']) : '—')
  const list = $derived(Array.isArray(fields['sd.weapons']?.value) ? (fields['sd.weapons'].value as WeaponEntry[]) : [])
  const stateOf = (w: WeaponEntry) => (w.ready ? 'ready' : w.powered ? 'powered' : 'off')
  const STATE_TEXT = { ready: 'widgets.weapons.state.ready', powered: 'widgets.weapons.state.powered', off: 'widgets.weapons.state.off' } as const
  const allReady = $derived(ready.value !== null && total.value !== null && total.value > 0 && ready.value >= total.value)
</script>

<div class="weapons">
  <div class="row">
    <span class="label">{t('widgets.weapons.ready')}</span>
    <span class="count sd-num" data-ready={allReady}>{ready.display}<small>/{total.display}</small></span>
  </div>
  <div class="row">
    <span class="label">{t('widgets.weapons.preset')}</span>
    <span class="preset">{preset}</span>
  </div>
  {#if list.length > 0}
    <ul class="list">
      {#each list as weapon, i (i)}
        <li data-state={stateOf(weapon)} data-preset={weapon.preset}>
          <span class="led" aria-hidden="true"></span>
          <span class="name" title={weapon.name}>{weapon.name}</span>
          <span class="state">{t(STATE_TEXT[stateOf(weapon)])}{weapon.preset ? '' : ` · ${t('widgets.weapons.outOfGroup')}`}</span>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="cm">
    <div class="charge" data-severity={decoys.severity}>
      <span class="label">{t('widgets.weapons.decoys')}</span>
      <span class="sd-num">{decoys.display}</span>
    </div>
    <div class="charge" data-severity={noise.severity}>
      <span class="label">{t('widgets.weapons.noise')}</span>
      <span class="sd-num">{noise.display}</span>
    </div>
  </div>
</div>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }

  .list li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    padding: 3px 6px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
    font-size: 13px;
  }

  .list .led {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--sd-track);
  }

  [data-state='ready'] .led {
    background: var(--sd-ok);
    box-shadow: 0 0 6px var(--sd-ok);
  }

  [data-state='powered'] .led {
    background: var(--sd-accent);
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .state {
    font-size: 11px;
    letter-spacing: 0.06em;
    color: var(--sd-dim);
  }

  [data-preset='false'] {
    opacity: 0.6;
  }

  .weapons {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .label {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: var(--sd-dim);
  }

  .count {
    font-size: 24px;
    color: var(--sd-warn);
  }

  .count[data-ready='true'] {
    color: var(--sd-ok);
  }

  small {
    font-size: 0.6em;
    color: var(--sd-dim);
  }

  .preset {
    font-size: 15px;
    font-weight: 600;
  }

  .cm {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  .charge {
    --tone: var(--sd-fg);

    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 6px;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
    background: var(--sd-control);
  }

  .charge .sd-num {
    font-size: 22px;
    color: var(--tone);
  }

  [data-severity='warning'] {
    --tone: var(--sd-warn);
  }

  [data-severity='danger'],
  [data-severity='critical'] {
    --tone: var(--sd-danger);
  }
</style>
