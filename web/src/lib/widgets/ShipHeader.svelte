<script lang="ts" module>
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

  /** The ship name without a trailing type that repeats the vehicle type ("Railen - Spaceship"). */
  export function shipName(name: string, type: string): string {
    const match = /^(.*\S)\s*[-–—]\s*([^-–—]+)$/.exec(name.trim())
    if (match && type && squash(match[2]!) === squash(type)) return match[1]!
    return name.trim()
  }
</script>

<script lang="ts">
  import { isOn, stateName, text } from '../catalog'
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import { masterMode } from './mode'

  /** The ship: manufacturer and name, class, then landing, gear, VTOL and master mode at a glance. */
  let { fields }: { fields: Fields } = $props()

  const value = (id: string) => (fields[id] ? text(fields[id]) : '')
  const name = $derived(shipName(value('veh_name'), value('veh_type')))
  const maker = $derived(value('veh_manufacturer'))
  const kind = $derived([value('veh_class'), value('veh_type')].filter(Boolean).join(' · '))

  const MOVING = new Set(['DEPLOYED', 'RETRACTED', 'DEPLOYING', 'RETRACTING'])
  /** The state of a moving part (gear, VTOL…), lower case, in the current language. */
  const moving = (id: string) => {
    const state = stateName(fields[id]?.value)
    return state && MOVING.has(state) ? t(`widgets.ship.moving.${state}` as Key) : null
  }
  const mode = $derived(masterMode(fields))

  const chips = $derived(
    [
      fields.is_landed && { label: t(isOn(fields.is_landed.value) ? 'widgets.ship.landed' : 'widgets.ship.flying'), on: !isOn(fields.is_landed.value) },
      moving('gear') && { label: t('widgets.ship.gear', { state: moving('gear')! }), on: stateName(fields.gear?.value) === 'DEPLOYED' },
      moving('vtol') && { label: t('widgets.ship.vtol', { state: moving('vtol')! }), on: stateName(fields.vtol?.value) === 'DEPLOYED' },
      moving('transformation') && { label: t('widgets.ship.transformation', { state: moving('transformation')! }), on: false },
    ].filter((chip): chip is { label: string; on: boolean } => Boolean(chip)),
  )
</script>

<div class="host">
  <div class="ship">
    <span class="icon"><Icon name="rocket" size="100%" stroke={1.5} /></span>
    <div class="names">
      {#if maker}<span class="maker" title={maker}>{maker}</span>{/if}
      <span class="name" title={name}>{name || t('widgets.ship.none')}</span>
      {#if kind || chips.length}
        <div class="line">
          {#if kind}<span class="kind" title={kind}>{kind}</span>{/if}
          {#if chips.length}
            <ul class="chips">
              {#each chips as chip (chip.label)}
                <li data-on={chip.on}>{chip.label}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    </div>
    {#if mode}
      <div class="mode" data-kind={mode.kind} data-ready={mode.ready} role="status" aria-label={t('widgets.ship.masterMode')}>
        <span class="mode-name">{mode.name}</span>
        <span class="mode-detail">{mode.detail}</span>
      </div>
    {/if}
  </div>
</div>

<style>
  /*
   * Icon, names and master mode side by side; the names column never gets narrower than it can be
   * read: in a narrow cell the master mode goes under it. Each name stays on one line (smaller
   * font, then an ellipsis with the full name as a tooltip); the state chips keep their pill shape
   * and wrap between themselves.
   */
  .host {
    container-type: inline-size;
    flex: 1;
    min-width: 0;
    height: 100%;
  }

  .ship {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'icon names mode';
    align-items: center;
    column-gap: 14px;
    row-gap: 6px;
    min-width: 0;
    height: 100%;
  }

  @container (max-width: 520px) {
    .ship {
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas:
        'icon names'
        'mode mode';
      align-content: center;
    }

    .ship .mode {
      flex-direction: row;
      gap: 10px;
      justify-self: stretch;
    }
  }

  .icon {
    grid-area: icon;
    flex: none;
    display: flex;
    width: clamp(28px, 7cqi, 48px);
    height: clamp(28px, 7cqi, 48px);
    color: var(--sd-accent);
  }

  .names {
    /* The style's line under the text (none in some styles). */
    background: var(--sd-edge, none);
    grid-area: names;
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.15;
  }

  .maker,
  .kind {
    overflow: hidden;
    font-size: calc(12px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .kind {
    flex: 0 1 auto;
    min-width: 0;
  }

  .name {
    overflow: hidden;
    font-size: clamp(16px, 4.5cqi, 30px);
    font-weight: 700;
    letter-spacing: calc(0.04em * var(--sd-tracking, 1));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    min-width: 0;
    margin-top: 3px;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .chips li {
    flex-shrink: 0;
    padding: 1px 9px;
    border: 1px solid var(--sd-line);
    border-style: var(--sd-rule, solid);
    border-radius: var(--sd-chip-radius, 999px);
    clip-path: var(--sd-chip-clip, none);
    font-size: calc(11px * var(--sd-font-scale, 1));
    font-weight: 600;
    line-height: 1.4;
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
    color: var(--sd-dim);
    text-transform: uppercase;
    white-space: nowrap;
  }

  .chips [data-on='true'] {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  .mode {
    --tone: var(--sd-accent);

    grid-area: mode;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 9em;
    padding: 2px 14px;
    border: 2px solid var(--tone);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-active-texture, none), color-mix(in srgb, var(--tone) calc(14% + 0.86 * var(--sd-active-fill, 0%)), transparent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--tone));
    line-height: 1.1;
    white-space: nowrap;
  }

  .mode[data-kind='scm'] {
    --tone: var(--sd-ok);
  }

  .mode[data-kind='stealth'] {
    --tone: var(--sd-dim);
  }

  .mode[data-kind='quantum'] {
    --tone: var(--sd-quantum, #b48cff);
  }

  .mode[data-ready='false'] {
    border-style: dashed;
  }

  .mode-name {
    font-size: clamp(18px, 3.4cqi, 28px);
    font-weight: 700;
    letter-spacing: calc(0.14em * var(--sd-tracking, 1));
  }

  .mode-detail {
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
    text-transform: uppercase;
  }
</style>
