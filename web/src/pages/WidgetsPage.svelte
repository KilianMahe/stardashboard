<script lang="ts">
  import type { BridgeClient } from '../lib/bridge.svelte'
  import { t } from '../lib/i18n/index.svelte'
  import Panel from '../lib/ui/Panel.svelte'
  import BarGauge from '../lib/widgets/BarGauge.svelte'
  import Conditions from '../lib/widgets/Conditions.svelte'
  import FuelGauges from '../lib/widgets/FuelGauges.svelte'
  import JournalList from '../lib/widgets/JournalList.svelte'
  import { journal } from '../lib/journal.svelte'
  import Biometrics from '../lib/widgets/Biometrics.svelte'
  import Compass from '../lib/widgets/Compass.svelte'
  import ContractCard from '../lib/widgets/ContractCard.svelte'
  import Curve from '../lib/widgets/Curve.svelte'
  import FieldSwitch from '../lib/widgets/FieldSwitch.svelte'
  import GMeter from '../lib/widgets/GMeter.svelte'
  import LampGrid from '../lib/widgets/LampGrid.svelte'
  import { POWER_SYSTEMS } from '../lib/widgets/lamps'
  import LocationCard from '../lib/widgets/LocationCard.svelte'
  import PowerColumns from '../lib/widgets/PowerColumns.svelte'
  import QuantumCard from '../lib/widgets/QuantumCard.svelte'
  import Readout from '../lib/widgets/Readout.svelte'
  import RingGauge from '../lib/widgets/RingGauge.svelte'
  import ShieldFaces from '../lib/widgets/ShieldFaces.svelte'
  import ShipHeader from '../lib/widgets/ShipHeader.svelte'
  import Tape from '../lib/widgets/Tape.svelte'
  import Vario from '../lib/widgets/Vario.svelte'
  import VitalGroup from '../lib/widgets/VitalGroup.svelte'
  import Weapons from '../lib/widgets/Weapons.svelte'
  import ScreenView from '../lib/screens/ScreenView.svelte'
  import { PRESETS } from '../lib/editor/model'
  import { SCHEMA_VERSION, type Screen, type Widget } from '../lib/screens/schema'

  /** Every widget on live data: for development and review (`#/dev/widgets`). */
  let { bridge }: { bridge: BridgeClient } = $props()

  const f = $derived(bridge.fields)

  /** Every kind of widget the editor adds, at its size, on a 12 columns grid: the review of the
   * styles walks through it (e2e). New kinds show here by themselves. */
  const ROW = 120
  const every: Screen = $derived.by(() => {
    const widgets: Widget[] = []
    let x = 0
    let y = 0
    let tallest = 0
    for (const preset of PRESETS) {
      if (x + preset.w > 12) {
        x = 0
        y += tallest
        tallest = 0
      }
      widgets.push({ type: preset.type, x, y, w: preset.w, h: preset.h, ...(preset.title ? { title: t(preset.title) } : {}), ...preset.settings } as Widget)
      x += preset.w
      tallest = Math.max(tallest, preset.h)
    }
    return { schemaVersion: SCHEMA_VERSION, id: 'every', name: 'every', grid: { columns: 12, rows: y + tallest }, widgets }
  })
</script>

<section class="every" data-testid="every-widgets" style:height="{every.grid.rows * ROW}px">
  <ScreenView screen={every} fields={f} port={bridge} />
</section>

