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
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    font-size: calc(13px * var(--sd-font-scale, 1));
  }

  .list .led {
    width: 8px;
    height: 8px;
    border-radius: var(--sd-lamp-radius, 50%);
    rotate: var(--sd-lamp-turn, 0deg);
    background: var(--sd-track);
  }

  [data-state='ready'] .led {
    background: var(--sd-ok);
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--sd-ok);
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
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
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
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  .count {
    font-size: calc(24px * var(--sd-font-scale, 1));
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
    font-size: calc(15px * var(--sd-font-scale, 1));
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
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
  }

  .charge .sd-num {
    font-size: calc(22px * var(--sd-font-scale, 1));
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
