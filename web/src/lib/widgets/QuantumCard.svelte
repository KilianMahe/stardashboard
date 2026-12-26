<script lang="ts">
  import { stateName } from '../catalog'
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import BarGauge from './BarGauge.svelte'
  import { reading } from './reading'
  import { formatDistance, formatDuration, type UnitMemory } from './units'

  /** Quantum travel: state, calibration and spool, distance and time to arrival. (Quantum fuel has
   * its own gauge; the destination is not shown: the game does not send it.) */
  let { fields }: { fields: Fields } = $props()

  const STATES = new Set(['OFF', 'IDLE', 'ALIGNING', 'TRAVELING', 'COOLDOWN'])
  const state = $derived(stateName(fields['qt_state']?.value) ?? '')
  const distance = $derived(reading(fields, 'qt_dist').value)
  const eta = $derived(reading(fields, 'qt_eta').value)
  const memory: UnitMemory = {}
</script>

<div class="quantum" data-state={state}>
  <div class="head">
    <span class="state">{STATES.has(state) ? t(`widgets.quantum.state.${state}` as Key) : '—'}</span>
  </div>
  <div class="numbers">
    <div><span class="label">{t('widgets.quantum.distance')}</span><span class="sd-num">{formatDistance(distance, memory)}</span></div>
    <div><span class="label">{t('widgets.quantum.arrival')}</span><span class="sd-num">{formatDuration(eta)}</span></div>
  </div>
  <div class="bars">
    <BarGauge {fields} field="qt_calib" label={t('widgets.quantum.calibration')} />
    <BarGauge {fields} field="qt_spool" label="Spool" />
  </div>
</div>

<style>
  .quantum {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
  }

  .bars {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .head {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .state {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  [data-state='TRAVELING'] .state,
  [data-state='ALIGNING'] .state {
    color: var(--sd-accent);
  }

  .numbers {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .numbers div {
    display: flex;
    flex-direction: column;
  }

  .label {
    font-size: calc(12px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  /* The style's mark before the label (none in some styles). */
  .label::before {
    content: var(--sd-bullet, none);
    color: var(--sd-accent);
  }

  .numbers .sd-num {
    font-size: calc(18px * var(--sd-font-scale, 1));
  }
</style>
