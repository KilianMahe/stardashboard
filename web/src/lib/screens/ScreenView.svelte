<script lang="ts">
  import type { Fields } from '../protocol'
  import { screenStyle } from '../theme'
  import Panel from '../ui/Panel.svelte'
  import type { ActionPort } from '../widgets/action'
  import type { Screen } from './schema'
  import WidgetHost from './WidgetHost.svelte'
  import { onDestroy } from 'svelte'
  import { RuleHold, situation, widgetShown } from './when'

  /** A screen: its widgets on its grid, in its theme. */
  let { screen, fields, port }: { screen: Screen; fields: Fields; port: ActionPort } = $props()
  const now = $derived(situation(fields))
  // Conditions on the data, steadied around their limits; looked at again while one waits.
  const hold = new RuleHold()
  let at = $state(Date.now())
  const clock = setInterval(() => {
    if (hold.waiting()) at = Date.now()
  }, 250)
  onDestroy(() => clearInterval(clock))
</script>

<div
  class="screen"
  data-screen={screen.id}
  data-style={screen.style}
  style="{screenStyle(screen)}; --columns: {screen.grid.columns}; --rows: {screen.grid.rows}"
>
  {#each screen.widgets as widget, i (i)}
    {const shown = $derived(widgetShown(widget, now, { fields, hold, key: `${screen.id}:${i}`, at: Math.max(at, Date.now()) }))}
    <div class="cell" style:grid-area="{widget.y + 1} / {widget.x + 1} / span {widget.h} / span {widget.w}" data-widget={widget.type} data-hidden={!shown || undefined}>
      {#if !shown}
        <!-- Not now: the place stays empty, the other widgets do not move. -->
      {:else if widget.title}
        <Panel title={widget.title} tone={widget.tone} icon={widget.icon} header={!widget.hideHeader}>
          <WidgetHost {widget} {fields} {port} />
        </Panel>
      {:else}
        <WidgetHost {widget} {fields} {port} />
      {/if}
    </div>
  {/each}
</div>

<style>
  .screen {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
    gap: var(--sd-gap);
    height: 100%;
    min-height: 0;
    padding: 12px 14px 14px;
    color: var(--sd-fg);
  }

  .cell {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .cell > :global(.panel) {
    flex: 1;
  }
</style>
