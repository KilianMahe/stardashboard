<script lang="ts">
  import type { Fields } from '../lib/protocol'
  import ShipHeader from '../lib/widgets/ShipHeader.svelte'

  /**
   * The ship header with long names at several widths, without the game: for development and the
   * layout test (`#/dev/ship`).
   */
  const enumOf = (name: string, ordinal: number) => ({ value: { ordinal, name }, text: name })
  const str = (s: string) => ({ value: s, text: s })
  const ship = (maker: string, name: string): Fields => ({
    veh_manufacturer: str(maker),
    veh_name: str(name),
    veh_class: str('GAMA_RAILEN'),
    veh_type: str('Spaceship'),
    is_landed: { value: false, text: '' },
    gear: enumOf('DEPLOYED', 1),
    vtol: enumOf('RETRACTING', 4),
    master_mode: enumOf('NAVIGATION', 1),
    master_spooled: { value: true, text: '' },
    qt_spool: { value: 0.64, text: '64' },
  })

  const SAMPLES = [
    { id: 'long', fields: ship('Gatac Manufacture', 'Gama Railen - Spaceship') },
    {
      id: 'longer',
      fields: ship('Roberts Space Industries Heavy Manufacturing Division', 'Constellation Phoenix Emerald Edition Executive Hangar Variant - Spaceship'),
    },
  ]
  const WIDTHS = [1400, 900, 600, 420, 280]
</script>

<div class="samples">
  {#each SAMPLES as sample (sample.id)}
    {#each WIDTHS as width (width)}
      <section class="sample" data-sample="{sample.id}-{width}" style:width="{width}px">
        <ShipHeader fields={sample.fields} />
      </section>
    {/each}
  {/each}
</div>

<style>
  .samples {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 16px;
  }

  .sample {
    max-width: 100%;
    height: 96px;
    padding: 8px 12px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-panel);
  }

  /* Where the master mode goes under the names, the header needs two rows. */
  .sample[data-sample$='-420'],
  .sample[data-sample$='-280'] {
    height: 150px;
  }
</style>
