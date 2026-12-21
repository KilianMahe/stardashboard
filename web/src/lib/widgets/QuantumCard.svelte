<script lang="ts">
  import { stateName } from '../catalog'
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import BarGauge from './BarGauge.svelte'
  import { reading } from './reading'
  import { formatDistance, formatDuration } from './units'

  /** Quantum travel: state, destination, calibration and spool, distance and time to arrival.
   * (Quantum fuel has its own gauge.) */
  let { fields }: { fields: Fields } = $props()

  const STATES = new Set(['OFF', 'IDLE', 'ALIGNING', 'TRAVELING', 'COOLDOWN'])
  const state = $derived(stateName(fields['qt_state']?.value) ?? '')
  const destination = $derived(fields['qt_dest']?.text)
  const distance = $derived(reading(fields, 'qt_dist').value)
  const eta = $derived(reading(fields, 'qt_eta').value)
</script>

<div class="quantum" data-state={state}>
  <div class="head">
    <span class="state">{STATES.has(state) ? t(`widgets.quantum.state.${state}` as Key) : '—'}</span>
    <span class="dest">{destination || t('widgets.quantum.noDestination')}</span>
  </div>
  <div class="numbers">
    <div><span class="label">{t('widgets.quantum.distance')}</span><span class="sd-num">{formatDistance(distance)}</span></div>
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
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: var(--sd-dim);
  }

  [data-state='TRAVELING'] .state,
  [data-state='ALIGNING'] .state {
    color: var(--sd-accent);
  }

  .dest {
    overflow: hidden;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 700;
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
    font-size: 12px;
    letter-spacing: 0.1em;
    color: var(--sd-dim);
  }

  .numbers .sd-num {
    font-size: 18px;
  }
</style>
