<script lang="ts">
  import type { Fields } from '../protocol'
  import { type ActionPort, litState } from '../widgets/action'
  import ActionButton from '../widgets/ActionButton.svelte'
  import AirData from '../widgets/AirData.svelte'
  import Attitude from '../widgets/Attitude.svelte'
  import PilotStatus from '../widgets/PilotStatus.svelte'
  import PowerControls from '../widgets/PowerControls.svelte'
  import FlightControls from '../widgets/FlightControls.svelte'
  import Helmet from '../widgets/Helmet.svelte'
  import Defense from '../widgets/Defense.svelte'
  import BarGauge from '../widgets/BarGauge.svelte'
  import Biometrics from '../widgets/Biometrics.svelte'
  import Compass from '../widgets/Compass.svelte'
  import ContractCard from '../widgets/ContractCard.svelte'
  import Curve from '../widgets/Curve.svelte'
  import FieldSwitch from '../widgets/FieldSwitch.svelte'
  import GMeter from '../widgets/GMeter.svelte'
  import LampGrid from '../widgets/LampGrid.svelte'
  import { ANNUNCIATORS, POWER_SYSTEMS } from '../widgets/lamps'
  import LocationCard from '../widgets/LocationCard.svelte'
  import PowerColumns from '../widgets/PowerColumns.svelte'
  import Conditions from '../widgets/Conditions.svelte'
  import FuelGauges from '../widgets/FuelGauges.svelte'
  import JournalList from '../widgets/JournalList.svelte'
  import { journal } from '../journal.svelte'
  import QuantumCard from '../widgets/QuantumCard.svelte'
  import MissileWarning from '../widgets/MissileWarning.svelte'
  import Readout from '../widgets/Readout.svelte'
  import RingGauge from '../widgets/RingGauge.svelte'
  import ShieldFaces from '../widgets/ShieldFaces.svelte'
  import SessionLine from '../widgets/SessionLine.svelte'
  import ShipHeader from '../widgets/ShipHeader.svelte'
  import Multi from '../widgets/Multi.svelte'
  import Tape from '../widgets/Tape.svelte'
  import Vario from '../widgets/Vario.svelte'
  import VitalGroup from '../widgets/VitalGroup.svelte'
  import Weapons from '../widgets/Weapons.svelte'
  import { fieldIcon } from '../ui/icons'
  import { localized } from '../widgets/titles'
  import type { Widget } from './schema'

  /** One widget of a screen, by its type. */
  let { widget, fields, port }: { widget: Widget; fields: Fields; port: ActionPort } = $props()
  /** The default screens' French titles and labels, in the current language. */
  const w = $derived(localized(widget))
</script>

