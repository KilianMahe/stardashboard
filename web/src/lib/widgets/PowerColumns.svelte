<script lang="ts">
  import { isOn } from '../catalog'
  import { type Key, t, tn } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { IconName } from '../ui/icons'

  /**
   * Power by system group: one column of segments per group, lit when the group is powered. The
   * game reports each group on or off, not how the power is shared, so a column is full or empty.
   */
  let { fields }: { fields: Fields } = $props()

  const GROUPS: { id: string; label: Key; icon: IconName }[] = [
    { id: 'pwr_weapons', label: 'widgets.power.group.weapons', icon: 'swords' },
    { id: 'pwr_engines', label: 'widgets.power.group.engines', icon: 'rocket' },
    { id: 'pwr_shields', label: 'widgets.power.group.shields', icon: 'shield' },
    { id: 'pwr_coolers', label: 'widgets.power.group.coolers', icon: 'snowflake' },
    { id: 'pwr_sensors', label: 'widgets.power.group.sensors', icon: 'radar' },
    { id: 'pwr_life_support', label: 'widgets.power.group.lifeSupport', icon: 'wind' },
    { id: 'pwr_gravity_gen', label: 'widgets.power.group.gravity', icon: 'arrow-down-to-line' },
  ]
  const SEGMENTS = 6

  const groups = $derived(GROUPS.map((g) => ({ ...g, label: t(g.label), present: fields[g.id] !== undefined, on: isOn(fields[g.id]?.value) })))
  const known = $derived(groups.filter((g) => g.present))
  const powered = $derived(known.filter((g) => g.on).length)
  const plants = $derived(fields.pwr_plants === undefined ? null : isOn(fields.pwr_plants.value))
  const status = $derived(
    known.length === 0
      ? t('widgets.power.noData')
      : plants === false
        ? t('widgets.power.plantsOff')
        : powered === known.length
          ? t('widgets.power.nominal')
          : tn('widgets.power.groupsOff', known.length - powered),
  )
</script>

<div class="power">
  <header>
    <span class="count sd-num">{powered}<small>/{known.length}</small></span>
    <span class="status" data-ok={known.length > 0 && powered === known.length && plants !== false}>{status}</span>
  </header>
  <div class="columns" style:--count={GROUPS.length}>
    {#each groups as group (group.id)}
      <div class="column" data-on={group.on} data-present={group.present} title={t('widgets.colon', { label: group.label, value: t(group.present ? (group.on ? 'widgets.power.state.on' : 'widgets.power.state.off') : 'widgets.power.state.unknown') })}>
        <div class="segments">
          {#each { length: SEGMENTS }, i (i)}<span></span>{/each}
        </div>
        <span class="icon"><Icon name={group.icon} size={16} /></span>
        <span class="label">{group.label}</span>
      </div>
    {/each}
  </div>
</div>

<style>
  .power {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }

  .count {
    font-size: calc(24px * var(--sd-font-scale, 1));
  }

  small {
    font-size: 0.6em;
    color: var(--sd-dim);
  }

  .status {
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-warn);
    text-transform: uppercase;
  }

  .status[data-ok='true'] {
    color: var(--sd-ok);
  }

  .columns {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 6px;
    min-height: 0;
  }

  .column {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-height: 0;
    color: var(--sd-muted);
  }

  .segments {
    flex: 1;
    display: flex;
    flex-direction: column-reverse;
    gap: 3px;
    width: 100%;
    min-height: 24px;
  }

  .segments span {
    flex: 1;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    clip-path: var(--sd-chip-clip, none);
    background: var(--sd-track);
  }

  [data-on='true'] {
    color: var(--sd-accent);
  }

  [data-on='true'] .segments span {
    background: var(--sd-accent);
    box-shadow: 0 0 calc(4px * var(--sd-glow, 1)) color-mix(in srgb, var(--sd-accent) 50%, transparent);
  }

  [data-present='true'][data-on='false'] .segments span:first-child {
    background: var(--sd-warn);
  }

  .icon {
    display: flex;
  }

  .label {
    max-width: 100%;
    overflow: hidden;
    /* Seven columns side by side: the wider fonts of some styles take a little less here. */
    font-size: calc(10px * var(--sd-font-scale, 1) * var(--sd-font-scale, 1));
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>
