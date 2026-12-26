<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { ActionPort } from './action'
  import ActionButton from './ActionButton.svelte'
  import { POWER_GROUPS, powerState } from './power'

  /**
   * Power of the nine groups the game reports, with their real state. The whole ship, the thrusters,
   * the shields and the weapons have a game command: one click sends one toggle. The other groups
   * only show their state.
   */
  let { fields, port }: { fields: Fields; port: ActionPort } = $props()

  const groups = $derived(POWER_GROUPS.map((g) => ({ ...g, label: t(g.label), on: powerState(fields, g) })))
  const reported = $derived(groups.filter((g) => g.field !== null && g.on !== null))
  const powered = $derived(reported.filter((g) => g.on).length)
</script>

<div class="power">
  <div class="count"><span class="sd-num">{reported.length ? `${powered}/${reported.length}` : '—'}</span> {t('widgets.power.poweredCount')}</div>
  <div class="grid">
    {#each groups as g (g.label)}
      {#if g.toggle}
        <ActionButton {port} action={g.toggle} label={g.label} active={g.on} />
      {:else}
        <div class="tile" data-on={g.on} title={t('widgets.colon', {
            label: g.label,
            value: `${t(g.on === null ? 'widgets.power.state.noData' : g.on ? 'widgets.power.state.on' : 'widgets.power.state.off')} · ${t('widgets.power.noCommand')}`,
          })}>
          <span class="led" aria-hidden="true"></span>
          <span class="label"><Icon name={g.icon} size={12} /> {g.label}</span>
          <span class="state">{g.on === null ? '—' : g.on ? t('widgets.power.on') : t('widgets.power.off')}</span>
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .power {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
    min-height: 0;
  }

  .count {
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
  }

  .count .sd-num {
    font-size: calc(14px * var(--sd-font-scale, 1));
    color: var(--sd-fg);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-auto-rows: var(--sd-button-height, 44px);
    gap: 6px;
  }

  /* A state without a command: the size of a button, without its frame. */
  .tile {
    display: grid;
    grid-template-rows: 6px minmax(0, 1fr) 10px;
    justify-items: center;
    align-items: center;
    row-gap: 1px;
    min-width: 0;
    padding: 4px 6px;
    border: 1px dashed var(--sd-line);
    border-radius: var(--sd-radius-control);
    color: var(--sd-dim);
    cursor: help;
  }

  .label {
    display: flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    overflow: hidden;
    font-size: calc(12px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
    text-transform: uppercase;
    white-space: nowrap;
  }

  .state {
    font-size: calc(10px * var(--sd-font-scale, 1));
    color: var(--sd-muted);
  }

  .led {
    width: 6px;
    height: 6px;
    border-radius: var(--sd-lamp-radius, 50%);
    rotate: var(--sd-lamp-turn, 0deg);
    background: var(--sd-track);
  }

  .tile[data-on='true'] .led {
    background: var(--sd-ok);
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--sd-ok);
  }

  .tile[data-on='false'] .led {
    background: var(--sd-warn);
  }

  .tile[data-on='false'] .state {
    color: var(--sd-warn);
  }
</style>
