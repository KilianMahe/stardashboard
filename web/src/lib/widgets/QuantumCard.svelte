<script lang="ts">
  import { stateName } from '../catalog'
  import type { Fields } from '../protocol'
  import BarGauge from './BarGauge.svelte'
  import { reading } from './reading'
  import { formatDistance, formatDuration } from './units'

  /** Quantum travel: state, destination, calibration and spool, distance and time to arrival.
   * (Quantum fuel has its own gauge.) */
  let { fields }: { fields: Fields } = $props()

  const LABELS: Record<string, string> = {
    OFF: 'ÉTEINT',
    IDLE: 'PRÊT',
    ALIGNING: 'ALIGNEMENT',
    TRAVELING: 'EN VOYAGE',
    COOLDOWN: 'REFROIDISSEMENT',
  }
  const state = $derived(stateName(fields['qt_state']?.value) ?? '')
  const destination = $derived(fields['qt_dest']?.text)
  const distance = $derived(reading(fields, 'qt_dist').value)
  const eta = $derived(reading(fields, 'qt_eta').value)
</script>

<div class="quantum" data-state={state}>
  <div class="head">
    <span class="state">{LABELS[state] ?? '—'}</span>
    <span class="dest">{destination || 'Aucune destination'}</span>
  </div>
  <div class="numbers">
    <div><span class="label">DISTANCE</span><span class="sd-num">{formatDistance(distance)}</span></div>
    <div><span class="label">ARRIVÉE</span><span class="sd-num">{formatDuration(eta)}</span></div>
  </div>
  <div class="bars">
    <BarGauge {fields} field="qt_calib" label="Calibration" />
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