<div class="gallery">
  <Panel title={t('pages.widgets.vitals')} icon="heart-pulse">
    <div class="tiles">
      <VitalGroup fields={f} items={[{ field: 'health', label: t('pages.widgets.health') }, { field: 'oxygen', label: t('pages.widgets.oxygen') }, { field: 'body_temp', label: t('pages.widgets.temperature'), min: 30, max: 42 }]} />
    </div>
  </Panel>
  <Panel title={t('pages.widgets.biometrics')} icon="user">
    <div class="tiles"><Biometrics fields={f} /></div>
  </Panel>
  <Panel title={t('pages.widgets.ship')} icon="rocket">
    <div class="tiles"><ShipHeader fields={f} /></div>
  </Panel>
  <Panel title={t('pages.widgets.power')} icon="zap">
    <div class="tiles"><PowerColumns fields={f} /></div>
  </Panel>
  <Panel title={t('pages.widgets.fuel')} icon="fuel">
    <div class="tiles"><FuelGauges fields={f} /></div>
  </Panel>
  <Panel title={t('pages.widgets.conditions')} icon="sparkles">
    <Conditions fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.journal')} icon="list">
    <div class="tiles"><JournalList entries={journal.entries} /></div>
  </Panel>
  <Panel title={t('pages.widgets.values')} icon="gauge">
    <div class="row">
      <Readout fields={f} field="uec" label="" icon="wallet" />
      <Readout fields={f} field="speed" label={t('pages.widgets.speed')} />
      <Readout fields={f} field="alt" label={t('pages.widgets.altitude')} size="lg" />
      <Readout fields={f} field="heart_rate" label={t('pages.widgets.pulse')} size="sm" />
      <Readout fields={f} field="uec" label={t('pages.widgets.balance')} />
    </div>
  </Panel>
  <Panel title={t('pages.widgets.gauges')}>
    <div class="row">
      <RingGauge fields={f} field="health" label={t('pages.widgets.health')} />
      <RingGauge fields={f} field="oxygen" label="O₂" />
      <RingGauge fields={f} field="body_temp" label={t('pages.widgets.temp')} min={30} max={42} />
    </div>
    <div class="stack">
      <BarGauge fields={f} field="h2_fuel" label={t('pages.widgets.hydrogen')} />
      <BarGauge fields={f} field="qt_fuel" label={t('pages.widgets.quantum')} />
      <BarGauge fields={f} field="hull" label={t('pages.widgets.hull')} />
    </div>
  </Panel>
  <Panel title={t('pages.widgets.flight')}>
    <div class="row">
      <Tape fields={f} field="speed" label={t('pages.widgets.spd')} step={10} majorEvery={5} span={120} />
      <div class="stack center">
        <Compass fields={f} width={260} />
        <Vario fields={f} />
        <GMeter fields={f} />
      </div>
      <Tape fields={f} field="alt" label={t('pages.widgets.alt')} step={50} majorEvery={4} span={600} side="right" />
    </div>
  </Panel>
  <Panel title={t('pages.widgets.alarms')}>
    <LampGrid fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.supply')}>
    <LampGrid fields={f} ids={POWER_SYSTEMS} columns={3} />
  </Panel>
  <Panel title={t('pages.widgets.shields')}>
    <ShieldFaces fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.weapons')}>
    <Weapons fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.location')}>
    <LocationCard fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.contract')}>
    <ContractCard fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.quantum')}>
    <QuantumCard fields={f} />
  </Panel>
  <Panel title={t('pages.widgets.curves')}>
    <Curve fields={f} field="heart_rate" label={t('pages.widgets.pulse')} window={60} />
    <Curve fields={f} field="speed" label={t('pages.widgets.speed')} window={30} color="--sd-ok" />
  </Panel>
  <Panel title={t('pages.widgets.controls')}>
    <div class="buttons">
      <FieldSwitch fields={f} port={bridge} field="gear" label={t('pages.widgets.gear')} />
      <FieldSwitch fields={f} port={bridge} field="lights" label={t('pages.widgets.lights')} />
      <FieldSwitch fields={f} port={bridge} field="ifcs_coupled" label={t('pages.widgets.decoupled')} />
      <FieldSwitch fields={f} port={bridge} field="vtol" label="VTOL" />
      <FieldSwitch fields={f} port={bridge} field="pwr_all" label={t('pages.widgets.energy')} />
      <FieldSwitch fields={f} port={bridge} field="doors_lock" label={t('pages.widgets.locks')} />
    </div>
  </Panel>
</div>

<style>
  .every {
    flex: none;
  }

  .tiles {
    display: flex;
    height: 200px;
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    align-items: start;
    gap: var(--sd-gap);
    padding: 12px 14px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-around;
    gap: 14px;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 10px;
  }

  .center {
    align-items: center;
    margin-top: 0;
  }

  .buttons {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
</style>
