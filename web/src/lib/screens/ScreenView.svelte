<script lang="ts">
  import type { Fields } from '../protocol'
  import { themeStyle } from '../theme'
  import Panel from '../ui/Panel.svelte'
  import type { ActionPort } from '../widgets/action'
  import type { Screen } from './schema'
  import WidgetHost from './WidgetHost.svelte'

  /** A screen: its widgets on its grid, in its theme. */
  let { screen, fields, port }: { screen: Screen; fields: Fields; port: ActionPort } = $props()
</script>

<div
  class="screen"
  data-screen={screen.id}
  style="{themeStyle(screen.theme)}; --columns: {screen.grid.columns}; --rows: {screen.grid.rows}"
>
  {#each screen.widgets as widget, i (i)}
    <div class="cell" style:grid-area="{widget.y + 1} / {widget.x + 1} / span {widget.h} / span {widget.w}" data-widget={widget.type}>
      {#if widget.title}
        <Panel title={widget.title} tone={widget.tone} icon={widget.icon}>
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
