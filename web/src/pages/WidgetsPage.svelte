<script lang="ts">
  import type { BridgeClient } from '../lib/bridge.svelte'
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

  /** Every widget on live data: for development and review (`#/dev/widgets`). */
  let { bridge }: { bridge: BridgeClient } = $props()

  const f = $derived(bridge.fields)
</script>

<div class="gallery">
  <Panel title="Vitaux" icon="heart-pulse">
    <div class="tiles">
      <VitalGroup fields={f} items={[{ field: 'health', label: 'Santé' }, { field: 'oxygen', label: 'Oxygène' }, { field: 'body_temp', label: 'Température', min: 30, max: 42 }]} />
    </div>
  </Panel>
  <Panel title="Biométrie" icon="user">
    <div class="tiles"><Biometrics fields={f} /></div>
  </Panel>
  <Panel title="Vaisseau" icon="rocket">
    <div class="tiles"><ShipHeader fields={f} /></div>
  </Panel>
  <Panel title="Puissance" icon="zap">
    <div class="tiles"><PowerColumns fields={f} /></div>
  </Panel>
  <Panel title="Carburant" icon="fuel">
    <div class="tiles"><FuelGauges fields={f} /></div>
  </Panel>
  <Panel title="Conditions et effets" icon="sparkles">
    <Conditions fields={f} />
  </Panel>
  <Panel title="Journal" icon="list">
    <div class="tiles"><JournalList entries={journal.entries} /></div>
  </Panel>
  <Panel title="Valeurs" icon="gauge">
    <div class="row">
      <Readout fields={f} field="uec" label="" icon="wallet" />
      <Readout fields={f} field="speed" label="Vitesse" />
      <Readout fields={f} field="alt" label="Altitude" size="lg" />
      <Readout fields={f} field="heart_rate" label="Pouls" size="sm" />
      <Readout fields={f} field="uec" label="Solde" />
    </div>
  </Panel>
  <Panel title="Jauges">
    <div class="row">
      <RingGauge fields={f} field="health" label="Santé" />
      <RingGauge fields={f} field="oxygen" label="O₂" />
      <RingGauge fields={f} field="body_temp" label="Temp" min={30} max={42} />
    </div>
    <div class="stack">
      <BarGauge fields={f} field="h2_fuel" label="Hydrogène" />
      <BarGauge fields={f} field="qt_fuel" label="Quantique" />
      <BarGauge fields={f} field="hull" label="Coque" />
    </div>
  </Panel>
  <Panel title="Vol">
    <div class="row">
      <Tape fields={f} field="speed" label="VIT" step={10} majorEvery={5} span={120} />
      <div class="stack center">
        <Compass fields={f} width={260} />
        <Vario fields={f} />
        <GMeter fields={f} />
      </div>
      <Tape fields={f} field="alt" label="ALT" step={50} majorEvery={4} span={600} side="right" />
    </div>
  </Panel>
  <Panel title="Alarmes">
    <LampGrid fields={f} />
  </Panel>
  <Panel title="Alimentation">
    <LampGrid fields={f} ids={POWER_SYSTEMS} columns={3} />
  </Panel>
  <Panel title="Boucliers">
    <ShieldFaces fields={f} />
  </Panel>
  <Panel title="Armes">
    <Weapons fields={f} />
  </Panel>
  <Panel title="Localisation">
    <LocationCard fields={f} />
  </Panel>
  <Panel title="Contrat suivi">
    <ContractCard fields={f} />
  </Panel>
  <Panel title="Quantique">
    <QuantumCard fields={f} />
  </Panel>
  <Panel title="Courbes">
    <Curve fields={f} field="heart_rate" label="Pouls" window={60} />
    <Curve fields={f} field="speed" label="Vitesse" window={30} color="--sd-ok" />
  </Panel>
  <Panel title="Commandes (un clic = une action)">
    <div class="buttons">
      <FieldSwitch fields={f} port={bridge} field="gear" label="Train" />
      <FieldSwitch fields={f} port={bridge} field="lights" label="Feux" />
      <FieldSwitch fields={f} port={bridge} field="ifcs_coupled" label="Découplé" />
      <FieldSwitch fields={f} port={bridge} field="vtol" label="VTOL" />
      <FieldSwitch fields={f} port={bridge} field="pwr_all" label="Énergie" />
      <FieldSwitch fields={f} port={bridge} field="doors_lock" label="Verrous" />
    </div>
  </Panel>
</div>

<style>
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