{#if w.type === 'vitals'}
  <VitalGroup {fields} items={w.items} direction={w.direction} />
{:else if w.type === 'biometrics'}
  <Biometrics {fields} />
{:else if w.type === 'ship'}
  <ShipHeader {fields} />
{:else if w.type === 'power'}
  <PowerColumns {fields} />
{:else if w.type === 'defense'}
  <Defense {fields} />
{:else if w.type === 'helmet'}
  <Helmet {fields} {port} />
{:else if w.type === 'flight'}
  <FlightControls {fields} {port} />
{:else if w.type === 'powercontrols'}
  <PowerControls {fields} {port} />
{:else if w.type === 'pilot'}
  <PilotStatus {fields} />
{:else if w.type === 'attitude'}
  <Attitude {fields} />
{:else if w.type === 'airdata'}
  <AirData {fields} />
{:else if w.type === 'fuel'}
  <FuelGauges {fields} />
{:else if w.type === 'journal'}
  <JournalList entries={journal.entries} />
{:else if w.type === 'conditions'}
  <Conditions {fields} />
{:else if w.type === 'readout' && w.more?.length}
  <Multi count={1 + w.more.length} direction={w.direction}>
    <Readout {fields} field={w.field} format={w.format} label={w.label} icon={w.symbol ?? (w.title ? fieldIcon(w.field) : null)} size={w.size} precision={w.precision} low={w.low} high={w.high} />
    {#each w.more as item, i (i)}
      <Readout {fields} field={item.field} format={item.format} label={item.label} icon={w.title ? fieldIcon(item.field) : null} size={w.size} precision={w.precision} low={item.low} high={item.high} />
    {/each}
  </Multi>
{:else if w.type === 'readout'}
  <Readout {fields} field={w.field} format={w.format} label={w.label ?? (w.title ? '' : undefined)} icon={w.symbol ?? (w.title ? fieldIcon(w.field) : null)} size={w.size} precision={w.precision} low={w.low} high={w.high} />
{:else if w.type === 'session'}
  <SessionLine {fields} entries={w.entries} />
{:else if w.type === 'bar' && w.more?.length}
  <Multi count={1 + w.more.length} direction={w.direction}>
    <BarGauge {fields} field={w.field} format={w.format} label={w.label} orientation={w.orientation} min={w.min} max={w.max} low={w.low} high={w.high} />
    {#each w.more as item, i (i)}
      <BarGauge {fields} field={item.field} format={item.format} label={item.label} orientation={w.orientation} min={item.min} max={item.max} low={item.low} high={item.high} />
    {/each}
  </Multi>
{:else if w.type === 'bar'}
  <BarGauge {fields} field={w.field} format={w.format} label={w.label} orientation={w.orientation} min={w.min} max={w.max} low={w.low} high={w.high} />
{:else if w.type === 'ring' && w.more?.length}
  <Multi count={1 + w.more.length} direction={w.direction}>
    <RingGauge {fields} field={w.field} format={w.format} label={w.label} size={w.size} min={w.min} max={w.max} low={w.low} high={w.high} />
    {#each w.more as item, i (i)}
      <RingGauge {fields} field={item.field} format={item.format} label={item.label} size={w.size} min={item.min} max={item.max} low={item.low} high={item.high} />
    {/each}
  </Multi>
{:else if w.type === 'ring'}
  <RingGauge {fields} field={w.field} format={w.format} label={w.label} size={w.size} min={w.min} max={w.max} low={w.low} high={w.high} />
{:else if w.type === 'tape'}
  <Tape {fields} field={w.field} label={w.label} step={w.step} majorEvery={w.majorEvery} span={w.span} side={w.side} />
{:else if w.type === 'compass'}
  <Compass {fields} field={w.field} />
{:else if w.type === 'vario'}
  <Vario {fields} field={w.field} range={w.range} />
{:else if w.type === 'gmeter'}
  <GMeter {fields} range={w.range} />
{:else if w.type === 'lamps'}
  <LampGrid {fields} ids={w.fields ?? (w.preset === 'power' ? POWER_SYSTEMS : ANNUNCIATORS)} columns={w.columns} />
{:else if w.type === 'shields'}
  <ShieldFaces {fields} />
{:else if w.type === 'weapons'}
  <Weapons {fields} />
{:else if w.type === 'location'}
  <LocationCard {fields} />
{:else if w.type === 'contract'}
  <ContractCard {fields} />
{:else if w.type === 'quantum'}
  <QuantumCard {fields} />
{:else if w.type === 'missile'}
  <MissileWarning {fields} />
{:else if w.type === 'curve'}
  <Curve {fields} field={w.field} label={w.label} window={w.window} min={w.min} max={w.max} color={w.color ? `--sd-${w.color}` : undefined} more={w.more} />
{:else if w.type === 'switches'}
  <div class="buttons" style:--columns={w.columns ?? 3}>
    {#each w.fields as field (field)}
      <FieldSwitch {fields} {port} {field} label={w.labels?.[field]} />
    {/each}
  </div>
{:else if w.type === 'actions'}
  <div class="buttons" style:--columns={w.columns ?? 3}>
    {#each w.buttons as button (button.action)}
      <ActionButton
        {port}
        action={button.action}
        label={button.label}
        tone={button.tone}
        active={button.lit ? litState(fields, button.lit) : null}
      />
    {/each}
  </div>
{/if}

<style>
  .buttons {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    grid-auto-rows: var(--sd-button-height, 44px);
    align-content: center;
    gap: 8px;
  }
</style>
